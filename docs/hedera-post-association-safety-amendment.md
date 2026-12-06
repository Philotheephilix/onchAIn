# Hedera post-association safety amendment

Status: specification only; independent Fable PASS required before targeted implementation. No execution authorization is supplied by this document. Existing user authorization remains unchanged.

## Scope and fixed state

Reuse the five deployed contracts and the existing WHBAR→USDC route. Preserve the planned ≤0.1 HBAR wrap at wrapper **0.0.15057**, distinct genuine risk888/safe304 contexts, fresh frozen LocalDemoPolicy, threshold-dependent operator approval, unpause, exact protected swap evidence, and restricted native HCS decision/result/expense records. No redeployment, contract changes, new signing endpoint, keys in files, budget reset, retry, mainnet path, cap increase, or historical fee release.

The starting Hedera prefix has ten records. Record 9 is canonically finalized, successful association at operator nonce 1; operator next nonce is 2 and agent next nonce is 72. Record 6 remains `fenced_superseded`, historical submission **unknown**, full fee hold **6.86682246 HBAR**. Spent is **21.96507016 HBAR**; spent plus held is **28.83189262 HBAR**. Nonce-fenced means an old nonce cannot be reused; it does **not** mean the historical liability is financially settled.

## Confirmed defects and required changes

Reviewed directly in `scripts/live-demo-coordinator.mjs` lines 40–54, 62–70, 125–145 and `hedera/deploy/post-association.mjs` lines 168–235:

1. Generic journal unresolved handling blocks the operator on record 6. Add a narrow verified fence capability, not a generic exempt-state flag or altered unresolved predicate.
2. `response.getReceipt(client)` reaches installed SDK `TransactionResponse._retryTransaction` on `THROTTLED_AT_CONSENSUS`, resetting IDs and re-executing up to five times despite false regeneration flags. Remove that response receipt path from this continuation.
3. Shared bounded sender supplies only nonce checks before signing; continuation safety is supplied only before broadcast. Drift during population can reach the signer.
4. Continuation accepts appended journal rows by label alone. Sender, nonce, stage, fee and actual-cost mutations are not sufficiently bound. The shared sender also forces type 2 while reviewed fence transactions use type 0.

### A. Narrow historical-fence capability

Add an additive coordinator factory `openHederaPostAssociationJournal(options, capability)` alongside existing factories. It must retain the returned journal object's identity, existing journal methods, budget lock, nonce lock and bounded transport. Do not wrap or monkey-patch `reserve`, `hasUnresolved`, or totals.

The capability is exclusive to chain 296, the reviewed post-association plan and exact agent/operator roles. It binds the ten-record prefix digest, fence and association proof digests, source/evidence review digests, exact ordered operations/envelopes and ceilings. No caller-provided predicate or generic list of exempt states/records is allowed. Validate:

- Record 6 exact address, nonce 0, original gas/value/worst-case fields, `fenced_superseded`, historical unknown, unchanged fee hold and fence proof.
- Record 8 successful canonical fence hash `0xe4f085ab42b76ec0249129a360d2988066db79706e6ff8218e306d3aff029efa` and record 9 successful canonical association hash `0xfcd33314133a3b49eb0f9d79ec4315fee9e25a3e90d9fd5e5e7830822e2a057a`, with receipt-height canonical RPC/Mirror proof and bound operator identity. Reuse existing proof semantics; do not trust flags alone.
- No other unresolved prefix entry. No new reservation is allowed over an unresolved continuation operation.

Only this validated capability may ignore exact record 6 as a **nonce blocker** for this lane. It remains fully included as a financial hold by totals, reserve, public reporting and all maximum-liability checks. Never write record 6, release its hold, finalize record 9 again, or change existing generic/ENS recovery behavior. Capability request authorization enforces exact ordered operation, sender and nonce; no reuse/adoption of existing operation labels.

### B. Explicit EVM envelope and both boundary checks

