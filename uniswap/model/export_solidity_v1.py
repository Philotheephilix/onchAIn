"""Solidity v1 payload exporter for EVM Risk Guard.

Exports the frozen v1 binary model artifact into:
  - v1-payload.bin: raw binary payload for SSTORE2
  - v1-manifest.json: approved manifest with Keccak hash and cutoffs
  - v1-golden.json: golden test vectors from actual model inference

Uses the existing v1 loader/inference/features modules unchanged.
Ethereum Keccak-256 computed via Node.js ethers (never hashlib.sha3_256).
"""
import base64
import hashlib
import json
import os
import struct
import subprocess
import sys
import tempfile

# Self-contained copy: import the frozen reference beside this script.
PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PROJECT_ROOT)

from riskguard.artifact import load_artifact
from riskguard.features import (
    validate_input, resolve_pair, encode_features,
    TOKENS, PAIR_CATEGORIES, NUMERIC_FIELDS,
)
from riskguard.inference import pack_bipolar, packed_dot

ARTIFACT_PATH = os.path.join(PROJECT_ROOT, "model.json")
FIXTURES_DIR = os.path.join(PROJECT_ROOT, "fixtures")

EXPECTED_SHA256 = "bb703bbfb41e544caeacbcb283d98d1317165a9c6c5150123944a4437a4c6aee"
EXPECTED_DIGEST = "c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001"


def _verify_artifact_hash():
    """Verify the frozen artifact SHA-256."""
    with open(ARTIFACT_PATH, "rb") as f:
        raw = f.read()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != EXPECTED_SHA256:
        raise ValueError(f"Artifact SHA-256 mismatch: {actual} != {EXPECTED_SHA256}")
    return raw


def _load_model():
    """Load the v1 model strictly."""
    raw = _verify_artifact_hash()
    net, art = load_artifact(raw)
    if art["digest"] != EXPECTED_DIGEST:
        raise ValueError(f"Artifact digest mismatch: {art['digest']} != {EXPECTED_DIGEST}")
    return net, art


def build_payload():
    """Build the binary payload from the frozen artifact.

    Layout:
      [0, 6144)      Layer 1 weights: 256 neurons x 3 uint64 LE
      [6144, 9216)    Layer 2 weights: 96 neurons x 4 uint64 LE
      [9216, 9232)    Output weights: 1 neuron x 2 uint64 LE
      [9232, 9744)    Layer 1 thresholds: 256 x int16 LE
      [9744, 9936)    Layer 2 thresholds: 96 x int16 LE
      [9936, 9938)    Output threshold: 1 x int16 LE

    Total: 9938 bytes.
    """
    _, art = _load_model()

    payload = bytearray()

    # Weight regions - decode base64 directly from artifact
    # Layer 1: 256 neurons, fan_in=192, 3 words/neuron = 6144 bytes
    l1_bytes = base64.b64decode(art["packed_weights"][0])
    assert len(l1_bytes) == 6144
    payload.extend(l1_bytes)

    # Layer 2: 96 neurons, fan_in=256, 4 words/neuron = 3072 bytes
    l2_bytes = base64.b64decode(art["packed_weights"][1])
    assert len(l2_bytes) == 3072
    payload.extend(l2_bytes)

    # Output: 1 neuron, fan_in=96, 2 words = 16 bytes
    out_bytes = base64.b64decode(art["packed_weights"][2])
    assert len(out_bytes) == 16
    payload.extend(out_bytes)

    # Threshold region - decode base64 directly
    thresh_bytes = base64.b64decode(art["neuron_thresholds"])
    assert len(thresh_bytes) == 706
    payload.extend(thresh_bytes)

    assert len(payload) == 9938
    return bytes(payload)


