"""Artifact serialization and integrity for EVM Risk Guard.

Handles model export to JSON, loading with strict validation,
and SHA-256 integrity checking.
"""

import base64
import hashlib
import json
import struct
from typing import Any, Dict, List, Optional, Tuple

from riskguard.features import (
    ENCODER_THRESHOLDS, NUMERIC_FIELDS, PAIR_CATEGORIES, TOKENS,
    ELEVATED_CATEGORIES,
)
from riskguard.inference import PackedBinaryNetwork, pack_weight_row

ARTIFACT_VERSION = "1.0.0"
MAX_ARTIFACT_BYTES = 64 * 1024  # 64 KiB

# Architecture constants
LAYER_SIZES = [192, 256, 96, 1]
FAN_INS = [192, 256, 96]
NUM_PAIRS = 16
NUM_TOKENS = 8


def _canonical_payload(artifact: Dict[str, Any]) -> str:
    """Produce canonical JSON payload for digest computation.

    Includes everything except the digest field itself.
    """
    payload = {k: v for k, v in artifact.items() if k != "digest"}
    return json.dumps(payload, sort_keys=True, separators=(",", ":"))


def compute_digest(artifact: Dict[str, Any]) -> str:
    """Compute SHA-256 hex digest over canonical payload."""
    canonical = _canonical_payload(artifact)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _pack_weights_to_bytes(sign_weights: List[List[int]], fan_in: int) -> bytes:
    """Pack sign weights into bytes, LSB-first row-major."""
    words_per_row = (fan_in + 63) // 64
    result = bytearray()
    for row in sign_weights:
        packed = pack_weight_row(row, 64)
        assert len(packed) == words_per_row
        for word in packed:
            result.extend(struct.pack("<Q", word))
    return bytes(result)


def _pack_thresholds_to_bytes(thresholds: List[int]) -> bytes:
    """Pack integer thresholds as int16 little-endian."""
    result = bytearray()
    for t in thresholds:
        result.extend(struct.pack("<h", t))
    return bytes(result)


def _encode_b64(data: bytes) -> str:
    """Encode bytes to standard base64 without extra whitespace."""
    return base64.b64encode(data).decode("ascii")


def _decode_b64_strict(s: str) -> bytes:
    """Decode base64 strictly, rejecting non-canonical encoding."""
    # Check for non-canonical: re-encode and compare
    raw = base64.b64decode(s, validate=True)
    canonical = base64.b64encode(raw).decode("ascii")
    if canonical != s:
        raise ValueError("Non-canonical base64 encoding")
    return raw


def export_artifact(sign_weights: List[List[List[int]]],
                    thresholds: List[List[int]],
                    final_sign_weights: List[int],
                    final_threshold: int,
                    score_offset: int,
                    score_shift: int,
                    score_min: int,
                    score_max: int,
                    lower_cutoff: int,
                    upper_cutoff: int,
                    provenance: Dict[str, Any]) -> Dict[str, Any]:
    """Export trained model to artifact dict.

    sign_weights: [layer][neuron] = list of bipolar sign weights
    thresholds: [layer] = list of integer thresholds per neuron
    final_sign_weights: bipolar signs for output neuron
    final_threshold: integer threshold for output neuron
    """
    # Pack weights layer by layer
    packed_layers = []
    for layer_idx, layer_ws in enumerate(sign_weights):
        fan_in = FAN_INS[layer_idx]
        packed_bytes = _pack_weights_to_bytes(layer_ws, fan_in)
        packed_layers.append(_encode_b64(packed_bytes))

    # Pack final layer
    final_packed = _pack_weights_to_bytes([final_sign_weights], FAN_INS[-1])
    packed_layers.append(_encode_b64(final_packed))

    # Pack thresholds
    all_thresholds = []
    for layer_thresh in thresholds:
        all_thresholds.extend(layer_thresh)
    all_thresholds.append(final_threshold)
    threshold_bytes = _pack_thresholds_to_bytes(all_thresholds)

    # Encoder thresholds are stored as a JSON integer list in the artifact
    # (no packed binary form needed)

    artifact = {
        "version": ARTIFACT_VERSION,
        "architecture": {
            "layers": LAYER_SIZES,
            "fan_ins": FAN_INS,
            "input_dim": LAYER_SIZES[0],
            "num_fields": len(NUMERIC_FIELDS),
            "thresholds_per_field": 16,
            "num_pairs": NUM_PAIRS,
        },
        "tokens": TOKENS,
        "pairs": [[a, b] for a, b in PAIR_CATEGORIES],
        "elevated_categories": sorted(ELEVATED_CATEGORIES),
        "encoder_thresholds": ENCODER_THRESHOLDS,
        "packed_weights": packed_layers,
        "neuron_thresholds": _encode_b64(threshold_bytes),
        "score_constants": {
            "offset": score_offset,
            "shift": score_shift,
            "min": score_min,
            "max": score_max,
            "lower_cutoff": lower_cutoff,
            "upper_cutoff": upper_cutoff,
        },
        "provenance": provenance,
    }

    artifact["digest"] = compute_digest(artifact)
    return artifact


