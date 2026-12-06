# Real LayerZero Enforcement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This file is a future plan, not permission to implement before Fable PASS.

**Goal:** Deliver Hedera policy into a new optional Sepolia hook/pool and return actual gate evidence over LayerZero to the single HCS relay owner, preserving the existing live demo.

**Architecture:** Deploy source/mirror OApps first; mirror implements the existing policy interface and has no local policy setter. Reuse unchanged deployed BNNs/tokens and reviewed gate artifacts; reserve the existing router→CREATE2 hook→registry nonce sequence, then bind the mirror's evidence source once. All swaps run locally; delivery and audit are asynchronous.

**Tech Stack:** Candidate pinned LayerZero V2 OApp0.4.1 / protocol, messagelib, v1 peers3.0.168 / OZ5.0.2 / solc0.8.30 / ethers6.13.5 / Ganache7.9.2 / Hiero SDK2.90.1; existing v4 Foundry dependency locks/Cancun artifacts; OApps Shanghai; Playwright headless.

**Spec:** `/Users/I740422/projects/onchAIn/layerzero/SPEC.md` is the material architecture authority. Status AUTHORED / FABLE PENDING. Forward policy delivery (Hedera -> Sepolia) is CONFIRMED (send tx 0x77fc412b, receive tx 0x2840587f, mirror policyState version=1). The optional-gate enforcement integration described below is a future plan. Docs-only verification now; runtime tests N/A. No commit/broadcast/code work during this amendment.

## Global Constraints

- Preserve existing hook/router/policy/registry/pool/LP NFT/receipts/main frontend gate and current shared financial source/journals; no peer edits.
- Same existing real token pair and deployed canonical BNN on both chains; no model/token redeployment, retraining, schema change, bridge or atomic cross-chain swap.
- Mirror policy changes only through base-authenticated Hedera delivery; source publisher and chain-scoped owner/delegate/reporter remain trusted testnet identities.
- Both OApps use owner-only exactly-once `finalizeSetup(approvedLocalConfigHash)` and dynamic `setupReady()`/`localConfigHash()` per SPEC§3. Mirror version0 and all project quote/send/recompute reject before valid binding/local transport finalization or on config drift; no replacement/reset. Remote worker readiness remains external verification.
- Bootstrap is setup/config/bind → provisional representative reverse endpoint quote → actual baseline quotePolicy/read-only native payment simulation → bounded baseline send/receipt reconciliation → realY trade → actual quoteEvidence(Y)/reverse send. No fabricated evidence or actual reverse quote demanded beforeY exists.
- Complete monotonically versioned policy≤64 unique subjects, cutoff0…488, exact model/schema, future TTL; envelope≤16,384 and actual effective message cap; 64-entry policy6,528B/evidence512B golden checks.
- Shared total 0.04ETH/60HBAR; Hedera already spent19.37373166 + held pending6.86682246; unallocated ceiling33.75944588HBAR before other reservations. Sepolia previous spent/pending unknown until authoritative journal read; no sufficient-budget claim.
- Hedera ABI/native fee and Solidity msg.value tinybars; RPC tx.value=nativeFee×10^10 exactly once. Sepolia raw native fee wei. Exact quote/options/config/actual fee checks; failed quote/estimate stops.
- Source/mirror code first; new registry predicted at Sepolia nonceN+2; routerN/factory hookN+1/registryN+2, exclusive chain-scoped nonce lane. No automatic retries or nonce substitution.
- Reverted hook cannot persist denial evidence. Reverse denied evidence is successful current recomputation plus worker-attested failedTxHash; real allowed evidence comes from successful hook storage.
- Exactly one existing HCS relay owner; actual SDK receipt/Mirror content, ≤1024B records, logical dedup/actual distinct expense reconciliation.
- Fable spec PASS precedes implementation; independent Sonnet review + fresh local/fork PASS precede technical broadcast gate; headless live UI verification precedes done. Material changes re-enter Fable.

## Review Focus

