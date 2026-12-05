"""Frozen-export acceptance tests. Run with python3 -B -I this_file.py."""
import base64
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
SPEC = importlib.util.spec_from_file_location("sentinel_export", ROOT / "sentinel_export.py")
export = None
if SPEC and Path(SPEC.origin).exists():
    export = importlib.util.module_from_spec(SPEC)
    SPEC.loader.exec_module(export)


class FrozenExportTests(unittest.TestCase):
    def setUp(self):
        self.assertIsNotNone(export, "Missing frozen Sentinel exporter")

    def build(self, artifact=None, schema=None):
        return export.build_sentinel_export(artifact or ROOT / "model.json", schema or ROOT / "schema.json")

    def test_frozen_export_identities_and_full_corpus(self):
        result = self.build()
        m = result["manifest"]
        self.assertEqual(m["artifactSha256"], "0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001")
        self.assertEqual(m["artifactFileSha256"], "bb703bbfb41e544caeacbcb283d98d1317165a9c6c5150123944a4437a4c6aee")
        self.assertEqual(m["payloadOffsets"], [0, 6144, 9216, 9232, 9744, 9936, 9938])
        self.assertEqual(len(result["payload"]), 9938)
        self.assertEqual(result["runtime"], b"\0" + result["payload"])
        self.assertEqual(m["payloadKeccak"], "0xb2b1ecb47b624f9d8d3ee3382a0c55d448d6820bbbf3d74b316ba3c005243cd2")
        self.assertEqual(m["dataRuntimeHash"], "0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0")
        corpus = result["corpus"]
        self.assertEqual(sum(v["kind"] == "math" for v in corpus["vectors"]), 1004)
        self.assertEqual(len({v["id"] for v in corpus["vectors"]}), len(corpus["vectors"]))
        self.assertEqual(set(corpus["semanticZones"]), {"allow", "risk", "defer"})
        for v in corpus["vectors"]:
            self.assertEqual(len(v["words"]), 3)
            self.assertTrue(all(type(w) is str for w in v["words"]))
            self.assertEqual(len(bytes.fromhex(v["abiWords"][2:])), 96)
            self.assertEqual(len(bytes.fromhex(v["leWords"][2:])), 24)
            self.assertEqual(len(v["hidden0"]), 4)
            self.assertEqual(len(v["hidden1"]), 2)
            self.assertEqual(v["margin"], v["outputDot"] - corpus["outputThreshold"])
            self.assertEqual(v["score"], max(0, min(1000, 512 + (v["margin"] << 2))))
        self.assertFalse(m["executionReady"])

    def test_encoder_boundaries_pairs_and_validation(self):
        from riskguard.features import NUMERIC_FIELDS, TOKENS, PAIR_CATEGORIES
        from riskguard.inference import pack_bipolar
        values = {0, 65535}
        for k in range(16):
            values.update({(1 << k) - 1, 1 << k, (1 << k) + 1})
        for field in NUMERIC_FIELDS:
            for value in values:
                raw = export.boundary_fixture(field, value)
                words = export.encode_raw(raw)
                expected = []
                for f in NUMERIC_FIELDS:
                    expected.extend(1 if raw[f] >= (1 << k) else -1 for k in range(16))
                expected.extend([1] + [-1] * 15)
                self.assertEqual(words, pack_bipolar(expected)[0], (field, value))
        base = export.boundary_fixture("account_age_days", 1)
        for category, (a, b) in enumerate(PAIR_CATEGORIES):
            raw = dict(base, token_in=TOKENS[a], token_out=TOKENS[b])
            words = export.encode_raw(raw)
            self.assertEqual(words[2] >> 48, 1 << category)
            self.assertEqual(words, export.encode_raw(dict(raw, token_in=TOKENS[b], token_out=TOKENS[a])))
        bad = []
        missing = dict(base); missing.pop("tx_amount_usd"); bad.append(missing)
        bad.append(dict(base, unexpected=1))
        for value in [True, 1.5, "1", None, -1, 65536]:
            bad.append(dict(base, tx_amount_usd=value))
        bad.extend([dict(base, token_in="not-an-address"), dict(base, token_in=TOKENS[1]),
                    dict(base, token_in=TOKENS[6], token_out=TOKENS[7]),
                    dict(base, tx_count_30d=1, tx_count_24h=2), dict(base, tx_count_30d=1, unique_recipients_30d=2),
                    dict(base, tx_count_30d=1, prior_pair_count_30d=2),
                    dict(base, tx_count_30d=0, tx_count_24h=0, unique_recipients_30d=0,
                         prior_pair_count_30d=0, historical_avg_usd=1)])
        for raw in bad:
            with self.assertRaises(ValueError):
                export.encode_raw(raw)

    def test_reject_tampered_schema_or_model(self):
        from riskguard.artifact import compute_digest
        original = json.loads((ROOT / "model.json").read_text())
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "model.json"
            changes = [lambda a: a.update(digest="0" * 64),
                       lambda a: a["tokens"].__setitem__(0, "0x" + "f" * 40),
                       lambda a: a["architecture"].update(input_dim=191),
                       lambda a: a["score_constants"].update(lower_cutoff=489),
                       lambda a: a["packed_weights"].__setitem__(0, "!"),
                       lambda a: a.update(neuron_thresholds=base64.b64encode(struct.pack("<h", 194) + base64.b64decode(a["neuron_thresholds"])[2:]).decode()),
                       lambda a: a["packed_weights"].__setitem__(2, base64.b64encode(base64.b64decode(a["packed_weights"][2])[:-1] + b"\x80").decode())]
            for change in changes:
                a = json.loads(json.dumps(original)); change(a)
                if a["digest"] != "0" * 64:
                    a["digest"] = compute_digest(a)
                p.write_text(json.dumps(a))
                with self.assertRaises(ValueError): self.build(artifact=p)
            p.write_text('{"version":"1.0.0","version":"1.0.0"}')
            with self.assertRaises(ValueError): self.build(artifact=p)
            s = Path(tmp) / "schema.json"
            schema = json.loads((ROOT / "schema.json").read_text())
            for key, value in [("numericFields", list(reversed(schema["numericFields"]))),
                               ("encoderThresholds", [0] * 16), ("dataScope", "live")]:
                mutated = dict(schema); mutated[key] = value; s.write_text(json.dumps(mutated))
                with self.assertRaises(ValueError): self.build(schema=s)
            s.write_text('{"version":1,"version":1}')
            with self.assertRaises(ValueError): self.build(schema=s)

    def test_repeat_export_byte_identical(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b = Path(tmp) / "a", Path(tmp) / "b"
            export.write_export(self.build(), a)
            export.write_export(self.build(), b)
            self.assertEqual(sorted(p.name for p in a.iterdir()), sorted(p.name for p in b.iterdir()))
            for p in a.iterdir(): self.assertEqual(p.read_bytes(), (b / p.name).read_bytes(), p.name)


if __name__ == "__main__": unittest.main(verbosity=2)
