"""Sentinel frozen schema/export. All reference imports are local copies.

The payload serializer is build_payload() from the copied exporter. This module
adds strict semantic checks, canonical schema bytes and independent Python traces.
An unavailable real-token mapping is deliberately blocked for execution.
"""
import argparse
import hashlib
import json
from pathlib import Path
import random
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import export_solidity_v1 as baseline
from riskguard.artifact import load_artifact
from riskguard.features import (NUMERIC_FIELDS, TOKENS, PAIR_CATEGORIES,
    ENCODER_THRESHOLDS, ELEVATED_CATEGORIES, validate_input, resolve_pair, encode_features)
from riskguard.inference import pack_bipolar, packed_dot


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def strict_json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result: raise ValueError("Duplicate JSON key: " + key)
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=pairs,
                      parse_constant=lambda x: (_ for _ in ()).throw(ValueError(x)))


def frozen_schema():
    return {
        "version": 1, "dataScope": "synthetic_only",
        "numericFields": NUMERIC_FIELDS, "numericDomain": {"min": 0, "max": 65535, "type": "integer_not_bool"},
        "encoderThresholds": ENCODER_THRESHOLDS,
        "validation": {"exactKeys": NUMERIC_FIELDS + ["token_in", "token_out"],
            "addressFormat": "0[xX][0-9a-fA-F]{40}", "normalize": "lowercase",
            "differentTokens": True, "knownUnorderedPairRequired": True,
            "countsAtMostTxCount30d": ["tx_count_24h", "unique_recipients_30d", "prior_pair_count_30d"],
            "zeroTxCount30dRequiresZero": ["historical_avg_usd", "tx_count_24h", "historical_total_usd_24h", "unique_recipients_30d", "prior_pair_count_30d"]},
        "packing": {"laneBits": 64, "bitOrder": "LSB_first", "rowOrder": "row_major",
            "positiveBit": 1, "negativeBit": 0, "numericBits": 176,
            "categoryBits": 16, "categoryEncoding": "one_hot", "payloadEndian": "little",
            "inputHashEncoding": "abi.encode(uint64[3])_96_bytes"},
        "model": {"layers": [192, 256, 96, 1], "fanIns": [192, 256, 96],
            "hiddenPositive": "signed_dot_greater_or_equal_signed_threshold", "outputLastLaneMask": "low32",
            "score": {"offset": 512, "shift": 2, "min": 0, "max": 1000, "allowCutoff": 488, "riskCutoff": 552}},
        "tokens": TOKENS, "pairs": [list(p) for p in PAIR_CATEGORIES],
        "elevatedCategories": sorted(ELEVATED_CATEGORIES),
        "venueTokenMapping": {"version": 1, "status": "unavailable_blocked_for_execution", "chains": [296, 11155111], "entries": []}
    }


def encode_raw(raw):
    data, error = validate_input(raw)
    if error: raise ValueError(str(error["reason_codes"]))
    category = resolve_pair(data["token_in"], data["token_out"])
    if category is None: raise ValueError("Unknown category")
    return pack_bipolar(encode_features(data, category))[0]


def boundary_fixture(field, value):
    raw = {f: 1 for f in NUMERIC_FIELDS}
    raw.update(tx_count_24h=1, tx_count_30d=65535, unique_recipients_30d=1, prior_pair_count_30d=1,
               token_in=TOKENS[0], token_out=TOKENS[1])
    raw[field] = value
    if field == "tx_count_30d" and value == 0:
        for f in ["historical_avg_usd", "tx_count_24h", "historical_total_usd_24h", "unique_recipients_30d", "prior_pair_count_30d"]: raw[f] = 0
    return raw


def trace(net, words):
    current = list(words)
    hidden, dots = [], []
    for index in range(2):
        layer_dots = [packed_dot(current, weights, net.fan_ins[index]) for weights in net.layer_weights[index]]
        acts = [1 if d >= t else -1 for d, t in zip(layer_dots, net.thresholds[index])]
        current = pack_bipolar(acts)[0]
        hidden.append([str(w) for w in current]); dots.append(layer_dots)
    out = packed_dot(current, net.final_weights, 96)
    margin = out - net.final_threshold
    return {"hidden0": hidden[0], "hidden1": hidden[1], "layerDots": dots,
            "outputDot": out, "margin": margin, "score": max(0, min(1000, 512 + (margin << 2)))}


def keccak_many(blobs):
    script = 'import {keccak256} from "ethers";let s="";for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(keccak256)));'
    proc = subprocess.run(["node", "--input-type=module", "-e", script],
        input=json.dumps(["0x" + b.hex() for b in blobs]), text=True, capture_output=True,
        cwd=ROOT.parent / "contracts", check=True)
    return json.loads(proc.stdout)


