# Hedera nonce-fence prebroadcast review

**FAIL — no broadcast approved.** Independent Fable 5.2 review, 2026-12-06. Machine gate: `docs/hedera-nonce-fence-review.json`, `allowedOperations: []`. No production source/state changes, project keys, broadcasts or Git operations. Only review artifacts written; synthetic probes used temporary journals. Full-model inference was not rerun.

## Verified

- Requested helper/test hashes match: `d0e63969c28467783af68a08ed82d2e037a6b791fe4520876c51d0f2f297d49f` / `3067b9932de1eb0ca02723e80bf4ccc14efbe249016770e4ef3b56d7e5d1fa96`.
- Focused helper + lane + coordinator suite: **85 passed, 0 failed**. Lane test now uses a synthetic seven-record fixture for the old continuation guard; coordinator/lane/contracts retain the plan's source hashes. Fixture change is not live reconciliation.
- Current Hedera budget: **8 records**, spent **19.37373166 HBAR**, pending **6.86682246 HBAR**, cap **60 HBAR**. Record 6 matches `hedera-reconciliation.json.stop.reservation` verbatim. It remains `reserved`, nonce 0, no hash, no inferred zero fee. The eighth record is measured operator funding.
- Current whole budget SHA-256: `96b56510dc2358d2dbb33f56bdd2e2ff371472ae6ef56e2fa32f9a6816e467f3`. Prior snapshot hash is not current. All reviewed source/evidence hashes appear in JSON.
- Read-only live RPC/Mirror: chain 296; operator latest/pending/Mirror Ethereum nonce **0/0/0**; operator code `0x`; balance **6.76201180 HBAR**; fee **1,790,000,000,000 weibar/gas**; self-call `0x`; raw gas estimate **22225**. Executor paused; all six immutable roles and five pinned deployment runtime hashes match. Refresh before any future execution.
- The helper does **not** claim historical full proof: `historicalSubmission: unknown` is retained. Normal verified fence supersession keeps the full old fee hold, and generic coordinator remains blocked. A queued old winner cannot pass the exact signed self-transfer hash/intent checks in the normal fence path.

**Final verification:** FAIL artifact rejects before provider use. Concurrent source drift was detected after tests/review: `scripts/live-demo-coordinator.mjs` changed from reviewed `38b20f3fd7c47ae60d034b884d6b12b5ebaa022ff8549b2a63285a3676c1c995` to `f71395e342ba69503e7279fb78eebe685d2e3fdae4c6af53995585f002382aed`. This new dependency was **not reviewed**; original source binding and test snapshot are preserved, not relabeled as current. Other bound hashes matched final comparison. This independently prevents any PASS.

## Blocking findings

### F1 — P1: cached fence proof can authorize nonce-one association

`scripts/hedera-nonce-fence.mjs:176-184,216-227`

`executePostFenceAssociation` verifies checkpoint evidence, then current account nonce, without fetching the fence transaction/receipt/Mirror result again. Initial collection also does not fetch the receipt-height canonical block or bind transaction block identity.

**Reproduced offline:** after the fixture's successful fence, changed the provider to return `null` for that fence receipt. Association made **zero fence-receipt rereads**, signed/sent transaction two, and completed. Same numeric chain ID and nonce 1 do not identify which nonce-zero transaction is present after reset/provider-history drift. This is exactly where a stale fence proof can stand in for an unseen old winner.

**Required:** re-fetch the exact stored signed fence transaction, receipt, canonical block at its height, detailed Mirror result and parent; match hashes, sender/self recipient, chain 296, nonce 0, zero value, empty data, status, block identity and current account mapping/nonces. Missing/changed evidence must stop before association reservation/signing. Add reset/stale-proof/old-winner-substitution tests.

### F2 — P2: old-winner receipt is collected, not validated

`scripts/hedera-nonce-fence.mjs:186-196`

**Reproduced offline:** supplied an old winner receipt with foreign hash/from/to, status 0, unrelated block and fee. Helper still returned `competing_old_tx_wins` and `routeAssociated: true`. It sent nothing and did not mark fenced—good—but this is not validated canonical winner inspection.

**Required:** bind winner receipt identity/status/block and detailed Mirror result/parent/fees/economic debit. Contradiction must stay **unknown + STOP**, not a canonical/reconciled claim. No new association in either branch.

### F3 — P2: expiry during signing does not stop submission

`scripts/hedera-nonce-fence.mjs:159-174`

**Reproduced offline:** signer advanced clock 25 hours before returning signed bytes. Helper still broadcast once and finalized. Review/source/evidence gate is before asynchronous signing only; final checks cover nonce/runtime, not review expiry or current ready balance.

**Required:** immediately before raw submission, revalidate unexpired reviewed context, source/evidence and fresh bounded balance. Expiry/drift retains signed liability and stops without send/retry. Test expiry during signing.

## Shared-journal constraint

Lines **89, 113, 129** bind the whole multi-chain budget. Sepolia ENS changes fail closed or strand this one-shot checkpoint even when Hedera is unchanged. This is not permission to replace the whole-file hash with a Hedera-slice hash: current source does not support that.

Safe future options: independently review a deterministic version + chain-296 slice binding, exact protected Hedera prefix and own transitions, while locked writes reload and preserve all other chains; or arrange a genuinely quiet journal interval and independently refresh its full snapshot. A diagnostic Hedera-slice hash is in JSON, explicitly **not** a supported gate replacement. Review did not touch the active ENS lane.

## Constraints for a future PASS

- Exact chain-296 type-0 operator **self** transaction: nonce 0, value 0, data `0x`; gas <= **36670**, gas price <= **3.7e12**, maximum fee **0.135679 HBAR**. No replacement/cancellation assumption.
- Canonical accepted fence proves forward nonce exclusion only. Old record remains held; only `fenced_superseded` + unknown history after verified fence. Never `reconciled_not_submitted`, history erasure or inferred fee release. Verified failure charges count once; ambiguous charges remain reserved.
- Old winner, missing receipt, Mirror lag, nonce drift, signing ambiguity or unknown send outcome: inspect and **STOP**. No retry, nonce adoption or checkpoint deletion.
- No automatic top-up. **0.73232710 HBAR** is a ceiling, not approval. This artifact approves no funding, unpause, token approval, policy/context mutation or trade.
- Association only exact existing executor/route at explicit nonce 1 after fresh fence revalidation, fresh successful simulation, sufficient association + unpause/approval readiness balance, full old hold and 60-HBAR cap, pinned roles/runtime and paused executor. Stop paused after association. Trade contexts are a separate future stage and must be freshly unexpired; this association has no context parameter.
- Independent implementation-review PASS, local verify PASS and fresh Fable execution gate required after fixes. User autonomy is not the blocker; these concrete proof gaps are.

## Entry API after a new PASS

Module: `/Users/I740422/projects/onchAIn/scripts/hedera-nonce-fence.mjs`

- Read-only: `prepareNonceFence({provider,fetchMirror,stateDir,reviewPath})`
- Actual fence: `executeNonceFence({provider,signer,fetchMirror,stateDir,reviewPath})`
- Separate association: `executePostFenceAssociation({provider,signer,fetchMirror,stateDir,reviewPath})`

State directory: `/Users/I740422/projects/onchAIn/.state/live-demo`. Inject the exact operator signer with `signer.provider === provider`; helper signs once and submits raw once. CLI supports **prepare only**. Never keys/raw signed bytes in CLI arguments, logs or checkpoints. **This FAIL artifact intentionally blocks execution, including prepare's PASS-only gate.** Do not alter its verdict to enable execution.
