# Hedera Slice — Independent Fable Review Gate

- **Date:** 2026-12-05
- **Reviewer:** Fable (independent gate, separate from the implementer's own spec/impl reviews)
- **Scope:** LOCAL Task-3 slice (mock SaucerSwap/HTS, in-process Ganache). Live route/HTS/HCS/deploy are deliberately deferred and NOT faulted here.
- **Method:** Static read + byte-equality/hash verification + log inspection. Full suite NOT re-run; `local-verify.log` is the authoritative 70/70 run.

## VERDICT: PASS

The disqualifier-fix logic is genuine and sound, there are no escape hatches, the shared spine is imported byte-for-byte equal (not copied), and real-BNN gating uses genuine committed fixtures. No mustFix items.

---

## Point-by-point

### 1. Disqualifier-fix logic genuine & sound — PASS
- `executeProtectiveSwap(observationId, tradeContextId)` recomputes the BNN twice on the admitted words: observation `evaluate(obs.words)` must yield `obsScore > 488` (`if (obsScore <= 488) revert SafeObservation()`, line 263), and the protective trade `evaluate(trade.words)` must be allowed under fresh policy (`if (tradeScore > pCutoff) revert UnsafeTrade()`, line 267).
- **Trigger ruling is sound.** The implementer's ruling (local-scope.json, local-review.json) is that the trigger is the observation's *own* BNN risk/defer score (>488), and a safe 304 observation NEVER triggers even under policy denial. Spec §6.2 offered an OR alternative ("BNN risk/defer **or** a policy-denial trigger"); the user explicitly overrode that to drop the policy-alone path. This is strictly *narrower* than spec (it only removes a way to trigger, never adds one), so it cannot cause a protective action on a safe observation. The ordering enforces it: `SafeObservation` reverts before any `isBlocked` check is reached. Tests `safe304 observation never triggers` and `safe304 ... policy denial alone cannot trigger` both confirm `SafeObservation` with an OBS-venue block set. Consistent with spec intent ("do not execute the risky observed trade"). Sound.
- Contexts are distinct: `observationId == tradeContextId` reverts `InvalidContext` (line 224); distinct words enforced by `keccak256(obs.words) == keccak256(trade.words)` guard (line 244). Both admission-validated (`_validateContext`), both checked `!revoked && !consumed` (lines 231-236). Observation is never consumed (test asserts `registry.consumed(observation.id) == false` post-execution); only the trade context is consumed.

### 2. No escape hatches — PASS
- Route table and all role/router addresses are `immutable` or constructor-frozen into `_routes`; recipient is hard-coded `address(this)` in the `exactInput` call (line 322). No route/limit setters, no withdraw, no arbitrary-call, no upgrade/multicall.
- Exactly 4 mutable external entrypoints: `executeProtectiveSwap` (onlyAgent), `approveAction` (onlyOperator), `setPaused` (onlyOperator), `associateRouteTokens` (onlyOperator). Test `executor.test.mjs` asserts the ABI contains no `withdraw|multicall|setRoute|setLimit|transfer|upgrade` function.
- `configuration.test.mjs` proves the constructor rejects zero/code-less bindings, `agent == operator`, empty/duplicate/invalid routes, and out-of-range caps/threshold.

### 3. Guardrails — PASS
- Digest binds `SENTINEL_ACTION_V1, chainid, address(this), observationId, tradeContextId, venueId, amountIn, minAmountOut, expiresAt, policyVersion` (lines 281-292). `approval-budget.test.mjs` re-derives the digest off-chain and mutates each of the 10 fields to prove binding.
- Single-use operator approval above threshold: `trade.amountIn > approvalThreshold` requires an unexpired `approvals[digest]`; on spend, `_digestSpent[digest]=true` and `approvals[digest]=0`. `approveAction` rejects an already-spent digest (`ApprovalAlreadyUsed`), so a spent digest is non-reapprovable. Tested.
- Per-action cap (`amountIn > actionCap`) and per-epoch cap (`currentSpent + amountIn > epochCap`) enforced; exact/+1 and epoch rollover (reset spent, frozen limits retained) all tested.
- Atomic rollback: budget reserve + approval consume + context consume all precede the external swap; any downstream revert rolls the whole tx back. Tests assert `snapshot` unchanged and `router.swaps()==0` / no emitted event after every failure mode. Policy-version change after approval invalidates the prior digest (`ApprovalRequired`). PASS.

### 4. Swap integrity — PASS
- Bounded zero-reset allowance: `_safeApprove(0)` → `_safeApprove(amountIn)` → swap → `_safeApprove(0)` (lines 313-329). `_safeApprove` handles optional/empty ERC20 return.
- Exact-input debit: `inputBefore - inputAfter != amountIn` reverts `InputDeltaMismatch`. Output: `amountOut==0`, `outputAfter<outputBefore`, `outputAfter-outputBefore != amountOut`, and `< minAmountOut` each revert `OutputDeltaMismatch` (return-consistency + minimum).
- Mock-router failure matrix verifies fail-closed: partial fill (mode 2 → InputDeltaMismatch), no output (mode 3), deceptive +1 return (mode 4), under-delivery (mode 5), router revert (mode 1), and fee-on-transfer output (OutputDeltaMismatch) all roll back fully. Reentrancy via router callback (mode 6) is rejected by the `nonReentrant` guard — `reentrancy.test.mjs` confirms the reentrant inner call reverts `Reentrancy()` while exactly one swap completes. PASS.

### 5. HTS association — PASS
- `associateRouteTokens` is `onlyOperator`, requires `paused`, requires `!_hasExecuted` (pre-execution-only → `AssociationLocked` after first execution), operates only on frozen-route tokens, rejects duplicate (`AssociationAlreadyDone`) and unknown routes.
- Library calls `0x167 associateToken(address(this), token)` and requires `int64` code `22`; returns false on revert/malformed/non-22. Second-token failure rolls back the whole association (EVM revert) — `association.test.mjs` covers non-22, revert, malformed, second-token-failure (failAt=4), and missing-HTS-code, all → `HTSAssociationFailed` with no partial association persisted. PASS.

### 6. Real-BNN gating + shared-spine byte-equality — PASS
- `SentinelBNN` is the genuine frozen evaluator (constructor validates runtime size 9939, STOP prefix, codehash, threshold ranges; `evaluate` runs `BinaryInference64.forward` over the STOP data contract). Fixtures 304/520/888 come from the committed corpus (`local-fixtures.json`: margins -52/2/94, artifact SHA `c7c92cb7...feb001`), recomputed on-chain — not hardcoded. `executor.test.mjs` asserts recomputed score/margin equal the fixtures.
- Shared-spine imported, not copied: `foundry.toml`/`compile.mjs` remap `sentinel/` → `../models/risk-guard-bnn/contracts/src/`; no spine `.sol` exists under `hedera/contracts`. `compile.mjs` enforces byte-for-byte equality against the committed spine `build/*.json` for `SentinelBNN`, `ContextRegistry`, `ModelStore` and throws on drift. I independently confirmed `deployedBytecode` + `bytecode` SHA match for all three. PASS.

### 7. Honest deferral — PASS
- `local-fixtures.json`: `executionReadyForLive: false`, `liveBlockers: ["Reviewed real chain-scoped venue-token mapping unavailable"]`, `dataScope: synthetic_only`, `localOnly: true`. `local-review.json` enumerates live gates (R-ROUTE, real HTS, venue gas, accounts/keys/budgets/deploy, HCS, identity, x402). Mocks are clearly labeled and local-only. PASS.

---

## Verification notes
- Reviewed on-disk files match `results/source-hashes.json` (HederaRiskExecutor.sol, ExecutorTokenAssociation.sol, helpers.mjs, guardrails.test.mjs all YES) — i.e., what I read is the verified set.
- Run-log progression is healthy TDD: tdd-red (1 fail) → first-full (3 fail) → local-tests (1 fail: a test-fixture bug where `alternateRisk` could equal `vectors[888]`, tripping the distinct-words guard → InvalidContext instead of UnsafeTrade) → **local-verify.log = 70 pass / 0 fail**. The fixture bug was fixed in `helpers.mjs` (line 11 now filters `alternateRisk` to genuinely distinct words); the committed/hashed source corresponds to the passing run. Not a lingering defect.

## mustFix
None.

## Non-blocking observations (already acknowledged by implementer)
- `_balanceOf` uses a bare `require(success && result.length >= 32)` rather than a named error — still fail-closed and atomic (implementer deferredMinor).
- No dedicated identical-words or consumed-observation negative unit test, though both paths are defensively implemented and exercised indirectly (implementer deferredMinor). Optional hardening, not required for this gate.
