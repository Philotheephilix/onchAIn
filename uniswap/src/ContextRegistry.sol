// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelTypes} from "./SentinelTypes.sol";
import {ISentinelContextRegistry} from "./interfaces/ISentinelContextRegistry.sol";

/// @notice Trusted synthetic-fixture admission; does not authenticate USD/history truth.
/// @dev Publisher, model/schema and supported adapter/venue pairs frozen at construction.
///      No setters. Each adapter is bound to its configured venue, not a cross-product.
contract ContextRegistry is ISentinelContextRegistry {
    address private _publisher;
    bytes32 private _modelHash;
    bytes32 private _schemaHash;
    mapping(address => mapping(bytes32 => bool)) private _supported;
    mapping(bytes32 => SentinelTypes.Context) private _contexts;
    mapping(bytes32 => bool) private _exists;
    mapping(bytes32 => bool) private _usedNonce;
    mapping(bytes32 => bool) public revoked;
    mapping(bytes32 => bool) public consumed;

    error InvalidConfiguration();
    error NotPublisher();
    error InvalidContext();
    error UnknownContext();
    error NonceAlreadyUsed();
    error ContextAlreadyExists();
    error NotContextAdapter();
    error ContextUnavailable();
    event ContextRegistered(bytes32 indexed contextId, address indexed actor, address indexed adapter);
    event ContextRevoked(bytes32 indexed contextId);
    event ContextConsumed(bytes32 indexed contextId);

    /// @dev Paired arrays configure supported (adapter, venue) bindings. Redeploy to change.
    constructor(address publisher_, bytes32 modelHash_, bytes32 schemaHash_,
        address[] memory adapters, bytes32[] memory venues) {
        if (publisher_ == address(0) || modelHash_ == bytes32(0) || schemaHash_ == bytes32(0)
            || adapters.length == 0 || adapters.length != venues.length) revert InvalidConfiguration();
        _publisher = publisher_; _modelHash = modelHash_; _schemaHash = schemaHash_;
        for (uint256 i; i < adapters.length; ++i) {
            if (adapters[i] == address(0) || venues[i] == bytes32(0) || _supported[adapters[i]][venues[i]]) revert InvalidConfiguration();
            _supported[adapters[i]][venues[i]] = true;
        }
    }
    function register(SentinelTypes.Context calldata ctx) external returns (bytes32 contextId) {
        if (msg.sender != _publisher) revert NotPublisher();
        if (ctx.chainId != block.chainid || ctx.actor == address(0) || !_supported[ctx.adapter][ctx.venueId]
            || ctx.modelHash != _modelHash || ctx.schemaHash != _schemaHash || ctx.expiresAt <= block.timestamp
            || ctx.amountIn == 0 || ctx.minAmountOut == 0) revert InvalidContext();
        bytes32 nonceKey = keccak256(abi.encode(msg.sender, ctx.actor, ctx.nonce));
        if (_usedNonce[nonceKey]) revert NonceAlreadyUsed();
        contextId = keccak256(abi.encode("SENTINEL_CONTEXT_V1", ctx));
        if (_exists[contextId]) revert ContextAlreadyExists();
        _usedNonce[nonceKey] = true; _exists[contextId] = true; _contexts[contextId] = ctx;
        emit ContextRegistered(contextId, ctx.actor, ctx.adapter);
    }
    function getContext(bytes32 contextId) external view returns (SentinelTypes.Context memory) {
        if (!_exists[contextId]) revert UnknownContext();
        return _contexts[contextId];
    }
    function revoke(bytes32 contextId) external {
        if (msg.sender != _publisher) revert NotPublisher();
        if (!_exists[contextId]) revert UnknownContext();
        revoked[contextId] = true;
        emit ContextRevoked(contextId);
    }
    function consume(bytes32 contextId) external {
        if (!_exists[contextId]) revert UnknownContext();
        SentinelTypes.Context storage ctx = _contexts[contextId];
        if (msg.sender != ctx.adapter) revert NotContextAdapter();
        if (revoked[contextId] || consumed[contextId] || ctx.expiresAt <= block.timestamp) revert ContextUnavailable();
        consumed[contextId] = true;
        emit ContextConsumed(contextId);
    }
}