def build_sentinel_export(artifact_path, schema_path, seed=20261205, random_count=1000):
    if type(random_count) is not int or random_count < 1000: raise ValueError("At least 1000 random vectors required")
    raw = Path(artifact_path).read_bytes()
    net, art = load_artifact(raw)
    expected = frozen_schema()
    if (art["tokens"] != TOKENS or art["pairs"] != expected["pairs"] or
        art["encoder_thresholds"] != ENCODER_THRESHOLDS or
        art["score_constants"] != {"offset": 512, "shift": 2, "min": 0, "max": 1000, "lower_cutoff": 488, "upper_cutoff": 552}):
        raise ValueError("Frozen artifact semantics mismatch")
    file_hash = hashlib.sha256(raw).hexdigest()
    if art["digest"] != baseline.EXPECTED_DIGEST or file_hash != baseline.EXPECTED_SHA256:
        raise ValueError("Frozen artifact identity mismatch")
    schema = strict_json(Path(schema_path).read_bytes())
    # Exact type-sensitive canonical comparison: Python's True == 1 must not pass.
    if canonical(schema) != canonical(expected): raise ValueError("Frozen schema mismatch; mapping changes require explicit re-freeze")
    schema_bytes = canonical(schema)
    saved = baseline.ARTIFACT_PATH
    try:
        baseline.ARTIFACT_PATH = str(Path(artifact_path).resolve())
        payload = baseline.build_payload()
    finally: baseline.ARTIFACT_PATH = saved
    runtime = b"\0" + payload
    rng = random.Random(seed)
    vectors = []
    def add(words, kind, raw_fixture=None):
        words = list(words)
        v = {"id": f"{kind}-{len(vectors):05d}", "kind": kind, "words": [str(w) for w in words],
             "leWords": "0x" + b"".join(w.to_bytes(8, "little") for w in words).hex(),
             "abiWords": "0x" + b"".join(w.to_bytes(32, "big") for w in words).hex(), **trace(net, words)}
        if raw_fixture is not None: v["raw"] = raw_fixture
        vectors.append(v)
    for words in [[0]*3, [(1 << 64)-1]*3, [0xAAAAAAAAAAAAAAAA]*3, [0x5555555555555555]*3]: add(words, "math")
    for _ in range(random_count): add([rng.getrandbits(64) for _ in range(3)], "math")
    # Every boundary and both directions of every category are persisted, not sampled.
    values = {0, 65535}
    for k in range(16): values.update({(1 << k)-1, 1 << k, (1 << k)+1})
    for field in NUMERIC_FIELDS:
        for value in sorted(values):
            fixture = boundary_fixture(field, value); add(encode_raw(fixture), "semantic", fixture)
    for a, b in PAIR_CATEGORIES:
        for x, y in [(a, b), (b, a)]:
            fixture = boundary_fixture("account_age_days", 1)
            fixture.update(token_in=TOKENS[x], token_out=TOKENS[y]); add(encode_raw(fixture), "semantic", fixture)
    zones = {}
    def zone(score): return "allow" if score <= 488 else "risk" if score >= 552 else "defer"
    for v in vectors:
        if v["kind"] == "semantic": zones.setdefault(zone(v["score"]), v["id"])
    # Search deterministic valid fixtures until all display zones have honest examples.
    for _ in range(10000):
        if len(zones) == 3: break
        fixture = {f: rng.randrange(65536) for f in NUMERIC_FIELDS}
        count = rng.randrange(1, 65536); fixture["tx_count_30d"] = count
        for f in ["tx_count_24h", "unique_recipients_30d", "prior_pair_count_30d"]: fixture[f] = rng.randrange(count + 1)
        a, b = rng.choice(PAIR_CATEGORIES); fixture.update(token_in=TOKENS[a], token_out=TOKENS[b])
        words = encode_raw(fixture); z = zone(trace(net, words)["score"])
        if z not in zones: add(words, "semantic", fixture); zones[z] = vectors[-1]["id"]
    blobs = [payload, runtime, schema_bytes] + [bytes.fromhex(v["abiWords"][2:]) for v in vectors]
    hashes = keccak_many(blobs)
    for v, h in zip(vectors, hashes[3:]): v["inputHash"] = h
    corpus = {"version": 1, "seed": seed, "randomCount": random_count,
              "outputThreshold": net.final_threshold, "semanticZones": zones,
              "coverageGaps": sorted({"allow", "risk", "defer"} - set(zones)), "vectors": vectors}
    manifest = {"version": 1, "dataScope": "synthetic_only", "executionReady": False,
        "executionBlockers": ["Reviewed real chain-scoped venue-token mapping unavailable"],
        "artifactSha256": "0x" + art["digest"], "artifactFileSha256": file_hash,
        "payloadKeccak": hashes[0], "dataRuntimeHash": hashes[1], "schemaHash": hashes[2],
        "payloadLength": len(payload), "dataRuntimeLength": len(runtime),
        "payloadOffsets": [0,6144,9216,9232,9744,9936,9938],
        "corpusCount": len(vectors), "corpusSha256": hashlib.sha256(canonical(corpus)).hexdigest()}
    return {"payload": payload, "runtime": runtime, "schema": schema_bytes, "manifest": manifest, "corpus": corpus}


def write_export(result, out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    for name, value in {"payload.bin": result["payload"], "data-runtime.bin": result["runtime"],
        "schema.json": result["schema"], "model-manifest.json": canonical(result["manifest"]),
        "corpus.json": canonical(result["corpus"])}.items(): (out / name).write_bytes(value)


if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--artifact", type=Path, default=ROOT / "model.json")
    p.add_argument("--schema", type=Path, default=ROOT / "schema.json"); p.add_argument("--out", type=Path, default=ROOT / "fixtures")
    p.add_argument("--seed", type=int, default=20261205); p.add_argument("--random-count", type=int, default=1000)
    a = p.parse_args(); result = build_sentinel_export(a.artifact, a.schema, a.seed, a.random_count)
    write_export(result, a.out); print(json.dumps(result["manifest"], indent=2))
