// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {SentinelTypes} from "sentinel/SentinelTypes.sol";
import {ISentinelBNN} from "sentinel/interfaces/ISentinelBNN.sol";
import {ISentinelContextRegistry} from "sentinel/interfaces/ISentinelContextRegistry.sol";
import {ISentinelPolicy} from "sentinel/interfaces/ISentinelPolicy.sol";
import {ISaucerSwapV2} from "./interfaces/ISaucerSwapV2.sol";
import {ExecutorTokenAssociation} from "./ExecutorTokenAssociation.sol";

/// @notice Frozen-route BNN-gated protective swap executor for Hedera.
/// @dev No setters, withdraw, or arbitrary calls. Custody is bounded and auditable.
contract HederaRiskExecutor {
    using ExecutorTokenAssociation for address;

    // ── Custom errors ──────────────────────────────────────────────────
    error InvalidConfiguration();
    error NotAgent();
    error NotOperator();
    error Paused();
    error NotPaused();
    error Reentrancy();
    error InvalidContext();
    error SafeObservation();
    error UnsafeTrade();
    error InvalidPolicy();
    error PolicyBlocked();
    error ActionCapExceeded();
    error EpochCapExceeded();
    error ApprovalRequired();
    error InvalidApproval();
    error ApprovalAlreadyUsed();
    error UnknownRoute();
    error TokensNotAssociated();
    error AssociationAlreadyDone();
    error AssociationLocked();
    error HTSAssociationFailed();
    error TokenApprovalFailed();
    error InputDeltaMismatch();
    error OutputDeltaMismatch();

    // ── Events ─────────────────────────────────────────────────────────
    event ProtectiveSwapExecuted(
        bytes32 indexed observationId,
        bytes32 indexed tradeContextId,
        bytes32 indexed routeId,
        uint256 amountIn,
        uint256 amountOut,
        int32 observationMargin,
        uint16 observationScore,
        int32 tradeMargin,
        uint16 tradeScore,
        uint64 policyVersion,
        bytes32 actionDigest
    );

    // ── Route struct ───────────────────────────────────────────────────
    struct Route {
        bytes32 routeId;
        address tokenIn;
        address tokenOut;
        uint24 fee;
        uint256 actionCap;
        uint256 epochCap;
        uint256 approvalThreshold;
        uint64 epochDuration;
    }

    // ── Budget tracking per route ──────────────────────────────────────
    struct Budget {
        uint256 epochStart;
        uint256 spent;
    }

    // ── Immutable references ───────────────────────────────────────────
    ISentinelBNN public immutable bnn;
    ISentinelContextRegistry public immutable registry;
    ISentinelPolicy public immutable policy;
    address public immutable agent;
    address public immutable operator;
    ISaucerSwapV2 public immutable router;

    // ── State ──────────────────────────────────────────────────────────
    bool public paused;
    uint8 private _locked;
    bool private _hasExecuted;

    mapping(bytes32 => Route) private _routes;
    mapping(bytes32 => bool) private _routeExists;
    mapping(bytes32 => bool) private _routeAssociated;
    mapping(bytes32 => Budget) private _budgets;
    mapping(bytes32 => uint64) public approvals; // digest => expiry
    mapping(bytes32 => bool) private _digestSpent;

    // ── Constructor ────────────────────────────────────────────────────
    constructor(
        address bnn_,
        address registry_,
        address policy_,
        address agent_,
        address operator_,
        address router_,
        Route[] memory routes
    ) {
        // Validate code addresses
        if (bnn_ == address(0) || registry_ == address(0) || policy_ == address(0) || router_ == address(0))
            revert InvalidConfiguration();
        if (bnn_.code.length == 0 || registry_.code.length == 0
            || policy_.code.length == 0 || router_.code.length == 0)
            revert InvalidConfiguration();
        // Distinct nonzero agent and operator
        if (agent_ == address(0) || operator_ == address(0) || agent_ == operator_)
            revert InvalidConfiguration();
        if (routes.length == 0) revert InvalidConfiguration();
        // Validate BNN hashes nonzero
        if (ISentinelBNN(bnn_).modelHash() == bytes32(0) || ISentinelBNN(bnn_).schemaHash() == bytes32(0))
            revert InvalidConfiguration();

        bnn = ISentinelBNN(bnn_);
        registry = ISentinelContextRegistry(registry_);
        policy = ISentinelPolicy(policy_);
        agent = agent_;
        operator = operator_;
        router = ISaucerSwapV2(router_);
        paused = true;

        for (uint256 i; i < routes.length; ++i) {
            Route memory r = routes[i];
            if (r.routeId == bytes32(0)) revert InvalidConfiguration();
            if (_routeExists[r.routeId]) revert InvalidConfiguration();
            if (r.tokenIn == address(0) || r.tokenOut == address(0)) revert InvalidConfiguration();
            if (r.tokenIn == r.tokenOut) revert InvalidConfiguration();
            if (r.tokenIn.code.length == 0 || r.tokenOut.code.length == 0) revert InvalidConfiguration();
            if (r.actionCap == 0 || r.epochCap == 0 || r.epochDuration == 0) revert InvalidConfiguration();
            if (r.epochCap < r.actionCap) revert InvalidConfiguration();
            if (r.approvalThreshold > r.actionCap) revert InvalidConfiguration();
            _routes[r.routeId] = r;
            _routeExists[r.routeId] = true;
        }
    }

    // ── Modifiers ──────────────────────────────────────────────────────
    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    modifier onlyOperator() {
        if (msg.sender != operator) revert NotOperator();
        _;
    }

    modifier nonReentrant() {
        if (_locked == 1) revert Reentrancy();
        _locked = 1;
        _;
        _locked = 0;
    }

    // ── Admin ──────────────────────────────────────────────────────────
    function setPaused(bool paused_) external onlyOperator {
        paused = paused_;
    }

    // ── Approval ───────────────────────────────────────────────────────
    function approveAction(bytes32 digest, uint64 expiresAt) external onlyOperator {
        if (digest == bytes32(0)) revert InvalidApproval();
        if (expiresAt <= block.timestamp) revert InvalidApproval();
        if (_digestSpent[digest]) revert ApprovalAlreadyUsed();
        approvals[digest] = expiresAt;
    }

    // ── View helpers ───────────────────────────────────────────────────
    function actionDigest(bytes32 observationId, bytes32 tradeContextId) public view returns (bytes32) {
        SentinelTypes.Context memory trade = registry.getContext(tradeContextId);
        (uint64 pVer,,,,) = policy.policyState();
        return keccak256(abi.encode(
            "SENTINEL_ACTION_V1",
            block.chainid,
            address(this),
            observationId,
            tradeContextId,
            trade.venueId,
            trade.amountIn,
            trade.minAmountOut,
            trade.expiresAt,
            pVer
        ));
    }

    function budgetState(bytes32 routeId) external view returns (
        uint256 epoch, uint256 spent, uint256 actionCap_, uint256 epochCap_, uint256 approvalThreshold_
    ) {
        if (!_routeExists[routeId]) revert UnknownRoute();
        Route storage r = _routes[routeId];
        Budget storage b = _budgets[routeId];
        uint256 currentEpoch = block.timestamp / r.epochDuration;
        epoch = currentEpoch;
        spent = (b.epochStart == currentEpoch) ? b.spent : 0;
        actionCap_ = r.actionCap;
        epochCap_ = r.epochCap;
        approvalThreshold_ = r.approvalThreshold;
    }

    // ── HTS Association ────────────────────────────────────────────────
    function associateRouteTokens(bytes32 routeId) external onlyOperator nonReentrant {
        if (!paused) revert NotPaused();
        if (_hasExecuted) revert AssociationLocked();
        if (!_routeExists[routeId]) revert UnknownRoute();
        if (_routeAssociated[routeId]) revert AssociationAlreadyDone();
        Route storage r = _routes[routeId];
        // Associate tokenIn via library
        if (!r.tokenIn.associate()) revert HTSAssociationFailed();
        // Associate tokenOut — rollback both on failure via EVM revert
        if (!r.tokenOut.associate()) revert HTSAssociationFailed();
        _routeAssociated[routeId] = true;
    }

    // ── Core execution ─────────────────────────────────────────────────

    /// @notice Runs the full decide-gate-execute-audit loop for a BNN-gated protective swap.
    ///
    /// Flow:
    ///   1. DECIDE  — Load two admitted contexts (observation + trade) from the registry.
    ///               Run the on-chain BNN on the observation's feature words; the score
    ///               must be risky (>=552) or borderline (489-551). A safe observation
    ///               (<=488) reverts SafeObservation — the agent never trades on a safe signal.
    ///   2. GATE    — Validate the risk policy (fresh, matching model/schema hashes),
    ///               run the BNN again on the trade's words (must score safe under the
    ///               policy cutoff), enforce actor/venue blocklists, per-action and
    ///               per-epoch spending caps, and (above threshold) a one-time operator
    ///               approval bound to the full action digest.
    ///   3. EXECUTE — Grant a bounded ERC-20 allowance to the SaucerSwap v2 router,
    ///               call exactInput for a single-hop swap on the frozen route, reset
    ///               the allowance to zero, and verify exact input/output token deltas.
    ///   4. AUDIT   — Emit ProtectiveSwapExecuted carrying both BNN verdicts, the policy
    ///               version, amounts, and the action digest, so off-chain indexers (and
    ///               the HCS audit ledger) can record a tamper-evident decision trail.
    ///
    /// @dev  The observation context is never consumed (it may trigger multiple trades on
    ///       different routes); only the trade context is consumed. All state mutations
    ///       (budget reserve, approval consume, context consume) precede the external
    ///       router call, so a downstream revert rolls everything back atomically.
    ///       No withdraw, multicall, or arbitrary-call paths exist on this contract.
    ///
    /// @param observationId  Registry ID of the admitted observation context whose BNN
    ///                       score triggered the protective action.
    /// @param tradeContextId Registry ID of the admitted trade context describing the
    ///                       protective swap (venue, amounts, deadline).
    /// @return amountOut     Tokens received from the SaucerSwap v2 exactInput call.
    function executeProtectiveSwap(bytes32 observationId, bytes32 tradeContextId)
        external onlyAgent nonReentrant returns (uint256 amountOut)
    {
        if (paused) revert Paused();
        if (observationId == tradeContextId) revert InvalidContext();

        // ── Load and validate both contexts ────────────────────────────
        SentinelTypes.Context memory obs = registry.getContext(observationId);
        SentinelTypes.Context memory trade = registry.getContext(tradeContextId);

        // Observation must not be revoked or consumed
        if (registry.revoked(observationId)) revert InvalidContext();
        if (registry.consumed(observationId)) revert InvalidContext();

        // Trade must not be revoked or consumed
        if (registry.revoked(tradeContextId)) revert InvalidContext();
        if (registry.consumed(tradeContextId)) revert InvalidContext();

        // Validate observation context admission
        _validateContext(obs, true);
        // Validate trade context admission
        _validateContext(trade, false);

        // Observation and trade must have distinct words
        if (keccak256(abi.encode(obs.words)) == keccak256(abi.encode(trade.words)))
            revert InvalidContext();

        // Trade venue must be a configured route
        if (!_routeExists[trade.venueId]) revert UnknownRoute();
        Route storage route = _routes[trade.venueId];

        // Route must be associated
        if (!_routeAssociated[trade.venueId]) revert TokensNotAssociated();

        // ── Fresh policy ───────────────────────────────────────────────
        (uint64 pVer, uint64 pUntil, uint16 pCutoff, bytes32 pModel, bytes32 pSchema) = policy.policyState();
        if (pVer == 0) revert InvalidPolicy();
        if (pUntil <= block.timestamp) revert InvalidPolicy();
        if (pCutoff > 488) revert InvalidPolicy();
        if (pModel != bnn.modelHash() || pSchema != bnn.schemaHash()) revert InvalidPolicy();

        // ── BNN observation: must be risk (>=552) or defer (489..551) ──
        (int32 obsMargin, uint16 obsScore) = bnn.evaluate(obs.words);
        if (obsScore <= 488) revert SafeObservation();

        // ── BNN trade: must be safe (<=cutoff) ─────────────────────────
        (int32 tradeMargin, uint16 tradeScore) = bnn.evaluate(trade.words);
        if (tradeScore > pCutoff) revert UnsafeTrade();

        // ── Actor and venue not blocked ────────────────────────────────
        if (policy.isBlocked(block.chainid, 1, bytes32(uint256(uint160(obs.actor))))) revert PolicyBlocked();
        if (policy.isBlocked(block.chainid, 2, trade.venueId)) revert PolicyBlocked();

        // ── Caps ───────────────────────────────────────────────────────
        if (trade.amountIn > route.actionCap) revert ActionCapExceeded();
        uint256 currentEpoch = block.timestamp / route.epochDuration;
        Budget storage budget = _budgets[trade.venueId];
        uint256 currentSpent = (budget.epochStart == currentEpoch) ? budget.spent : 0;
        if (currentSpent + trade.amountIn > route.epochCap) revert EpochCapExceeded();

        // ── Approval (strictly > threshold) ────────────────────────────
        bytes32 digest = keccak256(abi.encode(
            "SENTINEL_ACTION_V1",
            block.chainid,
            address(this),
            observationId,
            tradeContextId,
            trade.venueId,
            trade.amountIn,
            trade.minAmountOut,
            trade.expiresAt,
            pVer
        ));

        if (trade.amountIn > route.approvalThreshold) {
            uint64 approvalExpiry = approvals[digest];
            if (approvalExpiry == 0) revert ApprovalRequired();
            if (approvalExpiry <= block.timestamp) revert ApprovalRequired();
            if (_digestSpent[digest]) revert ApprovalAlreadyUsed();
        }

        // ── Reserve budget, consume approval, consume trade context ────
        budget.epochStart = currentEpoch;
        budget.spent = currentSpent + trade.amountIn;
        if (trade.amountIn > route.approvalThreshold) {
            _digestSpent[digest] = true;
            // Clear approval expiry so getter reflects single-use consumed state
            approvals[digest] = 0;
        }
        registry.consume(tradeContextId);

        // ── Bounded allowance → exactInput → reset allowance ───────────
        // Zero-reset before setting to handle non-compliant ERC20 tokens
        _safeApprove(route.tokenIn, address(router), 0);
        _safeApprove(route.tokenIn, address(router), trade.amountIn);

        uint256 inputBefore = _balanceOf(route.tokenIn, address(this));
        uint256 outputBefore = _balanceOf(route.tokenOut, address(this));

        bytes memory routePath = abi.encodePacked(route.tokenIn, route.fee, route.tokenOut);
        amountOut = router.exactInput(ISaucerSwapV2.ExactInputParams({
            path: routePath,
            recipient: address(this),
            deadline: trade.expiresAt,
            amountIn: trade.amountIn,
            amountOutMinimum: trade.minAmountOut
        }));

        // Reset allowance to zero
        _safeApprove(route.tokenIn, address(router), 0);

        // ── Verify exact deltas using custom errors, not arithmetic panic ─
        uint256 inputAfter = _balanceOf(route.tokenIn, address(this));
        uint256 outputAfter = _balanceOf(route.tokenOut, address(this));

        // Defensive: input must have decreased by exactly amountIn
        if (inputAfter > inputBefore) revert InputDeltaMismatch();
        if (inputBefore - inputAfter != trade.amountIn) revert InputDeltaMismatch();

        // Output must have increased, be positive, match return, and meet minimum
        if (amountOut == 0) revert OutputDeltaMismatch();
        if (outputAfter < outputBefore) revert OutputDeltaMismatch();
        if (outputAfter - outputBefore != amountOut) revert OutputDeltaMismatch();
        if (outputAfter - outputBefore < trade.minAmountOut) revert OutputDeltaMismatch();

        _hasExecuted = true;

        emit ProtectiveSwapExecuted(
            observationId,
            tradeContextId,
            trade.venueId,
            trade.amountIn,
            amountOut,
            obsMargin,
            obsScore,
            tradeMargin,
            tradeScore,
            pVer,
            digest
        );
    }

    // ── Internal helpers ───────────────────────────────────────────────

    /// @dev Validate an admitted context for this executor.
    function _validateContext(SentinelTypes.Context memory ctx, bool isObservation) private view {
        if (ctx.chainId != block.chainid) revert InvalidContext();
        if (ctx.actor != agent) revert InvalidContext();
        if (ctx.adapter != address(this)) revert InvalidContext();
        if (ctx.modelHash != bnn.modelHash()) revert InvalidContext();
        if (ctx.schemaHash != bnn.schemaHash()) revert InvalidContext();
        if (ctx.expiresAt <= block.timestamp) revert InvalidContext();
        if (ctx.amountIn == 0 || ctx.minAmountOut == 0) revert InvalidContext();
        if (ctx.zeroForOne) revert InvalidContext();

        if (!isObservation) {
            // Trade must be for a configured route
            if (!_routeExists[ctx.venueId]) revert UnknownRoute();
        }
        // Observation can be any admitted OBS venue, no need to match trade route
    }

    /// @dev Safe ERC20 approve handling optional return.
    function _safeApprove(address token, address spender, uint256 amount) private {
        (bool success, bytes memory result) = token.call(
            abi.encodeWithSelector(0x095ea7b3, spender, amount) // approve(address,uint256)
        );
        if (!success) revert TokenApprovalFailed();
        if (result.length > 0 && !abi.decode(result, (bool))) revert TokenApprovalFailed();
    }

    /// @dev Read ERC20 balance.
    function _balanceOf(address token, address account) private view returns (uint256) {
        (bool success, bytes memory result) = token.staticcall(
            abi.encodeWithSelector(0x70a08231, account) // balanceOf(address)
        );
        require(success && result.length >= 32);
        return abi.decode(result, (uint256));
    }
}