Use reviewed **type 0** Hedera envelopes in this lane: explicit `chainId:296`, sender, recipient, nonce, calldata, value, gasLimit and `gasPrice`. The plan freezes gasPrice at a positive reviewed ceiling ≤3700000000000 weibar/gas, each existing per-operation gas maximum, and all aggregate liabilities. Reject type 2 fields, nonempty access lists, any other envelope field or signer-added/default-substituted field. A fresh read-only fee above the frozen ceiling aborts; never substitute a new envelope. Type 2 is not authorized by assumption.

Add optional `verifyBeforeSigning` to the shared bounded-send API and compose it with existing nonce/raw-chain checks in `durableSignedIntent.checkBeforeSigning`, after `populateTransaction` and exact prepared-envelope validation, immediately before signing. Existing callers without the new callback retain existing behavior. The new capability authorizes its type-0 envelope; generic callers retain their current type-2 default. `verifyBeforeBroadcast` continues to run after durable signed-byte persistence and immediately before the single broadcast attempt.

This lane must pass the full safety validator at **both** boundaries. Native submission must likewise run it before each agent/operator signing callback (including after a prior callback awaits), after signed intent persistence, and before its single execute call. Validate raw chain, exact envelope/frozen native identity, fresh bound review and all pinned sources; all immutable evidence files; fixed contract/source/runtime/roles; current expected nonces and actor state; context/policy expiry and trade quote freshness; full budget transition proof and maximum liabilities. Budget is validated by authorized evolution below, not by its original whole-file hash after legitimate appends. No source/evidence checks are silently disabled merely because staging started.

Any pre-sign drift must result in **zero signing callbacks** for that boundary; any drift while signing must result in **zero broadcasts**. Signed bytes and reservations survive ambiguity. No automatic reconciliation, cancellation, replacement or retries.

### C. Exact journal evolution across EVM and HCS

Replace label-only append checks with a single transition validator shared by boundary checks and receipt finalization. Freeze the entire pre-existing budget, including all unrelated chains, plus immutable evidence files. Prefix records 0–9 must remain byte-semantically unchanged. Reject unknown fields, unrelated chain/record changes, reordered/duplicate/skipped operations or adoption of a prior row.

Each new row is bound to its operation index, journal identity, sender, EVM nonce or native transaction ID, exact envelope/frozen-body commitment, gas/fee/value/worst-case ceiling and durable intent hashes. Only these transitions are allowed:

- EVM: reserved → prepared → signing → signed → broadcast_attempted/submitted → mined, matching existing journal persistence ordering. Prepared/signed hashes must match exact persisted transaction serialization and recovered sender. A local failure may retain its bounded reservation and durable diagnostic; no self-authorized retry/release.
- Native: reserved → frozen → signing → signed → broadcast_attempted/submitted → mined. Exactly one original native transaction ID, payer, node, topic/memo/message/submit-key identity and maximum fee are fixed before signatures; frozen and signed serialized bytes/hashes are durable. Reject regenerated IDs or message/topic substitutions.

At a boundary, completed prior operations must match their persisted canonical receipt proofs and actual costs; exactly the current operation may occupy the expected intermediate stage, with no future rows. An unresolved or failed current operation stops the lane. Successful EVM accounting must bind transaction/receipt hash, sender/target, chain/nonce/envelope, canonical block, gasUsed and gasPrice within bounds, plus unique charged HAPI parent and value treatment; `actualWei` must equal proved cost, not a caller's number. Native cost must bind the unique parent transaction ID, expected operation type, payer, consensus receipt/status and charged tinybars; exact message bytes/sequence must match Mirror evidence for submissions. Terminal failures retain liability until separate reviewed canonical accounting; never mark continuation complete or advance after failure. Recompute all spent plus held plus remaining maxima under **60 HBAR** at every boundary. A successful EVM RPC receipt alone cannot authorize the next operation before its canonical charged-fee proof is available.

Persist enough evidence before each accepted journal mutation to validate crash windows without accepting arbitrary records. A crash or missing receipt/intent/proof stops execution and requires separate signer-free reconciliation; no rerun/resume inference by labels.

### D. Receipt-only native observation