1. Hidden constructor/binding cycle or intervening nonce: never enable a wrong new registry/router/hook or attach old pool; Task2 pins this.
2. Passing simulation mistaken for durable trade, or consumed/expired X mistaken for policy denial: X remains same/unconsumed, Y separate; Tasks2/4 pin this.
3. Native fee precision and old journal reservations: no scaling ABI, cap reset, overwrite allowance or double-charge prepaid worker fee; Tasks3/4 pin this.
4. Stale packets, forged source evidence and current recomputation promoted to historical proof: authenticated delivery/IDs/version/provenance; Tasks1/2/5 pin this.
5. Partial delivery, relay crash, reorg or RPC outage displayed as success: durable state, logical dedup, explicit pending/error; Tasks5/6 pin this.

---

## File map (future work only)

All paths below relative to `/Users/I740422/projects/onchAIn`.

| Create / reuse | Responsibility |
|---|---|
| Create `layerzero/package.json`, `package-lock.json`, `scripts/compile.mjs` | Isolated locked OApp/SDK workspace; explicit canonical source import map; no changes existing node_modules/packages |
| Create `layerzero/contracts/PolicyState.sol`, `HederaPolicySourceOApp.sol`, `SepoliaPolicyMirrorOApp.sol` | Full snapshots; forward source/reverse receiver; delivery-only mirror/reverse dispatcher and evidence-only one-time binding |
| Create `layerzero/contracts/test/EndpointStub.sol`, `layerzero/test/{policy,oapp,evidence,units,preflight,optional-gate,hcs-relay}.test.mjs` | Actual OApp base authentication test double, ABI and independent integration/operational tests |
| Create `layerzero/scripts/{preflight,deploy-oapps,deploy-optional-gate,wire,policy-demo,evidence-demo,verify-live}.mjs`, `layerzero/scripts/lib/{manifest,hbar-units,budget-adapter}.mjs` | Dry-run-first deployment/config/evidence operations, strict reuse/nonce/budget adapter. Existing financial source imported unchanged; no private signing material in results |
| Create `layerzero/relay/hcs-records.mjs`, `relay/hcs-relay-adapter.mjs` | Canonical bounded records and queue items delivered to single existing relay owner, not independent concurrent watcher |
| Generated `layerzero/build/`, `layerzero/results/{local-proof,preflight,deployment-manifest,policy-demo,evidence-demo,hcs-proof,live-verification}.json` | Exact compiler artifacts/block/config/receipt/GUID/expense/provenance evidence; incomplete until live gates actually pass |
| Reuse unchanged `models/risk-guard-bnn/contracts/src/` canonical tuples/interfaces and shared registry build artifact; `uniswap/out/` reviewed router/hook artifacts; `uniswap/dependencies.lock.json` | Existing contract ABI/runtime/security invariants; import canonical definitions, no copies |
| Reuse unchanged mechanics, **not whole executor**, from `uniswap/deploy/live-demo.mjs` | Bounded CREATE2 mining, nonceN+2 registry reservation, liquidity/mint encoding/receipt-derived NFT, runtime immutable normalization; whole executor redeploys tokens/BNN and must not be called |
| Reuse reviewed `scripts/live-demo-coordinator.mjs` consumer APIs and existing single HCS relay owner integration | Same scoped keys, nonce locks and shared financial reservation authority; no source/journal reset or parallel spend ledger |
| Future modify `web/lib/config.js`; create `web/app/demos/crosschain/page.jsx`, `web/tests/crosschain.spec.*` matching existing test convention | Add separate optional config/route only after evidence exists; original gate entries/route/status unchanged |

No future path is permission to create code now. Existing HCS sink ownership/API must be read before Task5. If no compatible reviewed single-owner queue/sink or shared financial consumer API exists, stop with a separately reviewed integration amendment rather than editing peer/financial code.

### Task 0: Material spec gate — current handoff

- [ ] Parent routes exact SPEC/IMPLEMENTATION to separate **Fable** reviewer; scope includes new evidence-only bind, unchanged artifact reuse, nonce cycles, fee units, cost arithmetic and live causality.
- [ ] Resolve findings in these two docs only; material interface changes require fresh Fable PASS.
- [ ] Record PASS identity/time and file hashes externally in task/review evidence. Pending/rejected is not PASS. No implementation until PASS.

### Task 1: Authenticated policy OApps

**Files:** workspace/compiler, three production contracts, EndpointStub, policy/oapp/units tests.
**Consumes:** exact canonical tuples/interfaces, deployed BNN model/schema identities and fixed chain/EID endpoints in SPEC§2/5.
**Produces:** constructor/source commit+quote+send/mirror policy-reader and observability ABI exactly SPEC§3. Source fixed40161, mirror fixed40285. Unbound evidence functions revert.

