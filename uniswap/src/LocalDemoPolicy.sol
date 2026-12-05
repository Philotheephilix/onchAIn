// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ISentinelPolicy} from "./interfaces/ISentinelPolicy.sol";

/// @notice Trusted synthetic local_core policy. Not LayerZero-delivered state.
contract LocalDemoPolicy is ISentinelPolicy {
    address public immutable publisher;
    bytes32 public immutable modelHash;
    bytes32 public immutable schemaHash;
    uint64 private _version;
    uint64 private _validUntil;
    uint16 private _cutoff;
    bool private _paused;
    bytes32[] private _actors;
    bytes32[] private _venues;
    mapping(bytes32 => bool) private _blockedActors;
    mapping(bytes32 => bool) private _blockedVenues;
    error NotPublisher();
    error InvalidPolicy();
    constructor(address publisher_, bytes32 model_, bytes32 schema_) {
        if (publisher_ == address(0) || model_ == 0 || schema_ == 0) revert InvalidPolicy();
        publisher = publisher_; modelHash = model_; schemaHash = schema_;
    }
    modifier onlyPublisher() { if (msg.sender != publisher) revert NotPublisher(); _; }
    function installLocalPolicy(uint64 version, uint64 validUntil, uint16 allowCutoff,
        bytes32[] calldata actors, bytes32[] calldata venues) external onlyPublisher {
        if (version <= _version || validUntil <= block.timestamp || allowCutoff > 488
            || actors.length + venues.length > 64) revert InvalidPolicy();
        for (uint256 i; i < _actors.length; ++i) delete _blockedActors[_actors[i]];
        for (uint256 i; i < _venues.length; ++i) delete _blockedVenues[_venues[i]];
        delete _actors; delete _venues;
        for (uint256 i; i < actors.length; ++i) {
            if (actors[i] == 0 || uint256(actors[i]) > type(uint160).max || _blockedActors[actors[i]]) revert InvalidPolicy();
            _actors.push(actors[i]); _blockedActors[actors[i]] = true;
        }
        for (uint256 i; i < venues.length; ++i) {
            if (venues[i] == 0 || _blockedVenues[venues[i]]) revert InvalidPolicy();
            _venues.push(venues[i]); _blockedVenues[venues[i]] = true;
        }
        _version = version; _validUntil = validUntil; _cutoff = allowCutoff;
    }
    function setPaused(bool paused) external onlyPublisher { _paused = paused; }
    function policyState() external view returns(uint64,uint64,uint16,bytes32,bytes32) {
        return (_paused ? 0 : _version, _validUntil, _cutoff, modelHash, schemaHash);
    }
    function isBlocked(uint256 chainId, uint8 subjectType, bytes32 subject) external view returns(bool) {
        if (chainId != block.chainid) return false;
        if (subjectType == 1) return _blockedActors[subject];
        if (subjectType == 2) return _blockedVenues[subject];
        return false;
    }
}
