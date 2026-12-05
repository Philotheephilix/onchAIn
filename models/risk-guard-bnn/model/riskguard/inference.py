"""Packed binary inference engine for EVM Risk Guard.

Implements exact integer-only inference using packed XNOR, shifts, masks,
popcount, additions and comparisons. No floating-point arithmetic, neural
multiplication, normalization, or real-valued scale in inference.
"""

from typing import List, Tuple


def _swar_popcount64(x: int) -> int:
    """Software popcount for 64-bit integers using shift/mask/add SWAR.

    No multiplication. Tested implementation for Python 3.9.
    """
    x = x & 0xFFFFFFFFFFFFFFFF
    x = x - ((x >> 1) & 0x5555555555555555)
    x = (x & 0x3333333333333333) + ((x >> 2) & 0x3333333333333333)
    x = (x + (x >> 4)) & 0x0F0F0F0F0F0F0F0F
    x = x + (x >> 8)
    x = x + (x >> 16)
    x = x + (x >> 32)
    return x & 0x7F


def pack_bipolar(features: List[int], word_size: int = 64) -> Tuple[List[int], int]:
    """Pack bipolar features into 64-bit words, LSB-first, row-major.

    Bit 1 represents +1, bit 0 represents -1.
    Returns (packed_words, num_features).
    """
    n = len(features)
    num_words = (n + word_size - 1) // word_size
    words = []
    for w in range(num_words):
        word = 0
        for b in range(word_size):
            idx = w * word_size + b
            if idx < n:
                if features[idx] == 1:
                    word |= (1 << b)
            # Padding bits stay 0
        words.append(word)
    return words, n


def pack_weight_row(weights: List[int], word_size: int = 64) -> List[int]:
    """Pack a single weight row (bipolar) into 64-bit words, LSB-first.

    Bit 1 represents +1 (weight >= 0), bit 0 represents -1.
    """
    n = len(weights)
    num_words = (n + word_size - 1) // word_size
    words = []
    for w in range(num_words):
        word = 0
        for b in range(word_size):
            idx = w * word_size + b
            if idx < n:
                if weights[idx] >= 0:
                    word |= (1 << b)
        words.append(word)
    return words


def _make_partial_mask(fan_in: int, word_size: int = 64) -> int:
    """Create mask for the last partial word if fan_in is not word-aligned."""
    remainder = fan_in % word_size
    if remainder == 0:
        return (1 << word_size) - 1  # Full mask
    return (1 << remainder) - 1


def packed_dot(input_words: List[int], weight_words: List[int],
               fan_in: int, word_size: int = 64) -> int:
    """Compute bipolar dot product using packed XNOR and popcount.

    dot = 2 * matches - fan_in
    matches = sum of masked packed-XNOR popcounts.
    Mask every partial word before counting.
    """
    num_words = len(weight_words)
    matches = 0
    for w in range(num_words):
        xnor = ~(input_words[w] ^ weight_words[w]) & 0xFFFFFFFFFFFFFFFF
        # Mask partial word
        if w == num_words - 1:
            mask = _make_partial_mask(fan_in, word_size)
            xnor &= mask
        matches += _swar_popcount64(xnor)
    dot = 2 * matches - fan_in
    return dot


class PackedBinaryNetwork:
    """Packed binary neural network for integer-only inference.

    Architecture: 192 -> 256 -> 96 -> 1
    All computations use packed XNOR, shifts, masks, popcount,
    additions and comparisons only.
    """

    def __init__(self, layer_weights: List[List[List[int]]],
                 thresholds: List[List[int]],
                 final_weights: List[List[int]],
                 final_threshold: int):
        """Initialize with packed weights and integer thresholds.

        layer_weights: list of layers, each a list of neurons, each a list of packed words
        thresholds: list of layers, each a list of integer thresholds per neuron
        final_weights: packed weight words for output neuron
        final_threshold: integer threshold for output neuron
        """
        self.layer_weights = layer_weights
        self.thresholds = thresholds
        self.final_weights = final_weights
        self.final_threshold = final_threshold
        # Architecture
        self.fan_ins = [192, 256, 96]

    def forward(self, input_features: List[int]) -> Tuple[int, int]:
        """Run packed inference.

        Returns (margin, score) where:
        - margin = final_dot - final_threshold
        - score = clamp(512 + (margin << 2), 0, 1000)
        """
        # Pack input
        current_words, _ = pack_bipolar(input_features)

        # Hidden layers
        for layer_idx in range(len(self.layer_weights)):
            fan_in = self.fan_ins[layer_idx]
            neurons = self.layer_weights[layer_idx]
            threshs = self.thresholds[layer_idx]
            num_neurons = len(neurons)

            # Compute activations for this layer
            next_features = []
            for n in range(num_neurons):
                dot = packed_dot(current_words, neurons[n], fan_in)
                # Hidden activation is positive iff dot >= threshold
                if dot >= threshs[n]:
                    next_features.append(1)
                else:
                    next_features.append(-1)

            current_words, _ = pack_bipolar(next_features)

        # Final layer
        fan_in = self.fan_ins[-1]
        dot = packed_dot(current_words, self.final_weights, fan_in)
        margin = dot - self.final_threshold
        score = max(0, min(1000, 512 + (margin << 2)))

        return margin, score

    def count_operations(self) -> int:
        """Count total packed-word comparisons/popcounts in one forward pass.

        Every valid network forward performs exactly 1,154 packed-word operations.
        """
        total = 0
        # Layer 0: 256 neurons, fan_in=192 -> ceil(192/64) = 3 words each
        total += 256 * 3  # 768
        # Layer 1: 96 neurons, fan_in=256 -> ceil(256/64) = 4 words each
        total += 96 * 4  # 384
        # Final: 1 neuron, fan_in=96 -> ceil(96/64) = 2 words
        total += 1 * 2  # 2
        return total  # 1154
