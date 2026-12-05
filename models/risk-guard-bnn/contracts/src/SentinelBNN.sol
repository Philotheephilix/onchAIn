// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {BinaryInference64} from "./bnn/BinaryInference64.sol";
import {ISentinelBNN} from "./interfaces/ISentinelBNN.sol";

/// @notice Frozen packed evaluator. Words are informational unless admitted by a registry.
/// @dev Constructor-written STORAGE (not immutables) gives identical deployed bytecode
///      at different data addresses. No owner, setters, proxy or chain-state inference.
contract SentinelBNN is ISentinelBNN {
    address private _dataContract;
    bytes32 private _dataRuntimeHash;
    bytes32 private _modelHash;
    bytes32 private _schemaHash;

    error ZeroIdentity();
    error InvalidRuntimeSize(uint256 actual, uint256 expected);
    error InvalidStopPrefix();
    error InvalidCodehash(bytes32 actual, bytes32 expected);
    error ThresholdOutOfRange(uint256 index, int16 value);
    error NonZeroOutputPadding();
    error MarginOutOfRange();

    constructor(address dataContract_, bytes32 expectedDataRuntimeHash,
        bytes32 artifactSha256, bytes32 schemaHash_) {
        if (dataContract_.code.length != 9939) revert InvalidRuntimeSize(dataContract_.code.length, 9939);
        if (expectedDataRuntimeHash == bytes32(0) || artifactSha256 == bytes32(0) || schemaHash_ == bytes32(0)) revert ZeroIdentity();
        bytes memory prefix = new bytes(1);
        assembly { extcodecopy(dataContract_, add(prefix, 0x20), 0, 1) }
        if (prefix[0] != bytes1(0)) revert InvalidStopPrefix();
        bytes32 actual = dataContract_.codehash;
        if (actual != expectedDataRuntimeHash) revert InvalidCodehash(actual, expectedDataRuntimeHash);
        bytes memory payload = _loadPayload(dataContract_);
        for (uint256 i; i < 256; ++i) {
            int16 t = BinaryInference64._readInt16LE(payload, 9232 + i * 2);
            if (t < -192 || t > 193) revert ThresholdOutOfRange(i, t);
        }
        for (uint256 i; i < 96; ++i) {
            int16 t = BinaryInference64._readInt16LE(payload, 9744 + i * 2);
            if (t < -256 || t > 257) revert ThresholdOutOfRange(256 + i, t);
        }
        int16 outputThreshold = BinaryInference64._readInt16LE(payload, 9936);
        if (outputThreshold < -96 || outputThreshold > 97) revert ThresholdOutOfRange(352, outputThreshold);
        if (BinaryInference64._readUint64LE(payload, 9224) >> 32 != 0) revert NonZeroOutputPadding();
        _dataContract = dataContract_;
        _dataRuntimeHash = expectedDataRuntimeHash;
        _modelHash = artifactSha256;
        _schemaHash = schemaHash_;
    }

    function evaluate(uint64[3] calldata words) external view returns (int32 margin, uint16 score) {
        address store = _dataContract;
        bytes32 actual = store.codehash;
        if (actual != _dataRuntimeHash) revert InvalidCodehash(actual, _dataRuntimeHash);
        uint64[] memory input = new uint64[](3);
        input[0] = words[0]; input[1] = words[1]; input[2] = words[2];
        int256 wideMargin;
        (wideMargin, score) = BinaryInference64.forward(input, _loadPayload(store));
        if (wideMargin < type(int32).min || wideMargin > type(int32).max) revert MarginOutOfRange();
        margin = int32(wideMargin);
    }
    function modelHash() external view returns (bytes32) { return _modelHash; }
    function schemaHash() external view returns (bytes32) { return _schemaHash; }
    function dataContract() external view returns (address) { return _dataContract; }
    function dataRuntimeHash() external view returns (bytes32) { return _dataRuntimeHash; }

    function _loadPayload(address store) private view returns (bytes memory payload) {
        payload = new bytes(9938);
        assembly { extcodecopy(store, add(payload, 0x20), 1, 9938) }
    }
}
