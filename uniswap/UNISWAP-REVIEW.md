# Uniswap Slice — Fable Review Gate

**Verdict: PASS**

Scope reviewed: local build only (no testnet deploy). README/FEEDBACK deliberately deferred and NOT faulted. Static review plus reading of logs/artifacts; full suite not re-run. 49 local tests reported and confirmed in `results/verification.log` (RiskGuardHook 27 + ContextPolicy 4 + SentinelSpine 18 = 49, 0 failed).

---

## 1. solc approach sound and honest — PASS

- Vendored `lib/v4-core/src/PoolManager.sol` carries exact upstream pragma `0.8.26`; `grep` for `0.8.30` across `lib/v4-core/src` returns nothing. **No vendor-source pragma patch.**
- `tools/verify-local.sh` compiles the upstream PoolManager separately at `--use 0.8.26` (via `tools/CoreBuild.sol`, a one-line import of `@uniswap/v4-core/src/PoolManager.sol`) into `core-out/`; product + tests + the real `SentinelBNN` build at `0.8.30` (`foundry.toml` `solc_version = "0.8.30"`).
- Tests load the real PoolManager through `deployCode("core-out/PoolManager.sol/PoolManager.json", abi.encode(address(this)))` in `RiskGuardHook.t.sol` setUp. No `MockPoolManager`, no mocked/hardcoded fixture scores in the integration path.
- `results/source-copy-hashes.json` matches the on-disk slice files (spot-checked SentinelBNN/ContextRegistry/BinaryInference64 SHA-256); and the in-slice shared copies are **byte-identical** to the committed spine at `models/risk-guard-bnn/contracts/src/` (diff empty for SentinelBNN, SentinelTypes, ContextRegistry, BinaryInference64, ModelStore, and all four ISentinel* interfaces). Spine semantics preserved.
- Mock-BNN shortcut explicitly rejected: real-BNN tests exist; only an explicit boundary unit test uses `vm.mockCall`.

## 2. Hook security (RiskGuardHook) — PASS

- `getHookPermissions()` sets `beforeSwap = true` only; `testMinedFlagsAndNormalRuntimeSizes` asserts full `Hooks.Permissions` equals beforeSwap-only and `uint160(hook)&0x3fff == 0x80`.
- `_beforeSwap` gates `sender != authorizedRouter` first (the authenticated single `GuardedSwapRouter`). No `tx.origin`. hookData must be exactly 32 bytes (`data.length != 32` reverts) and is only the contextId — the hook independently reads the registry Context, and cross-checks `IGuardedSwapState(sender).activeActor()/activeContext()`. No attacker-supplied free words.
- Full binding checks: actor, adapter==sender, chainId, venueId==poolId, `key.toId()==poolId`, direction, `amountSpecified == -amountIn` (negative exact input), amount bounds (≤ int128 max), minOut>0, expiry, `revoked`, must be `consumed`, model/schema vs BNN.
- Risk/defer deny via `revert RiskDenied(...)`; wrapped by v4 as `WrappedError(... HookCallFailed ...)`; `assertDenied` decodes the nested selector. Revert rolls back everything — tests assert `stateHash` unchanged and `allowedEvidenceId(id)==0` after denial (no durable denial log). Evidence is written only on allow and only survives a fully successful tx (rollback tests confirm).

## 3. GuardedSwapRouter — PASS

- Reentrancy: `swapExactInput` reverts `ReentrantSwap` if `activeActor != 0`; `_callbackEntered` guards the callback; `testReentrantTokenCannotNestSwap` proves a hostile token re-entry fails and rolls back.
- `unlockCallback` requires `msg.sender == manager`, `activeActor != 0`, `!_callbackEntered`, and `id/limit == activeContext/_activeLimit`.
- Context bind → `registry.consume(id)` before `manager.unlock` → active state cleared after; any failure in unlock reverts the whole tx so consume/active roll back (`testConsumedContextCannotReplay`, paused/tightened/blocklist tests assert `consumed==false` after revert).
- Partial fill rejected: input debt must exactly equal `amountIn` else `PartialFill`; `testPartialFillRollsBackAllState` and `testLiquidityExhaustionIsPartialFill` confirm.
- Signed BalanceDelta settlement correct: input is negative (debt), output positive; `sync → safeTransferFrom(actor, manager, amountIn) → settle()==amountIn` (false settle → `InvalidDelta`, `testUnsettledDebtFailsClosed`), then `take(output, actor, amountOut)` to the actor only. Net deltas zero. minOut enforced (`InvalidDelta`).
- Cannot bind twice / operate before bind: `bindHook` checks owner, `hook==address(0)`, flags `&0x3fff==0x80`, and full config equivalence; `testSignedInputLimitAndUnboundRouter` + `testBindingLockedAndUnknownContext` confirm.

## 4. Context / policy — PASS

- Unknown context reverts (`UnknownContext`); consumed/revoked independent mappings.
- `LocalDemoPolicy` version-0/paused denies, `validUntil` expiry denies, cutoff bounded `≤488` (489 rejected in both `ContextPolicy` and hook `cutoff > 488`), version monotonic increase only, complete replacement clears old blocklist, ≤64 entries, actor(1)/venue(2) subject domains, chain-scoped `isBlocked`.
- `ContextPolicyTest` + `testPausedExpiredAndTightenedPolicy` + `testActorAndVenueBlocklist` + `testRegistryAdmissionAndNonceBoundaries` cover these. Policy change does not alter `BNN.evaluate` (asserted margin -52/score 304 after tightening).

## 5. Real-BNN gating proven — PASS

- `testSafe304SwapsAndConsumes` (score 304, margin -52) succeeds with positive output and consumed=true; `testRisk888...` (888) and `testDefer520...` (520) revert with nested `RiskDenied`, all against the real on-chain `SentinelBNN` built from `fixtures/payload.bin` — no mock in these tests.
- `fixtures/contexts.json` stores words + metadata; the gating score is computed live by `bnn.evaluate`, not read from JSON.
- `SentinelSpine.t.sol` re-checks the full 1542-vector differential (margin/score/hidden0/hidden1/outputDot vs Python) in-slice, plus frozen runtime hash / twin-code / malformed-runtime rejection.

## 6. U1–U6 framing — PASS (honest)

- Comments and `results/local-verification.json` label scope `local_core_synthetic_only`, hook address provenance "Foundry test CREATE2; not network deployment", and list deferred items (deploy, README/FEEDBACK/license, live schema) under `pending`/`notPerformed`. `contexts.json` marks mapping `provisional_local_only_not_live_schema`. Framed as opt-in LP/toxic-flow protection prototype, not censorship. Synthetic-only scope acknowledged throughout.

---

## mustFix
None.

## Non-blocking observations
- `_callbackEntered` is largely redundant given the `activeActor` reentrancy guard; harmless defense-in-depth.
- Allowed-swap evidence is durable storage (intended per spec §7.3; only denial must leave no log, which holds).
- README/FEEDBACK/live deployment correctly deferred — out of scope for this gate.

## Confirmations requested
- No v4 source mutation: CONFIRMED (upstream PoolManager untouched, pragma 0.8.26, compiled separately, loaded via deployCode).
- No mocked/hardcoded scores in integration: CONFIRMED (real SentinelBNN; mocks only in explicit boundary unit test).
- Real-BNN gating: CONFIRMED (304 allow / 888 risk / 520 defer against real BNN; 1542-vector equivalence in-slice).
