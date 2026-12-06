// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {BaseHook} from "@openzeppelin/uniswap-hooks/base/BaseHook.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId,PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BeforeSwapDelta,BeforeSwapDeltaLibrary} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {ISentinelBNN} from "./interfaces/ISentinelBNN.sol";
import {ISentinelContextRegistry} from "./interfaces/ISentinelContextRegistry.sol";
import {ISentinelPolicy} from "./interfaces/ISentinelPolicy.sol";
import {ISentinelEvaluationSource} from "./interfaces/ISentinelEvaluationSource.sol";
import {SentinelTypes} from "./SentinelTypes.sol";

interface IGuardedSwapState {
    function activeActor() external view returns(address);
    function activeContext() external view returns(bytes32);
}

/// @notice Opt-in LP/toxic-flow protection prototype, trusted synthetic contexts only.
/// @dev Only synchronous local inference; no remote calls or durable denied evidence.
contract RiskGuardHook is BaseHook, ISentinelEvaluationSource {
    using PoolIdLibrary for PoolKey;
    ISentinelBNN public immutable bnn;
    ISentinelContextRegistry public immutable registry;
    ISentinelPolicy public immutable policy;
    address public immutable authorizedRouter;
    bytes32 public immutable poolId;
    mapping(bytes32 => bytes32) public allowedEvidenceId;
    mapping(bytes32 => SentinelTypes.EvaluationEvidence) private _evidence;

    error RiskDenied(bytes32 contextId,bytes32 inputHash,bytes32 modelHash,uint16 score,uint64 policyVersion);
    error UnauthorizedRouter();
    error InvalidContext();
    error InvalidConfiguration();
    error InvalidPolicy();
    error BlockedSubject();
    error UnknownEvidence();

    constructor(IPoolManager manager,ISentinelBNN bnn_,ISentinelContextRegistry registry_,ISentinelPolicy policy_,
        address router_,Currency currency0,Currency currency1,uint24 fee,int24 spacing) BaseHook(manager) {
        if (address(manager).code.length == 0 || address(bnn_).code.length == 0
            || address(policy_).code.length == 0 || router_.code.length == 0 || address(registry_) == address(0)
            || Currency.unwrap(currency0) == address(0) || Currency.unwrap(currency0) >= Currency.unwrap(currency1)
            || Currency.unwrap(currency0).code.length == 0 || Currency.unwrap(currency1).code.length == 0
            || fee != 3000 || spacing != 60) revert InvalidConfiguration();
        bnn=bnn_; registry=registry_; policy=policy_; authorizedRouter=router_;
        poolId=PoolId.unwrap(PoolKey(currency0,currency1,fee,spacing,IHooks(address(this))).toId());
    }
    function getHookPermissions() public pure override returns(Hooks.Permissions memory p) { p.beforeSwap=true; }

    /// @notice Uniswap v4 beforeSwap hook — on-chain BNN risk gate for LP/toxic-flow protection.
    /// @dev Called synchronously by the PoolManager during a swap. The function:
    ///   1. Verifies the caller is the authorized GuardedSwapRouter and decodes the context ID
    ///      from hookData (exactly 32 bytes).
    ///   2. Loads the pre-registered swap context from the ContextRegistry and performs a full
    ///      binding check: router active state, actor identity, adapter, chainId, pool ID,
    ///      swap direction, exact-input amount, min output, expiry, consumption/revocation
    ///      status, and model/schema hash match against the deployed BNN.
    ///   3. Reads the live cross-chain risk policy (version, validity window, score cutoff,
    ///      model/schema binding) and checks the actor and venue blocklists.
    ///   4. Calls bnn.evaluate(words) — the on-chain Binary Neural Network (192->256->96->1,
    ///      XNOR + popcount integer math, deterministic and bit-identical across chains).
    ///   5. If the BNN risk score exceeds the policy cutoff, reverts with RiskDenied carrying
    ///      the contextId, input hash, model hash, score, and policy version — making the
    ///      rejection itself a verifiable, model-bound artifact. The revert rolls back all
    ///      state so denied swaps leave no durable trace.
    ///   6. On allow, records EvaluationEvidence on-chain and returns ZERO_DELTA (no hook fee).
    /// @param sender The address that called PoolManager.unlock (must be authorizedRouter).
    /// @param key The PoolKey identifying the pool being swapped on.
    /// @param params The swap parameters (direction, amountSpecified, sqrtPriceLimitX96).
    /// @param data Hook data: ABI-encoded bytes32 context ID from the ContextRegistry.
    /// @return The beforeSwap selector, ZERO_DELTA (no balance adjustment), and 0 (no fee override).
    function _beforeSwap(address sender,PoolKey calldata key,SwapParams calldata params,bytes calldata data)
        internal override returns(bytes4,BeforeSwapDelta,uint24) {
        // --- Step 1: Router authentication and context decoding ---
        if (sender != authorizedRouter) revert UnauthorizedRouter();
        if (data.length != 32) revert InvalidContext();
        bytes32 id=abi.decode(data,(bytes32));
        SentinelTypes.Context memory c=registry.getContext(id);
        // --- Step 2: Full context binding check ---
        // Consume happens before unlock. Only the configured router can consume, and
        // its active state must match this very swap; a consumed replay cannot enter.
        if (IGuardedSwapState(sender).activeActor() != c.actor || IGuardedSwapState(sender).activeContext() != id
            || c.actor == address(0) || c.adapter != sender || c.chainId != block.chainid
            || c.venueId != poolId || PoolId.unwrap(key.toId()) != poolId
            || c.zeroForOne != params.zeroForOne || params.amountSpecified >= 0
            || c.amountIn == 0 || c.amountIn > uint256(uint128(type(int128).max))
            || params.amountSpecified != -int256(c.amountIn) || c.minAmountOut == 0
            || c.expiresAt <= block.timestamp || registry.revoked(id) || !registry.consumed(id)
            || c.modelHash != bnn.modelHash() || c.schemaHash != bnn.schemaHash()) revert InvalidContext();
        // --- Step 3: Risk policy validation and blocklist check ---
        (uint64 version,uint64 validUntil,uint16 cutoff,bytes32 model,bytes32 schema)=policy.policyState();
        if (version == 0 || validUntil <= block.timestamp || cutoff > 488
            || model != c.modelHash || schema != c.schemaHash) revert InvalidPolicy();
        if (policy.isBlocked(block.chainid,1,bytes32(uint256(uint160(c.actor))))
            || policy.isBlocked(block.chainid,2,poolId)) revert BlockedSubject();
        // --- Step 4: On-chain BNN inference (the risk gate) ---
        (int32 margin,uint16 score)=bnn.evaluate(c.words);
        bytes32 inputHash=keccak256(abi.encode(c.words));
        // --- Step 5: Revert if risky (RiskDenied rolls back all state) ---
        if (score > cutoff) revert RiskDenied(id,inputHash,c.modelHash,score,version);
        // --- Step 6: Record evaluation evidence for allowed swaps ---
        _record(id,c,inputHash,version,margin,score);
        return(IHooks.beforeSwap.selector,BeforeSwapDeltaLibrary.ZERO_DELTA,0);
    }
    function _record(bytes32 id,SentinelTypes.Context memory c,bytes32 inputHash,uint64 version,int32 margin,uint16 score) private {
        SentinelTypes.EvaluationEvidence memory e;
        e.contextId=id; e.inputHash=inputHash; e.modelHash=c.modelHash; e.schemaHash=c.schemaHash;
        e.policyVersion=version; e.actor=c.actor; e.margin=margin; e.score=score; e.status=1; e.provenance=1;
        e.evidenceId=keccak256(abi.encode("SENTINEL_EVIDENCE_V1",id,inputHash,c.modelHash,c.schemaHash,
            version,c.actor,margin,score,uint8(1),uint8(1),bytes32(0)));
        allowedEvidenceId[id]=e.evidenceId; _evidence[e.evidenceId]=e;
    }
    function getEvidence(bytes32 id) external view returns(SentinelTypes.EvaluationEvidence memory e) {
        e=_evidence[id]; if (e.evidenceId == 0) revert UnknownEvidence();
    }
}
