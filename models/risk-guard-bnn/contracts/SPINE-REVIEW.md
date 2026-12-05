# Sentinel BNN Spine — Fable Review Gate

**Scope:** Solidity spine (`SentinelBNN`, `ContextRegistry`, `SentinelTypes`, `ISentinel*`, copied `bnn/*`), local tests, `compile.mjs`, `foundry.toml`, and the Python export (`sentinel_export.py`, `export_solidity_v1.py`, `schema.json`, `model/tests/*`).
**Reviewer:** independent Fable gate (static review; did not run deploys/transactions; did not edit or move files).
**Date:** 2026-12-05.

## VERDICT: PASS

No mustFix. Two minor advisories (non-blocking) recorded below. The exhaustive 1542-vector differential is **still running** (observed at `Exact evaluator + golden trace 100/1542` in `results/differential-run.log`); its full result is **PENDING** and is NOT claimed here.

---

## 1. Frozen evaluator correctness & integrity — PASS

- `SentinelBNN` wraps `BinaryInference64.forward` + a STOP-prefixed data store correctly.
- **Constructor-set storage only.** `_dataContract`, `_dataRuntimeHash`, `_modelHash`, `_schemaHash` are `private` storage written once in the constructor. There are **no setters, no owner, no proxy/upgrade, no model-switch path**. The only mutating opcodes (SSTORE) run in initcode; the deployed runtime is view-only (confirmed by the forbidden-opcode scan in the test, which forbids `0x55` SSTORE in `deployedBytecode`).
- **Identity/size/prefix validation:** rejects `code.length != 9939`, zero identity hashes, first byte `!= 0x00` (via `extcodecopy` of byte 0), and `codehash != expectedDataRuntimeHash`. Matches spec §4.1 loader rules.
- **Threshold/padding integrity:** validates all 256 hidden0 thresholds at `9232+i*2` (bound [-192,193]), 96 hidden1 at `9744+i*2` ([-256,257]), output at `9936` ([-96,97]), and rejects nonzero high-32 padding of output weight word1 (`_readUint64LE(payload,9224) >> 32 != 0` → `NonZeroOutputPadding`). Offsets agree with the exporter payload map `[0,6144,9216,9232,9744,9936,9938]` and `BinaryInference64`'s documented layout.
- **`evaluate(uint64[3]) view returns (int32 margin, uint16 score)`** matches spec §4.2 exactly (ABI test asserts types). Re-checks `codehash` at call time (defensive), range-checks the wide margin into int32 (`MarginOutOfRange`).
- **Determinism:** the eval call graph is pure math + `EXTCODEHASH`/`EXTCODECOPY`/`EXTCODESIZE` only. The test scans the stripped runtime (CBOR metadata removed, PUSH args skipped) and asserts none of BALANCE/GASPRICE/BLOCKHASH/COINBASE/TIMESTAMP/NUMBER/PREVRANDAO/CHAINID/SELFBALANCE/BASEFEE/BLOBHASH/BLOBBASEFEE/SSTORE/TSTORE/CREATE*/CALL*/STATICCALL/SELFDESTRUCT appear. Nothing chain-divergent in the path.
- **`ModelStore`** returns `0x00 || payload` (9939 bytes) with no executable logic — matches the STOP-only data-contract pattern.

## 2. ContextRegistry — PASS

- `constructor(publisher, modelHash, schemaHash, address[] adapters, bytes32[] venues)` freezes **paired** `(adapter,venue)` bindings via `_supported[adapter][venue]`, rejecting zero publisher/hash, empty/length-mismatched arrays, zero adapter/venue, and duplicate pairs. This is a paired binding, **not a cross-product** — sound.
- **No setters.** All config is constructor-frozen; only lifecycle state (`_exists`, `_usedNonce`, `revoked`, `consumed`, `_contexts`) mutates via `register`/`revoke`/`consume`.
- **Unknown `getContext` REVERTS** (`UnknownContext`) — correct fail-closed, not empty-allow.
- **`revoke` and `consume` keep separate flags** (`revoked` / `consumed` are independent bools). Consuming never clears revoke and revoking never clears consume, so a consumed context cannot be silently un-revoked. `consume` requires `msg.sender == ctx.adapter` and rejects `revoked || consumed || expired` (`ContextUnavailable`).
- **Authorization (spec §5.1):** `register`/`revoke` are publisher-only; `consume` is the bound adapter only. `register` validates local `chainId`, nonzero actor, supported pair, matching model/schema, future expiry, positive `amountIn`/`minAmountOut`, unused `keccak(publisher,actor,nonce)` namespace, and no ID re-registration. `contextId = keccak256(abi.encode("SENTINEL_CONTEXT_V1", ctx))` matches spec.

## 3. Canonical names / location / no duplicates — PASS (with advisory)

- Canonical names all present and exact: `ISentinelBNN`, `ISentinelContextRegistry`, `ISentinelPolicy`, `ISentinelEvaluationSource`, `SentinelTypes` (per `00-shared-contracts.md` M2).
- Structs (`Context`, `PolicySnapshot`, `BlockedSubject`, `EvaluationEvidence`) are defined **once** in `SentinelTypes`; interfaces import them. No duplicate struct/interface definitions anywhere in `src/` or `test/`.
- **Advisory (non-blocking):** `00-shared-contracts.md` names the canonical path as `smollm-onchain/contracts/` (+ `interfaces/`) in the `evm-risk-guard` repo. This build lives in a separate repo at `onchAIn/contracts/src/` (+ `src/interfaces/`). The authoritative intent — single source of truth, canonical names, no second BNN variant — is satisfied, but the literal path differs. Confirm the downstream Uniswap/Hedera slices import from this location, or reconcile the doc, before cross-slice integration.

