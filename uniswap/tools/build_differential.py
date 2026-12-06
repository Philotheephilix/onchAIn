"""Recompute all reference margins/scores/hidden traces from the copied Python model."""
import json
from pathlib import Path
import struct
import sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"model"))
from sentinel_export import trace
from riskguard.artifact import load_artifact


def build():
    net,_=load_artifact((ROOT/"model/model.json").read_bytes())
    corpus=json.loads((ROOT/"fixtures/corpus.json").read_text())
    output=bytearray()
    for row in corpus["vectors"]:
        words=[int(w) for w in row["words"]]
        t=trace(net,words)
        for field in ["margin","score","hidden0","hidden1","outputDot"]:
            if t[field]!=row[field]: raise ValueError("Frozen corpus mismatch: "+row["id"]+" "+field)
        output+=struct.pack("<9Q",*(words+[int(w) for w in t["hidden0"]]+[int(w) for w in t["hidden1"]]))
        output+=struct.pack(">iiH",t["outputDot"],t["margin"],t["score"])
    (ROOT/"fixtures/differential.bin").write_bytes(output)
    print(f"Python re-derived {len(corpus['vectors'])} rows, {len(output)} bytes")

if __name__=="__main__": build()
