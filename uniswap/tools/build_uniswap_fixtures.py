"""Re-derive paired category-2 synthetic fixtures from frozen Python inference.
No external source imports; no scores used as inference inputs.
"""
import json
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "model"))
from sentinel_export import encode_raw, trace
from riskguard.artifact import load_artifact
from riskguard.features import resolve_pair


def build():
    net, _ = load_artifact((ROOT / "model/model.json").read_bytes())
    golden = json.loads((ROOT / "fixtures/v1-golden.json").read_text())["vectors"]
    raw = {
        "safe": golden[7]["input"], "risk": golden[1]["input"],
        "defer": {"account_age_days":512,"tx_amount_usd":128,"historical_avg_usd":64,
            "tx_count_24h":3,"tx_count_30d":5,"historical_total_usd_24h":200,
            "balance_usd_before":256,"unique_recipients_30d":2,"recipient_age_days":256,
            "prior_pair_count_30d":5,"minutes_since_last_tx":64,
            "token_in":"0x0000000000000000000000000000000000000001",
            "token_out":"0x0000000000000000000000000000000000000004"}
    }
    result = {}
    for name, fixture in raw.items():
        words = encode_raw(fixture)
        t = trace(net, words)
        result[name] = {"raw": fixture, "pairCategory": resolve_pair(fixture["token_in"], fixture["token_out"]),
            "words": [str(w) for w in words], "margin": t["margin"], "score": t["score"]}
    return result

if __name__ == "__main__":
    output = {"scope": "local_core_synthetic_only", "mappingStatus": "provisional_local_only_not_live_schema",
        "fixtures": build()}
    (ROOT / "fixtures/contexts.json").write_text(json.dumps(output, indent=2) + "\n")
    print(json.dumps({k: {f:v[f] for f in ["words", "margin", "score"]} for k,v in output["fixtures"].items()}, indent=2))