def _ethereum_keccak256(data: bytes) -> str:
    """Compute Ethereum Keccak-256 using Node.js ethers library.

    Returns 0x-prefixed hex string.
    This is NOT the same as hashlib.sha3_256 (which is NIST SHA-3).
    """
    hex_data = "0x" + data.hex()
    # Use only the local pinned ethers toolchain.
    solidity_dir = os.path.join(os.path.dirname(PROJECT_ROOT), "contracts")
    script = f'import {{ keccak256 }} from "ethers"; console.log(keccak256("{hex_data}"));'
    result = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        capture_output=True, text=True, cwd=solidity_dir
    )
    if result.returncode != 0:
        raise RuntimeError(f"Node keccak256 failed: {result.stderr}")
    return result.stdout.strip()


def build_manifest():
    """Build the approved manifest for contract deployment.

    Contains: modelId, runtime Keccak, cutoffs, artifact digest, payload length.
    """
    _, art = _load_model()
    payload = build_payload()

    # Runtime code = STOP prefix + payload
    runtime = bytes([0x00]) + payload

    # Compute Ethereum Keccak-256 of runtime code
    runtime_keccak = _ethereum_keccak256(runtime)

    # Model ID is the first 32 bytes of the artifact digest
    model_id = "0x" + art["digest"]

    sc = art["score_constants"]

    return {
        "modelId": model_id,
        "runtimeKeccak": runtime_keccak,
        "artifactDigest": art["digest"],
        "lowerCutoff": sc["lower_cutoff"],
        "upperCutoff": sc["upper_cutoff"],
        "payloadLength": len(payload),
        "runtimeLength": len(runtime),
        "architecture": {
            "layers": art["architecture"]["layers"],
            "fanIns": art["architecture"]["fan_ins"],
        },
    }


def _trace_inference(net, features):
    """Full trace of inference for golden vectors."""
    packed_input, _ = pack_bipolar(features)

    layer_dots = []
    layer_activations = []
    current = list(packed_input)

    for layer_idx in range(2):
        fan_in = net.fan_ins[layer_idx]
        neurons = net.layer_weights[layer_idx]
        threshs = net.thresholds[layer_idx]
        dots = []
        acts = []
        for n in range(len(neurons)):
            d = packed_dot(current, neurons[n], fan_in)
            dots.append(d)
            acts.append(1 if d >= threshs[n] else -1)
        layer_dots.append(dots)
        layer_activations.append(acts)
        current, _ = pack_bipolar(acts)

    # Output
    out_dot = packed_dot(current, net.final_weights, net.fan_ins[-1])
    out_thresh = net.final_threshold
    margin = out_dot - out_thresh
    score = max(0, min(1000, 512 + (margin << 2)))

    return {
        "packedInput": [hex(w) for w in packed_input],
        "layerDots": layer_dots,
        "layerActivations": layer_activations,
        "outputDot": out_dot,
        "outputThreshold": out_thresh,
        "margin": margin,
        "score": score,
    }


