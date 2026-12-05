// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @title BinaryInference64 - uint64-based packed binary neural network inference
/// @notice Internal library implementing exact integer-only inference with
///         XNOR popcount on uint64 words. All dot products, thresholds, and
///         scoring use signed integer arithmetic only.
library BinaryInference64 {

    /// @dev SWAR popcount for a 64-bit value. No multiplication.
    function popcount64(uint64 x) internal pure returns (uint64) {
        unchecked {
            x = x - ((x >> 1) & 0x5555555555555555);
            x = (x & 0x3333333333333333) + ((x >> 2) & 0x3333333333333333);
            x = (x + (x >> 4)) & 0x0F0F0F0F0F0F0F0F;
            x = x + (x >> 8);
            x = x + (x >> 16);
            x = x + (x >> 32);
            return x & 0x7F;
        }
    }

    /// @dev Compute matches = sum of popcount(XNOR(input[i], weight[i])) for i < numWords,
    ///      with the last word masked to `remainder` meaningful bits.
    ///      If remainder == 0, the last word is fully meaningful (64 bits).
    function countMatches(
        uint64[] memory inputWords,
        uint64[] memory weightWords,
        uint256 numWords,
        uint256 remainder
    ) internal pure returns (int256) {
        unchecked {
            int256 matches = 0;
            uint256 last = numWords - 1;
            for (uint256 i = 0; i < numWords; i++) {
                uint64 xnor = ~(inputWords[i] ^ weightWords[i]);
                if (i == last && remainder != 0) {
                    // Mask to meaningful bits
                    uint64 mask = uint64((uint256(1) << remainder) - 1);
                    xnor &= mask;
                }
                matches += int256(uint256(popcount64(xnor)));
            }
            return matches;
        }
    }

    /// @dev Bipolar dot product: dot = 2 * matches - fanIn
    function bipolarDot(
        uint64[] memory inputWords,
        uint64[] memory weightWords,
        uint256 numWords,
        uint256 remainder,
        int256 fanIn
    ) internal pure returns (int256) {
        unchecked {
            int256 matches = countMatches(inputWords, weightWords, numWords, remainder);
            return (matches << 1) - fanIn;
        }
    }

    /// @dev Full forward pass for the 192->256->96->1 architecture.
    ///      Reads weight and threshold data from a contiguous memory buffer.
    ///
    ///      Payload layout (byte offsets):
    ///        [0, 6144)      Layer 1 weights: 256 neurons x 3 uint64 LE
    ///        [6144, 9216)   Layer 2 weights: 96 neurons x 4 uint64 LE
    ///        [9216, 9232)   Output weights: 1 neuron x 2 uint64 LE
    ///        [9232, 9744)   Layer 1 thresholds: 256 x int16 LE
    ///        [9744, 9936)   Layer 2 thresholds: 96 x int16 LE
    ///        [9936, 9938)   Output threshold: 1 x int16 LE
    ///
    /// @param inputWords  Packed 192-bit input as 3 uint64 words (LSB-first)
    /// @param payload     Complete model payload bytes
    /// @return margin     Output dot minus threshold
    /// @return score      Clamped score in [0, 1000]
    function forward(
        uint64[] memory inputWords,
        bytes memory payload
    ) internal pure returns (int256 margin, uint16 score) {
        unchecked {
            // --- Layer 1: 192 -> 256 ---
            // 256 neurons, each has 3 uint64 weight words, fan_in=192, remainder=0
            uint64[] memory layer1Acts = new uint64[](4); // 256 bits = 4 words
            {
                uint256 weightOffset = 0;
                uint256 threshOffset = 9232;

                for (uint256 n = 0; n < 256; n++) {
                    // Load 3 weight words from payload
                    uint64[] memory wWords = new uint64[](3);
                    for (uint256 w = 0; w < 3; w++) {
                        wWords[w] = _readUint64LE(payload, weightOffset);
                        weightOffset += 8;
                    }

                    // Read threshold (int16 LE)
                    int16 thresh = _readInt16LE(payload, threshOffset);
                    threshOffset += 2;

                    // Compute dot
                    int256 dot = bipolarDot(inputWords, wWords, 3, 0, 192);

                    // Activation: dot >= threshold -> bit = 1
                    if (dot >= int256(thresh)) {
                        // Set bit n in layer1Acts
                        uint256 wordIdx = n >> 6;    // n / 64
                        uint256 bitIdx = n & 63;     // n % 64
                        layer1Acts[wordIdx] |= uint64(uint256(1) << bitIdx);
                    }
                }
            }

            // --- Layer 2: 256 -> 96 ---
            // 96 neurons, each has 4 uint64 weight words, fan_in=256, remainder=0
            uint64[] memory layer2Acts = new uint64[](2); // 96 bits = 2 words
            {
                uint256 weightOffset = 6144;
                uint256 threshOffset = 9744;

                for (uint256 n = 0; n < 96; n++) {
                    // Load 4 weight words
                    uint64[] memory wWords = new uint64[](4);
                    for (uint256 w = 0; w < 4; w++) {
                        wWords[w] = _readUint64LE(payload, weightOffset);
                        weightOffset += 8;
                    }

                    // Read threshold
                    int16 thresh = _readInt16LE(payload, threshOffset);
                    threshOffset += 2;

                    int256 dot = bipolarDot(layer1Acts, wWords, 4, 0, 256);

                    if (dot >= int256(thresh)) {
                        uint256 wordIdx = n >> 6;
                        uint256 bitIdx = n & 63;
                        layer2Acts[wordIdx] |= uint64(uint256(1) << bitIdx);
                    }
                }
            }

            // --- Output layer: 96 -> 1 ---
            // 1 neuron, 2 uint64 weight words, fan_in=96, remainder=32
            {
                uint256 weightOffset = 9216;
                uint256 threshOffset = 9936;

                uint64[] memory wWords = new uint64[](2);
                wWords[0] = _readUint64LE(payload, weightOffset);
                wWords[1] = _readUint64LE(payload, weightOffset + 8);

                int16 outThresh = _readInt16LE(payload, threshOffset);

                // CRITICAL: mask the second word to 32 meaningful bits
                // 96 - 64 = 32 remainder bits. Extra 32 padding bits must be masked.
                int256 dot = bipolarDot(layer2Acts, wWords, 2, 32, 96);

                margin = dot - int256(outThresh);

                // Score = clamp(512 + margin * 4, 0, 1000)
                int256 rawScore = 512 + (margin << 2);
                if (rawScore < 0) rawScore = 0;
                if (rawScore > 1000) rawScore = 1000;
                score = uint16(uint256(rawScore));
            }
        }
    }

    /// @dev Read a uint64 from bytes in little-endian order
    function _readUint64LE(bytes memory data, uint256 offset) internal pure returns (uint64) {
        unchecked {
            uint64 val = 0;
            for (uint256 i = 0; i < 8; i++) {
                val |= uint64(uint8(data[offset + i])) << uint64(i * 8);
            }
            return val;
        }
    }

    /// @dev Read an int16 from bytes in little-endian order
    function _readInt16LE(bytes memory data, uint256 offset) internal pure returns (int16) {
        unchecked {
            uint16 raw = uint16(uint8(data[offset])) | (uint16(uint8(data[offset + 1])) << 8);
            return int16(raw);
        }
    }
}