def _validate_artifact_structure(artifact: Dict[str, Any]) -> None:
    """Validate artifact structure, types, and values.

    Raises ValueError on any issue.
    """
    allowed_keys = {
        "version", "architecture", "tokens", "pairs", "elevated_categories",
        "encoder_thresholds", "packed_weights", "neuron_thresholds",
        "score_constants", "provenance", "digest",
    }
    unknown = set(artifact.keys()) - allowed_keys
    if unknown:
        raise ValueError(f"Unknown artifact keys: {unknown}")

    if artifact.get("version") != ARTIFACT_VERSION:
        raise ValueError(f"Wrong version: {artifact.get('version')}")

    # Architecture
    arch = artifact.get("architecture")
    if not isinstance(arch, dict):
        raise ValueError("Missing or invalid architecture")
    if arch.get("layers") != LAYER_SIZES:
        raise ValueError("Wrong layer sizes")
    if arch.get("fan_ins") != FAN_INS:
        raise ValueError("Wrong fan_ins")
    if arch.get("input_dim") != LAYER_SIZES[0]:
        raise ValueError("Wrong input_dim")
    if arch.get("num_fields") != len(NUMERIC_FIELDS):
        raise ValueError("Wrong num_fields")
    if arch.get("thresholds_per_field") != 16:
        raise ValueError("Wrong thresholds_per_field")
    if arch.get("num_pairs") != NUM_PAIRS:
        raise ValueError("Wrong num_pairs")

    # Tokens
    tokens = artifact.get("tokens")
    if not isinstance(tokens, list) or len(tokens) != NUM_TOKENS:
        raise ValueError("Wrong tokens")
    for t in tokens:
        if not isinstance(t, str):
            raise ValueError("Token must be string")

    # Pairs
    pairs = artifact.get("pairs")
    if not isinstance(pairs, list) or len(pairs) != NUM_PAIRS:
        raise ValueError("Wrong pairs")
    expected_pairs = [[a, b] for a, b in PAIR_CATEGORIES]
    if pairs != expected_pairs:
        raise ValueError("Invalid pair definitions")

    # Elevated categories
    elev = artifact.get("elevated_categories")
    if not isinstance(elev, list) or set(elev) != ELEVATED_CATEGORIES:
        raise ValueError("Wrong elevated categories")

    # Encoder thresholds
    enc_thresh = artifact.get("encoder_thresholds")
    if enc_thresh != ENCODER_THRESHOLDS:
        raise ValueError("Wrong encoder thresholds")

    # Packed weights
    pw = artifact.get("packed_weights")
    if not isinstance(pw, list) or len(pw) != 3:
        raise ValueError("Wrong packed_weights count")
    for p in pw:
        if not isinstance(p, str):
            raise ValueError("Packed weights must be base64 strings")

    # Neuron thresholds
    if not isinstance(artifact.get("neuron_thresholds"), str):
        raise ValueError("Neuron thresholds must be base64 string")

    # Score constants
    sc = artifact.get("score_constants")
    if not isinstance(sc, dict):
        raise ValueError("Missing score_constants")
    for key in ("offset", "shift", "min", "max", "lower_cutoff", "upper_cutoff"):
        if key not in sc:
            raise ValueError(f"Missing score constant: {key}")
        if not isinstance(sc[key], int):
            raise ValueError(f"Score constant {key} must be int")

    # Validate that score_constants match the hardcoded inference formula.
    # PackedBinaryNetwork.forward() computes: max(min, min(max, offset + (margin << shift)))
    # If the artifact's score_constants differ from the compiled formula,
    # inference would silently use the wrong formula.
    expected_sc = {"offset": 512, "shift": 2, "min": 0, "max": 1000}
    for key, expected_val in expected_sc.items():
        if sc[key] != expected_val:
            raise ValueError(
                f"score_constants mismatch: {key}={sc[key]}, "
                f"expected {expected_val} (must match compiled inference formula)"
            )

    # Digest
    if not isinstance(artifact.get("digest"), str):
        raise ValueError("Missing or invalid digest")


