// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {BinaryInference64} from "../src/bnn/BinaryInference64.sol";

/// @dev TEST ONLY. Reuses exact primitive math; exposes real hidden activations.
contract SentinelTraceHarness {
    function trace(uint64[3] calldata words, bytes calldata payload_) external pure
        returns (uint64[4] memory hidden0, uint64[2] memory hidden1,
                 int32 outputDot, int32 margin, uint16 score) {
        require(payload_.length == 9938, "payload size");
        bytes memory payload = payload_;
        uint64[] memory current = new uint64[](3);
        for (uint256 i; i < 3; ++i) current[i] = words[i];
        uint64[] memory first = new uint64[](4);
        for (uint256 n; n < 256; ++n) {
            uint64[] memory w = new uint64[](3);
            for (uint256 i; i < 3; ++i) w[i] = BinaryInference64._readUint64LE(payload, n * 24 + i * 8);
            int256 dot = BinaryInference64.bipolarDot(current, w, 3, 0, 192);
            if (dot >= int256(BinaryInference64._readInt16LE(payload, 9232 + n * 2)))
                first[n >> 6] |= uint64(1) << (n & 63);
        }
        for (uint256 i; i < 4; ++i) hidden0[i] = first[i];
        uint64[] memory second = new uint64[](2);
        for (uint256 n; n < 96; ++n) {
            uint64[] memory w = new uint64[](4);
            for (uint256 i; i < 4; ++i) w[i] = BinaryInference64._readUint64LE(payload, 6144 + n * 32 + i * 8);
            int256 dot = BinaryInference64.bipolarDot(first, w, 4, 0, 256);
            if (dot >= int256(BinaryInference64._readInt16LE(payload, 9744 + n * 2)))
                second[n >> 6] |= uint64(1) << (n & 63);
        }
        for (uint256 i; i < 2; ++i) hidden1[i] = second[i];
        uint64[] memory finalWeights = new uint64[](2);
        finalWeights[0] = BinaryInference64._readUint64LE(payload, 9216);
        finalWeights[1] = BinaryInference64._readUint64LE(payload, 9224);
        int256 finalDot = BinaryInference64.bipolarDot(second, finalWeights, 2, 32, 96);
        outputDot = int32(finalDot);
        margin = int32(finalDot - int256(BinaryInference64._readInt16LE(payload, 9936)));
        score = _clamp(margin);
    }
    function popcount(uint64 x) external pure returns (uint64) { return BinaryInference64.popcount64(x); }
    function readWord(bytes calldata data) external pure returns (uint64) { return BinaryInference64._readUint64LE(data, 0); }
    function readSigned(bytes calldata data) external pure returns (int16) { return BinaryInference64._readInt16LE(data, 0); }
    function activates(int256 dot, int16 threshold) external pure returns (bool) { return dot >= int256(threshold); }
    function clamp(int32 margin) external pure returns (uint16) { return _clamp(margin); }
    function dot96(uint64[2] calldata input, uint64[2] calldata weights) external pure returns (int256) {
        uint64[] memory x = new uint64[](2); uint64[] memory w = new uint64[](2);
        x[0] = input[0]; x[1] = input[1]; w[0] = weights[0]; w[1] = weights[1];
        return BinaryInference64.bipolarDot(x, w, 2, 32, 96);
    }
    function _clamp(int256 margin) private pure returns (uint16) {
        int256 raw = 512 + (margin << 2);
        if (raw < 0) raw = 0;
        if (raw > 1000) raw = 1000;
        return uint16(uint256(raw));
    }
}