def build_golden_vectors():
    """Build golden test vectors from actual v1 model inference."""
    net, art = _load_model()

    # Reference test cases covering different scenarios
    test_cases = [
        # Low risk: old account, small amount, below average
        {
            "account_age_days": 1024, "tx_amount_usd": 32,
            "historical_avg_usd": 64, "tx_count_24h": 2,
            "tx_count_30d": 20, "historical_total_usd_24h": 128,
            "balance_usd_before": 4096, "unique_recipients_30d": 5,
            "recipient_age_days": 512, "prior_pair_count_30d": 3,
            "minutes_since_last_tx": 1024,
            "token_in": TOKENS[0], "token_out": TOKENS[1],
        },
        # High risk: young account, huge amount, elevated pair
        {
            "account_age_days": 4, "tx_amount_usd": 16384,
            "historical_avg_usd": 32, "tx_count_24h": 1,
            "tx_count_30d": 5, "historical_total_usd_24h": 32,
            "balance_usd_before": 256, "unique_recipients_30d": 2,
            "recipient_age_days": 32, "prior_pair_count_30d": 1,
            "minutes_since_last_tx": 64,
            "token_in": TOKENS[0], "token_out": TOKENS[3],
        },
        # Zero history
        {
            "account_age_days": 128, "tx_amount_usd": 256,
            "historical_avg_usd": 0, "tx_count_24h": 0,
            "tx_count_30d": 0, "historical_total_usd_24h": 0,
            "balance_usd_before": 1024, "unique_recipients_30d": 0,
            "recipient_age_days": 64, "prior_pair_count_30d": 0,
            "minutes_since_last_tx": 50000,
            "token_in": TOKENS[2], "token_out": TOKENS[3],
        },
        # All fields at zero (except tokens, min_since_last=0 valid)
        {
            "account_age_days": 0, "tx_amount_usd": 0,
            "historical_avg_usd": 0, "tx_count_24h": 0,
            "tx_count_30d": 0, "historical_total_usd_24h": 0,
            "balance_usd_before": 0, "unique_recipients_30d": 0,
            "recipient_age_days": 0, "prior_pair_count_30d": 0,
            "minutes_since_last_tx": 0,
            "token_in": TOKENS[0], "token_out": TOKENS[1],
        },
        # All fields at max
        {
            "account_age_days": 65535, "tx_amount_usd": 65535,
            "historical_avg_usd": 65535, "tx_count_24h": 65535,
            "tx_count_30d": 65535, "historical_total_usd_24h": 65535,
            "balance_usd_before": 65535, "unique_recipients_30d": 65535,
            "recipient_age_days": 65535, "prior_pair_count_30d": 65535,
            "minutes_since_last_tx": 65535,
            "token_in": TOKENS[4], "token_out": TOKENS[5],
        },
        # Reversed pair (should give same features as pair (0,1))
        {
            "account_age_days": 1024, "tx_amount_usd": 32,
            "historical_avg_usd": 64, "tx_count_24h": 2,
            "tx_count_30d": 20, "historical_total_usd_24h": 128,
            "balance_usd_before": 4096, "unique_recipients_30d": 5,
            "recipient_age_days": 512, "prior_pair_count_30d": 3,
            "minutes_since_last_tx": 1024,
            "token_in": TOKENS[1], "token_out": TOKENS[0],
        },
        # Each of the 16 pairs (using same numeric data)
    ]

    # Add one vector per pair category
    base_data = {
        "account_age_days": 512, "tx_amount_usd": 128,
        "historical_avg_usd": 64, "tx_count_24h": 3,
        "tx_count_30d": 30, "historical_total_usd_24h": 200,
        "balance_usd_before": 2048, "unique_recipients_30d": 8,
        "recipient_age_days": 256, "prior_pair_count_30d": 5,
        "minutes_since_last_tx": 512,
    }
    for pair_idx, (a, b) in enumerate(PAIR_CATEGORIES):
        d = dict(base_data)
        d["token_in"] = TOKENS[a]
        d["token_out"] = TOKENS[b]
        test_cases.append(d)

    vectors = []
    for data in test_cases:
        vd, err = validate_input(data)
        if err is not None:
            continue
        pair_cat = resolve_pair(vd["token_in"], vd["token_out"])
        if pair_cat is None:
            continue
        features = encode_features(vd, pair_cat)
        trace = _trace_inference(net, features)
        vectors.append({
            "input": data,
            "pairCategory": pair_cat,
            "features": features,
            **trace,
        })

    return {
        "modelDigest": art["digest"],
        "modelSha256": EXPECTED_SHA256,
        "vectors": vectors,
    }


def export_all():
    """Export all fixtures."""
    os.makedirs(FIXTURES_DIR, exist_ok=True)

    # Payload
    payload = build_payload()
    payload_path = os.path.join(FIXTURES_DIR, "v1-payload.bin")
    with open(payload_path, "wb") as f:
        f.write(payload)
    print(f"Wrote {payload_path} ({len(payload)} bytes)")

    # Manifest
    manifest = build_manifest()
    manifest_path = os.path.join(FIXTURES_DIR, "v1-manifest.json")
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"Wrote {manifest_path}")

    # Golden vectors
    golden = build_golden_vectors()
    golden_path = os.path.join(FIXTURES_DIR, "v1-golden.json")
    with open(golden_path, "w") as f:
        json.dump(golden, f, indent=2)
    print(f"Wrote {golden_path} ({len(golden['vectors'])} vectors)")


if __name__ == "__main__":
    export_all()