def load_artifact(raw_bytes: bytes) -> Tuple[PackedBinaryNetwork, Dict[str, Any]]:
    """Load and validate artifact from raw JSON bytes.

    Enforces byte limit before parsing. Validates structure, digest,
    base64 encoding, and all shapes/types.

    Returns (network, artifact_dict).
    Raises ValueError on any validation failure.
    """
    if len(raw_bytes) > MAX_ARTIFACT_BYTES:
        raise ValueError(f"Artifact exceeds {MAX_ARTIFACT_BYTES} byte limit: {len(raw_bytes)}")

    text = raw_bytes.decode("utf-8")

    # Check for duplicate keys
    class DuplicateKeyChecker:
        def __init__(self):
            pass

        def __call__(self, pairs):
            d = {}
            for k, v in pairs:
                if k in d:
                    raise ValueError(f"Duplicate JSON key: {k}")
                d[k] = v
            return d

    try:
        artifact = json.loads(text, object_pairs_hook=DuplicateKeyChecker())
    except RecursionError:
        raise ValueError("Excessive JSON nesting")

    _validate_artifact_structure(artifact)

    # Verify digest
    expected_digest = compute_digest(artifact)
    if artifact["digest"] != expected_digest:
        raise ValueError("Digest mismatch - artifact may be corrupted or tampered")

    # Decode packed weights
    layer_weights = []
    for layer_idx in range(2):  # Two hidden layers
        fan_in = FAN_INS[layer_idx]
        words_per_row = (fan_in + 63) // 64
        num_neurons = LAYER_SIZES[layer_idx + 1]
        expected_bytes = num_neurons * words_per_row * 8

        raw = _decode_b64_strict(artifact["packed_weights"][layer_idx])
        if len(raw) != expected_bytes:
            raise ValueError(f"Wrong packed weight size for layer {layer_idx}")

        neurons = []
        offset = 0
        for _ in range(num_neurons):
            words = []
            for _ in range(words_per_row):
                word = struct.unpack_from("<Q", raw, offset)[0]
                words.append(word)
                offset += 8
            neurons.append(words)
        layer_weights.append(neurons)

    # Final layer
    fan_in = FAN_INS[-1]
    words_per_row = (fan_in + 63) // 64
    expected_bytes = words_per_row * 8
    raw = _decode_b64_strict(artifact["packed_weights"][2])
    if len(raw) != expected_bytes:
        raise ValueError("Wrong packed weight size for final layer")

    final_weights = []
    offset = 0
    for _ in range(words_per_row):
        word = struct.unpack_from("<Q", raw, offset)[0]
        final_weights.append(word)
        offset += 8

    # Decode thresholds
    thresh_raw = _decode_b64_strict(artifact["neuron_thresholds"])
    total_thresholds = LAYER_SIZES[1] + LAYER_SIZES[2] + 1  # 256 + 96 + 1 = 353
    expected_thresh_bytes = total_thresholds * 2
    if len(thresh_raw) != expected_thresh_bytes:
        raise ValueError(f"Wrong threshold byte count: {len(thresh_raw)} vs {expected_thresh_bytes}")

    all_thresholds = []
    for i in range(total_thresholds):
        t = struct.unpack_from("<h", thresh_raw, i * 2)[0]
        all_thresholds.append(t)

    # Split thresholds by layer
    offset_t = 0
    hidden_thresholds = []
    for layer_idx in range(2):
        num = LAYER_SIZES[layer_idx + 1]
        hidden_thresholds.append(all_thresholds[offset_t:offset_t + num])
        offset_t += num

    final_threshold = all_thresholds[offset_t]

    # Validate thresholds are in valid range
    for layer_idx in range(2):
        fan_in = FAN_INS[layer_idx]
        for t in hidden_thresholds[layer_idx]:
            if t < -fan_in or t > fan_in + 1:
                raise ValueError(f"Invalid threshold {t} for fan_in {fan_in}")
    fan_in = FAN_INS[-1]
    if final_threshold < -fan_in or final_threshold > fan_in + 1:
        raise ValueError(f"Invalid final threshold {final_threshold} for fan_in {fan_in}")

    # Validate nonzero padding bits in packed weights
    for layer_idx in range(2):
        fan_in_l = FAN_INS[layer_idx]
        remainder = fan_in_l % 64
        if remainder != 0:
            mask = (1 << remainder) - 1
            for neuron_words in layer_weights[layer_idx]:
                last_word = neuron_words[-1]
                if last_word & ~mask:
                    raise ValueError(f"Nonzero padding in layer {layer_idx} weights")
    # Final layer
    fan_in_l = FAN_INS[-1]
    remainder = fan_in_l % 64
    if remainder != 0:
        mask = (1 << remainder) - 1
        last_word = final_weights[-1]
        if last_word & ~mask:
            raise ValueError("Nonzero padding in final layer weights")

    network = PackedBinaryNetwork(
        layer_weights=layer_weights,
        thresholds=hidden_thresholds,
        final_weights=final_weights,
        final_threshold=final_threshold,
    )

    return network, artifact


def save_artifact(artifact: Dict[str, Any], path: str) -> int:
    """Save artifact to file. Returns bytes written."""
    data = json.dumps(artifact, indent=2, sort_keys=True)
    raw = data.encode("utf-8")
    if len(raw) > MAX_ARTIFACT_BYTES:
        raise ValueError(f"Artifact too large: {len(raw)} bytes")
    with open(path, "wb") as f:
        f.write(raw)
    return len(raw)