- [ ] Write red tests: `full_snapshot_clears_blocklist`, `out_of_order_no_resurrection`, `wrong_peer_or_endpoint_rejected`, `owner_cannot_apply_mirror_policy`, `invalid_subject_hash_ttl_cutoff_and_65th_rejected`, `quote_send_identical_envelope_options`, `native_fee_plus_minus_one_rejected`, `policy6528_evidence512`, `tinybar7_rpc70000000000_solidity7`, `premature_policy_arrival_rejected_version0`, `missing_reverse_config_prevents_finalize`, `unfinalized_quote_send_recompute_rejected`, `owner_only_finalize_exact_actual_config_hash`, `finalize_no_reset_or_replacement`, `config_drift_failclosed_exact_restore_only`. Test config getter failures return setupReadyfalse and policy version0; remote operator readiness must not be represented as on-chain proof.
- [ ] Run `node --test /Users/I740422/projects/onchAIn/layerzero/test/policy.test.mjs /Users/I740422/projects/onchAIn/layerzero/test/oapp.test.mjs /Users/I740422/projects/onchAIn/layerzero/test/units.test.mjs`; require genuine component/assertion red, not missing test invocation.
- [ ] Resolve/lock exact package peer ranges and verify packaged base source against cited official APIs; build with `npm --prefix /Users/I740422/projects/onchAIn/layerzero ci` then `npm --prefix /Users/I740422/projects/onchAIn/layerzero run compile`. No install during Task0. Pin compiler/source/settings metadata, check runtime/initcode/envelope sizes; incompatibility stops.
- [ ] Implement `PolicyState` internal-only validation/replacement. Source owner commits snapshots; mirror only `_lzReceive` applies type1. Implement SPEC§3 exact setup digest/getters/owner-only one-time finalization and dynamic readiness; mirror version0 unless ready, incoming packets/project quote/send/recompute reject incomplete/drifted setup, source commit allowed for bootstrap. OApp `OApp(endpoint,owner) Ownable(owner)`, measured enforced Type3 options; empty caller options only, native-only exact quote at send; owner-scoped refund. Stale authenticated no-op with Origin/GUID capture; no ordered-execution option.
- [ ] Run tests green and measure worst-case64 old+64 new receiver execution on actual compiled contract. Fresh independent Sonnet review PASS; record local verification count and gas. EndpointStub remains local-only, never delivery proof.

### Task 2: Actual optional hook integration + honest reverse source

**Files:** mirror evidence code, optional gate/evidence tests, deployment script/manifest loader.
**Consumes:** Task1 mirror code and exact existing hook/router/registry constructors; SPEC§4 nonce sequence.
**Produces:** mirror `bindEvidenceSource`, `recordRejectedEvaluation`, `quoteEvidence`, `sendEvidence`; H source reverse getter/event/dedup. Existing `swapExactInput(bytes32,uint160)`, `allowedEvidenceId(bytes32)`, `getEvidence(bytes32)` unchanged.

