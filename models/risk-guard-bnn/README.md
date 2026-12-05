# risk-guard-bnn — deterministic on-chain tx-risk model

The **deterministic transaction-risk model** at the heart of the Sentinel guardian: a
binary neural network (XNOR + popcount, **integer-only, no floats**) that runs **fully
on-chain** and classifies a transaction as **allow / defer / risk**. Because every op is
exact integer arithmetic, the compiled evaluator returns a **bit-identical verdict on any
EVM chain** — that reproducibility is the model's core property, not a side effect.

## What's here
- `contracts/` — the Solidity workspace (solc 0.8.30, viaIR, `bytecode_hash=none`):
  - `src/SentinelBNN.sol` — frozen evaluator, **constructor-set storage, no setters/owner/upgrade**; `evaluate(uint64[3]) view returns (int32 margin, uint16 score)`.
  - `src/ContextRegistry.sol` — admitted-context registry (paired adapter/venue bindings frozen in the constructor; unknown contexts revert).
  - `src/SentinelTypes.sol`, `src/interfaces/ISentinel*.sol` — shared types/interfaces.
  - `src/bnn/{BinaryInference64,ModelStore}.sol` — the inference math + STOP-prefixed data contract (byte-identical reuse of the proven originals).
  - `test/`, `scripts/`, `build/` (captured standard-JSON/metadata), `results/` (proof evidence), `SPINE-REVIEW.md` (independent review: PASS).
- `model/` — Python reference + exporter, frozen `model.json`, canonical `schema.json`, and fixtures (payload, corpus, golden traces).

## Verification (local, captured in `contracts/results/`)
- **Exhaustive differential: 1,542 / 1,542 vectors PASS, 0 mismatches** (1,004 math + 538 semantic) — Python ↔ Solidity margin/score + every hidden-layer trace. No sampling. `local-proof.json` (`complete:true`).
- **Two independent deployments → byte-identical runtime** (different data-store pointers, same evaluator bytes/hash) — the cross-chain determinism guarantee, proven locally.
- 7/7 behavioral/registry/integrity tests; Python export 4/4; independent review PASS.
- Local gas: ~3.16M per `evaluate`; evaluator runtime 2,239 B, STOP data runtime 9,939 B.

## Frozen identities
```
artifact SHA-256   c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001
payload keccak256  0xb2b1ecb47b624f9d8d3ee3382a0c55d448d6820bbbf3d74b316ba3c005243cd2
data-runtime kec.  0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0
schema keccak256   0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693
```

## Status
Local build + verification complete. Testnet deployment (Sepolia + Hedera), explorer
verification, and the real token/venue mapping are deliberate later gates — the schema
records `executionReady:false` until a reviewed mapping re-freeze. Synthetic-only inputs;
this is a verifiable-inference model, not a claim of real-world toxicity prediction.