Keep native signing/submission local and bounded through the installed SDK. Pin installed package/lock and the reviewed receipt-query implementation in source evidence. Persist original transaction ID, exact frozen bytes/hash, signed bytes/hash, SDK transaction hash and single node before execute. Match response transaction ID/hash to the durable signed identity.

After the sole `tx.execute(client)`, query only the original ID using a newly constructed `sdk.TransactionReceiptQuery().setTransactionId(originalId).setNodeAccountIds([originalNode]).setValidateStatus(false).setMaxAttempts(1)`. Execute it on a separate testnet **query-only client with no operator/signing callback**; the installed receipt query's `_isPaymentRequired()` is false. Do not invoke response `getReceipt`, `getRecord`, `_retryTransaction`, transaction reset, or any transaction submission method from receipt observation. Do not attach the transaction or signer to the receipt observer. Bound query duration and attempts; no paid query fallback.

Only SUCCESS plus canonical charged-fee proof allows progression. THROTTLED_AT_CONSENSUS, UNKNOWN, RECEIPT_NOT_FOUND, transport failure, inconsistent identity or absent Mirror evidence stops the lane, preserving the original ID/bytes and full unresolved liability. A known failed status is not success and cannot trigger resubmission; its charged fee may be settled only by separate canonical accounting. This spec deliberately does not promise live completion when Mirror evidence lags.

## Acceptance and focused regression tests

Use installed SDK classes and offline instrumented transports/callbacks, not just source-text assertions. No keys or live broadcasts are required; public fixtures and synthetic signature bytes suffice.

- Exercise **actual `sendNativeAudit`** create and submit paths. Inject SUCCESS, THROTTLED_AT_CONSENSUS, UNKNOWN, RECEIPT_NOT_FOUND, query timeout and execute ambiguity. Assert one native execute maximum, unchanged original ID/hash, no reset/re-execute/payment/signing from receipt query, appropriate durable reservation and no subsequent operation on failure. Verify receipt observer has no operator, node/ID/attempt limits, exact message bytes and canonical actual fee checks.
- Drift during `populateTransaction`: mutate source, immutable evidence, prefix, prior receipt/cost, current row and unrelated chain independently. Full pre-sign validator must fire after population and prevent signing. Drift during signing or persistence must prevent broadcasting. Run equivalent tests between native signing callbacks and before native execute.
- Mutate every protected append field independently: address, nonce/ID, envelope type/gasPrice/value/data/to, fee/gas bound, state/stage, intent hash, actualWei, status/block/receipt proof, native payer/message/topic/hash. Labels remaining unchanged must not conceal any mutation. Cover crash windows, ordering, duplicate/unknown fields and same-label adoption.
- Exact fence capability permits only the reviewed operator continuation after canonical record 9 finalization; malformed/replayed/wrong-chain/role/prefix proofs fail. Record 6 and the complete historical hold remain unchanged and included in every total. A different fenced record or another unresolved row remains blocked. Existing tests expecting generic journal blocking remain valid.
- Type-0 prepared and signed envelope mismatch tests reject type2/default fee injection and recover exact sender. Raw chain drift and quote/context expiry prevent submission. Both role locks remain exclusive across EVM/native stages.
- Run coordinator budget, durable sender/transport, ENS recovery, Uniswap and LayerZero journal/identity tests relevant to shared interfaces. Preserve their generic behavior, object identity checks, no increased retry count, one-attempt HTTP submission, caps and native fee accounting. Use focused local tests only; no expensive model suite.

## Review gates and delivery

Independent Fable review must PASS this amendment before implementation. Build only these targeted coordinator capability/callback/envelope changes, continuation validator/receipt changes and regression tests; no broader refactor or legacy-helper financial rewrite. Then obtain fresh independent implementation review and local verification PASS. Regenerate the unsigned plan against the unchanged deployed contracts, pin exact amended sources, SDK receipt-query source/package hashes and current authoritative evidence, and obtain fresh exact-bound continuation review before any signing/broadcast. Documentation verification now is content/hash only; runtime tests are **N/A** for this docs-only amendment.