- [ ] Write red fork/local tests: `mirror_code_before_hook_constructor`, `registry_at_nonce_N_plus_2`, `nonce_drift_prevents_enable`, `wrong_policy_bnn_registry_router_pool_binding_rejected`, `second_evidence_bind_rejected`, `incomplete_binding_prevents_finalize`, `router_bound_policy_received_but_setup_incomplete_still_denies`, `old_pair_and_bnn_reused_no_model_token_create`, `full_router_X_simulation_not_consumed`, `Y_success_X_policy_only_revert_rollback`, `forged_allowed_evidence_rejected`, `revert_no_logs_or_hook_record`, `recompute_failed_hash_worker_attested`, `recompute_expired_policy_unexpired_context_rejected`, `recompute_zero_version_bad_cutoff_hash_or_block_rejected`, `recompute_zero_failedTxHash_rejected`, `stored_historical_evidence_send_after_expiry_not_new_recompute`, `guid_evidence_dedup_conflict_rejected`.
- [ ] Add complete `bootstrap_no_reverse_evidence_deadlock` test: fresh OApps/configs/new gate binding/finalization; representative reverse endpoint quote provisional without stored/sent dummy evidence; actual baseline quotePolicy and exact-value payable simulation; endpoint-delivered baselineN; source receipt unit reconciliation; actualY full router trade/durable hook record; actual quoteEvidence(Y); reverse send/delivery. Assert quoteEvidence beforeY fails UnknownEvidence (not a bootstrap prerequisite), premature policy/incomplete setup never enables gate, and no fake evidence send exists. Local EndpointStub packet delivery is explicitly test-only, not actual worker acceptance.
- [ ] Run `node --test /Users/I740422/projects/onchAIn/layerzero/test/optional-gate.test.mjs /Users/I740422/projects/onchAIn/layerzero/test/evidence.test.mjs`; actual existing BNN + pinned PoolManager/artifacts, no fake scoring/evidence source for gate integration. Public fork credentials absent is explicit blocked fork gate, not local-only PASS substituted.
- [ ] Implement spec one-time evidence bind validations/readback and readiness dependency; canonical existing evidenceId formula, allowed source reads/authenticity/recomputation. New rejected record requires setupReady, live unconsumed/unrevoked context, nonzero failedTxHash, nonzero current version==expected, policy validUntil>timestamp, cutoff≤488, matching context/BNN model/schema, neither actor nor venue blocked, recomputed score>cutoff. Stored historical evidence quote/send requires ready setup/authentic record but not current policy/context TTL/version; do not confuse audit transport with new recomputation. Receiver retains historical versions, authenticated type2 only, source-scoped GUID/ID dedup/conflict checks.
- [ ] Implement `deploy-optional-gate.mjs` dry-run manifest construction using **existing** artifacts and pair. Do not call original `prepare/execute/loadArtifacts` wholesale (requires/refreezes all and redeploys tokens/model). Extract minimal read-only helpers or reuse pure bounded helpers only, without editing original module. Pin source metadata and constructor args, immutable-normalized runtime, canonical registry runtime; predict registryN+2/mined hook/poolId before any send.
- [ ] Exercise complete N/N+1/N+2 fork sequence, one-time binds, bounded new LP init/mint, exact-input full settlement safeY; snapshot old pool/LP and ensure untouched. Fork mutable mirrors must never claim live GUID/delivery. Tests green, independent Sonnet review and fresh full local/fork PASS; otherwise no broadcast.

### Task 3: Operational source/quote/config/budget gate

**Files:** preflight/wire/deploy-oapps + manifest/units/budget-adapter helpers, preflight tests.
**Consumes:** Tasks1/2 exact compile artifacts, unchanged financial coordinator authority, current authoritative private journals and per-chain keys. Never read private keys into output.
**Produces:** `preflight.json` and immutable manifest plan binding chain IDs, blocks, artifact/source hashes, owner/delegate/reporter/payer/refund, constructor/nonce/pool/inventory/fees/config; receipt-updated execution manifests remain incomplete until Task4/5.

- [ ] Write red tests: `test_only_live_demo_rejected`, `wrong_chain_or_hash_or_peer_stops`, `dvn_operator_not_literal_address_pairing`, `dead_or_inherited_ambiguous_config_stops`, `unquoted_options_or_under_gas_stops`, `spent_pending_other_reservations_not_reset`, `hbar_conversion_once`, `pending_not_released`, `allowance_nonzero_not_overwritten`, `receipt_refund_worker_fees_not_double_counted`, `reorg_or_failed_receipt_stops_resume`.
- [ ] Run `node --test /Users/I740422/projects/onchAIn/layerzero/test/preflight.test.mjs`; require red then minimal green implementation. Existing coordinator fee/nonce APIs used unchanged; incompatible API is technical block with material amendment, not workaround ledger.
- [ ] Read-only preflight: pinned chain/eid/library support/code; effective OApp configs and raw/default provenance; identify matching DVN operators from official records; local send Executor/maxMessageSize; confirmations/ULN coherence, destination gas measurements. Compare captured canonical runtimes/getters/token decimals/current balances/new inventory caps, old pool/LP/status. Live endpoint support is not delivery.
- [ ] Before OApps exist, endpoint planned-payload quotes with prospective sender/config are provisional only. After deployment/config/binding/finalization verify both actual pathway configs/operator mapping and obtain representative reverse endpoint quote for512B/measured options labeled provisional, without fake evidence storage/send. Obtain authoritative actual `quotePolicy(N)` and read-only exact native-value baseline send simulation before first packet; actual `quoteEvidence(Yid)` is deferred until realY evidence exists after baseline delivery. Baseline receipt payment/refund/unit reconciliation is required **after bounded baseline send**, before any further funded packet. Re-reserve actual reverse fee before sendingY; failed quote or cap shortfall stops. Deployment/config requires current measured estimates/reserved ceilings/source gate; no readiness estimated-price guarantees.
- [ ] Configure explicit libraries/ULN/Executor/enforced options then `setPeer` both directions; Endpoint manager calls, not fictitious OApp methods. Read back complete effective configs/operator mappings/code and both peers after status1 receipts. After new gate's one-time binding, submit owner-only `finalizeSetup(actualApprovedLocalConfigHash)` on each OApp and verify saved/current digest and setupReadytrue. Local finalization is neither remote-operator proof nor delivery proof; incomplete setup cannot quote/send/recompute/apply policy. Every config/finalization receipt captured; drift invalidates readiness and only exact restoration regains it.
- [ ] Independent Sonnet review + fresh tests PASS. Record technical G3 source/fees/gas/inventory/nonce/budget PASS before staged sends, and recheck current budget/fees before each transaction. No new human request needed inside existing approved scope; insufficient funds or ambiguity stops.