## 4. Schema / export honesty gate — PASS

- `frozen_schema()` hardcodes `venueTokenMapping.status = "unavailable_blocked_for_execution"` with empty `entries`, and `schema.json` matches byte-for-byte.
- `build_sentinel_export` compares `canonical(schema) != canonical(expected)` and raises **"Frozen schema mismatch; mapping changes require explicit re-freeze"**. Any changed mapping in `schema.json` is rejected until both the reviewed code (`frozen_schema()`) and the file are updated together — the gate exists and is honest.
- `manifest.executionReady` is hardcoded **`False`** with `executionBlockers: ["Reviewed real chain-scoped venue-token mapping unavailable"]`. Never silently flips true.
- Artifact identity double-locked: `art["digest"] == EXPECTED_DIGEST` (c7c9…b001) and `sha256(file) == EXPECTED_SHA256`, plus frozen tokens/pairs/encoder-thresholds/score-constants comparison. `strict_json` rejects duplicate keys and NaN/Infinity; `canonical` uses type-sensitive dumps so `True`≠`1`.
- Python tests (`test_sentinel_export.py`) assert the pinned payload/runtime keccak, 1004 math + full boundary/pair corpus, `executionReady False`, byte-identical repeat export, and reject tampered model (digest, tokens, input_dim, cutoff, bad base64, out-of-range threshold, padding bit) and tampered schema (reversed fields, zeroed thresholds, dataScope "live", duplicate keys). Meaningful, not vacuous.

## 5. uint64-shift compiler warning is TEST-ONLY — CONFIRMED TRUE

- The two warnings ("result type of the shift operation is equal to the type of the first operand (uint64) … (larger) type of the second operand (uint256)") both originate in **`test/SentinelTraceHarness.sol`** (the `first[n>>6] |= uint64(1) << (n & 63);` and `second[...] |= uint64(1) << (n & 63);` lines), confirmed by decoding `build/standard-output.json` warning `sourceLocation.file`.
- **Production math is clean:** `BinaryInference64.forward` sets activation bits via `uint64(uint256(1) << bitIdx)` — the shift operates on `uint256` before the `uint64` cast, so no warning and no truncation risk. The warning does not touch the frozen evaluator.

## 6. Test coverage — PASS (meaningful, not vacuous)

- **Behavior/identity (`sentinel-bnn.test.mjs`):** rejects EOA/empty address and sizes 9937/9939 (`InvalidRuntimeSize`), wrong codehash, zero identity hashes, bad STOP prefix (via `RawRuntimeStore`), all 6 threshold boundary violations, and nonzero output padding. Primitive-math test checks popcount vectors, LE word/signed reads, signed `>=` activation across ±boundaries, clamp saturation, and the low-32 output-lane mask (padding in either operand yields identical dot). ABI test pins the exact 5 view functions, constructor/eval signatures, empty immutable/link references, and the forbidden-opcode scan.
- **Registry (`context-registry.test.mjs`):** exact tuple-ID match, full publisher/adapter lifecycle, NotPublisher/NotContextAdapter/NonceAlreadyUsed (incl. same nonce with different words), UnknownContext on get/revoke/consume, atomic consume rollback on whole-call revert, double-consume and revoked-then-consume → ContextUnavailable, and every invalid-field patch (chain, actor, adapter, venue, model, schema, amounts, expiry) → InvalidContext, plus expired consume.
- **Two-address determinism (`sentinel-deploy.test.mjs`):** two spines at distinct addresses yield byte-identical runtime == artifact == `runtimeHash`, identical data runtime, equal `evaluate` margin, `compileCount==1`, empty immutable references, and gas within the 10M target.
- **Differential (`sentinel-differential.test.mjs`):** per-vector raw-ABI margin/score + true hidden0/hidden1/outputDot trace against every Python corpus vector, with input-hash and ABI-endianness assertions. **Currently executing (100/1542); full PASS pending.**

---

## Required confirmations

- **Production math unaltered:** `diff` of `contracts/src/bnn/BinaryInference64.sol` and `contracts/src/bnn/ModelStore.sol` against the originals at `evm-risk-guard/solidity/contracts/` is **byte-identical** (both reported IDENTICAL).
- **No owner/upgrade/model-switch backdoor:** confirmed in both `SentinelBNN` and `ContextRegistry` — constructor-written private storage only, zero setters, no owner/proxy/upgrade, and the runtime forbidden-opcode scan backs this.

## mustFix
None.

## Advisories (non-blocking)
1. Canonical-path drift vs `00-shared-contracts.md` (`smollm-onchain/contracts/` → `onchAIn/contracts/src/`); reconcile before cross-slice imports (see §3).
2. Constructor `ZeroIdentity` is exercised only for args index 1/2; a zero `dataRuntimeHash` (index 0) would instead surface as `InvalidCodehash`. Behaviorally safe, just a coverage note.