### Task 4: Staged deployment and policy-only real denial

**Files:** deploy-oapps/deploy-optional-gate/policy-demo/verify-live scripts; generated manifests/proofs.
**Consumes:** G0/G1/G2/G3 PASS, real scoped signer/provider/coordinator, complete SPEC§6 experiment.
**Produces:** actual source/destination/GUID/body proofs for baselineN + updateN+1, successfulY trade and deniedX receipt with exact causal revert provenance.

- [ ] Before live sends run full dry-run + fork integration once more. Verify no sends without `--execute`, bound reviewed manifest/file hash, current chain/nonce/budget and keys matching manifest.
- [ ] Deploy both OApps, verify source/runtime/getters; new router/factory hook/registry sequence and both one-time binds; new pool bounded init/mint/receipt NFT + liquidity/balance deltas; capped LP allowances revoke. Configure/read back both pathways, bind/finalize setup as Task3, verify setupReadytrue and version0 fail-closed before policy. Never withdraw old LP or deploy tokens/BNN. Stop on any partial failure, reconcile before continuation.
- [ ] Verify both external pathway/operator gates and provisional representative reverse endpoint quote. Actual baseline source commitN/quotePolicy plus exact native-value read-only send simulation, then budget-reserved send; save GUID/source receipt and reconcile actual payment/refund units before further packets. Wait bounded time for successful authenticated Sepolia destination receipt/getter/versionN. Delivery timeout leaves pending/incomplete, no local mirror setter.
- [ ] Register Y and execute actual safe trade, verify balances, PoolManager Swap newPoolId, consumedY/allowed durable evidence. **Now** obtain actual quoteEvidence(Yid), re-reserve fees and sendY reverse, reconcile actual source/successful Hedera destination receipt/Origin/body. This first real reverse dispatch belongs to bootstrap; Task5 reuses its proof rather than needlessly resending. Register X or final baseline-simulate X **after Y**; persist exact X router request, pinned full-call success, unconsumedX, words/inputHash/score304 and prerequisites. X nonce differs fromY; record explicit expiry/time budget.
- [ ] CommitN+1 cutoff303 otherwise identical and send actual update; wait actual destination version/GUID/receipt. Re-run unchanged BNN/context/pool/approval prerequisites; broadcast identical X request using measured bounded expected-revert gas. Require status0, zero logs, no balance/pool/consumption/evidence changes except gas/EOA nonce.
- [ ] Obtain nested exact `RiskDenied(...,304,N+1)` through trace or honest pinned replay; unavailable causal evidence blocks acceptance. Never claim receipt-contained error bytes or same-block reconstruction absent trace. Expiry/drift aborts experiment, not silent X replacement.
- [ ] Independent live verifier reconciles actual chain receipts/config/code/body/pool versus manifest and old-gate preservation; source explorer verification where supported. Sum actual receipts and retained pending reservations. Mark policy proof complete only after causal gate PASS.

### Task 5: Reverse delivery and one-owner HCS

**Files:** evidence-demo/relay adapters/HCS record tests/proofs.
**Consumes:** Task4 real Y allowed record and real failedX receipt/currentN+1; existing relay owner/actual topic/sink determined by read-only integration inspection.
**Produces:** actual separate allowed/denied reverse GUID/source+destination receipts, worker-attested recomputation record, HCS native receipt/Mirror sequence/content/runningHash and expense references.

- [ ] Write red `hcs-relay.test.mjs`: duplicate destination log, crash-before/after-submit, failed receipt/reorg/timeout not posted, wrong topic/submit key/custom-fee ceiling, oversized record split≤1024, duplicate evidence logical once/distinct actual paid tx each counted once, worker-attested copy never promoted.
- [ ] Read actual existing relay ownership and config; use reviewed single-owner queue/sink. Implement `buildDeliveryRecords(proof)->boundedRecords` and `enqueueDelivery(existingOwner,records)` adapter; no second watcher or financial-source edits. No compatible sink is blocked integration amendment.
- [ ] Run tests red→minimal adapter→green; independent Sonnet review/local verification PASS before live HCS submits.
- [ ] Reporter records recomputation for failedX only with setupReady, nonzero failedTxHash, live context and full hook-equivalent current policy validity (nonzero expected version, future policyTTL, cutoff≤488, matching hashes, no actor/venue block, score>cutoff). Read durable deniedX, actual quoteEvidence(Xid), reserve/send fixed40285 and require actual Hedera destination success/Origin/getter/event matching GUID/evidenceID/payload. Reuse Task4 realY reverse proof; send allowedY again only if a separately budgeted necessary retry, never fabricate evidence for quote bootstrap. Historical stored evidence send remains distinct from new recomputation validity.
- [ ] Existing owner relays only finalized delivery receipt; create separate restricted topic only if needed and budgeted, otherwise actual topic/submit key readback. SDK submit receiptSUCCESS and Mirror exact records/sequence/runningHash; cost receipts confirmed once. Audit historical-failure linkage remains worker-attested.
- [ ] Independent live verification of both directions/HCS/provenance/budget. No HCS availability means this stage pending, even when LZ enforcement already works.

### Task 6: Additional frontend scenario and final verification

**Files:** new optional crosschain route/config entries/test file only; original gate route and existing addresses/status preserved.
**Consumes:** receipt-verified separate lane manifest/proofs from Tasks4/5. Missing manifest displays awaiting deployment, never fabricated live data.
**Produces:** clear extra cross-chain-policy demo with baseline/apply/deny/reverse/HCS states and receipt/GUID links.

- [ ] Before frontend design invoke required brainstorming + frontend implementation skill; no redesigned dashboard/chart scope needed. Add new optional route/keys without changing existing gate config values or live label.
- [ ] Write headless tests: main gate remains accessible/live/unchanged; missing lane manifest awaiting; source-send-only pending; destination receipt applied; X unchanged-score policy denial versus Y consumed success; stale/expired/RPC errors fail closed; reverse pending/delivered and worker-attested HCS labels distinguish proof levels.
- [ ] Implement minimal separate scenario from actual proof data; display new pool identity and same tokens/BNN, plain reason new hook/pool required, no cross-chain asset-swap wording.
- [ ] Run existing web regression command plus Playwright headless using actual project test scripts (discover before adding); record commands/counts/output. Independent Sonnet review + fresh headless/local verification and actual live evidence PASS.
- [ ] Whole-slice independent verification checks SPEC§9 acceptance, preserved old evidence/LP/config, actual GUID/destination receipts, X/Y distinction, HCS single owner and shared costs. Only then done; no commits unless separately requested.

## Author self-check / next gate

Spec coverage: snapshot/auth/options/units→Task1; caller/evidence/nonce cycles→Task2; workers/source/cost bounds→Task3; real unchanged-X enforcement→Task4; reverse/HCS→Task5; additional-not-replacement frontend→Task6. Exact external and project ABIs are SPEC§3; no shared tuple changes. Runtime/deployment tests have **not** run during this docs task. Remaining live facts (operator mapping/service health, actual quotes/gas, current inventory/Sepolia funds, pending reconciliation, existing relay compatibility) are explicit technical gates, not assumptions or human design questions. Next action: separate Fable material-spec review; do not start implementation now.
