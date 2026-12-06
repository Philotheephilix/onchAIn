# Testnet authority amendment

**Status: proposed material spec change, not implementation or execution approval.** Coordinator relayed a request to remove application mission caps. Direct user confirmation of that financial-authority change is required before migration or spending under it; an agent message is not user consent. Independent Fable spec PASS, implementation verification/review PASS, and fresh exact-plan review remain separate requirements. Existing source is unapproved; no broadcasts while gates are pending.

## Scope and retained safeguards

Propose removing only application-imposed aggregate **60 HBAR / 0.04 ETH** mission limits and the application-imposed **19M gas** ceiling. This does not remove network/protocol gas constraints, available-balance checks, exact reviewed per-transaction fee/gas/value limits, on-contract frozen route/action/epoch/approval limits, or the planned ≤0.1 HBAR protective input. A change to any frozen trade parameter requires its own explicit plan review.

Testnet chains remain exactly **296** and **11155111**, verified by raw chain ID at signing/submission boundaries. Preserve all authoritative spent and held liabilities, historical uncertainty, canonical fee evidence, signer identities and exclusive nonce locks. No journal reset, hold release, implicit funding, generic unresolved exemption, replacement/cancellation, blind retry, mainnet path, secrets in output/files, or public signing endpoint. Receipt observation must not sign or resubmit. Reviews prioritize concrete correctness/security failures; relaxed style review never waives these acceptance conditions.

## Persisted authority migration

Add a signer-free, explicitly invoked migration; normal journal opening must never migrate implicitly. Before migration require direct user authorization evidence, fresh independently reviewed migration/source/authority manifest, no active nonce lanes, and the exclusive existing budget lock. Read and verify the exact full current journal hash and schema. Refuse unexpected state, symlink/permissions problems or concurrent change.

Migrate version 1 to version 2 with a finite, JSON-safe descriptor per chain:

```json
{"authority":{"version":1,"mode":"reviewed_plan_balance","network":"testnet","chainId":296,"previousMaxTotalWei":"60000000000000000000","authorizationSha256":"0x…","reviewSha256":"0x…","previousJournalSha256":"0x…"}}
```

The descriptor example is structural, not valid authorization. Use complete SHA256 digests, not placeholders. Preserve each existing chain object and **every record verbatim**, including its original `maxTotalWei` as historical data. Version-2 code must explicitly distinguish that historical cap from active authority; never silently replace it with an enormous integer. Preserve unrelated chains and fields. Append an auditable migration descriptor only; record old/new hashes in a private durable migration checkpoint. Write through existing atomic fsync/rename discipline while holding the budget lock. No `Infinity`, `NaN`, implicit `null`, empty/reset record list, or modification of spent/held entries.

Version-1 journal behavior remains capped and unchanged. Version-2 journals are rejected by legacy readers unless they explicitly understand the authority descriptor; fail closed, not fallback to capless defaults. Interrupted migration is inspected signer-free from exact file/checkpoint hashes, never automatically rerun or inferred from partial metadata. Migration completion is idempotently reported only when the exact intended version-2 descriptor and unchanged record snapshot match. Missing/mismatched authorization/review hashes abort. The migration itself creates no reservation and submits no transaction.

This amendment supersedes only application-cap requirements in earlier specs after authorization and gates pass. Historical amounts remain historical facts, not obsolete records: Hedera spent **21.96507016 HBAR** and held **6.86682246 HBAR** are still accounted; nonce-fenced is not financially settled.

## Per-plan authority and solvency

A version-2 journal accepts reservations only through an independently reviewed exact plan/capability. Freeze the complete operation order, chain, actor, recipient, nonce or native transaction ID, serialized calldata/body, transaction type, gas limit, fee fields, value, native maximum fee, and source/evidence/authority hashes. No unbounded generic sender is introduced. Existing shared journal object identity and transport APIs remain; authority selection is additive and explicit. Existing unmodified version-1 consumers retain their behavior.

For each payer at preparation and immediately before signing/broadcast:

- Obtain a fresh canonical same-chain available balance; reject missing/ambiguous balance or nonce reads.
- Reserve `gasLimit * feeCeiling + value` for EVM and `maxFeeTinybars * 10^10` weibar for native Hedera. Keep native HAPI fees distinct from EVM gas evidence.
- Require balance sufficient for that payer's unresolved liabilities, retained historical fee holds attributable to it, and all remaining reviewed operations charged to it, without double-counting an existing reservation as a second future operation. Actual already-spent fees remain in cumulative reporting, not subtracted again from a current chain balance.
- Expected incoming funding, future proceeds and inferred historical refunds do not count as available balance. Any funding is a separate exact reviewed operation; re-read recipient balance after its canonical completion before using it.
- Retain chain-wide cumulative spent, held, committed and remaining-plan maximum reporting even though there is no active cumulative mission cap. Account for every actual expense and held liability; no rebasing or netting away historical spend.

Select only gas limits supported by the current network/protocol and fresh RPC simulation/estimation. Remove 19M as an application constant, not as an excuse to invent a replacement protocol ceiling; bind the network-limit evidence and exact plan gas maxima. If a trustworthy protocol limit cannot be established, abort preparation. Fee/value limits remain finite exact integers reviewed per plan. A higher fee, value or gas limit is a new plan, not an automatic retry. Frozen Hedera type 0 and ENS exact type 2 fields remain separately validated.

## Remaining mandatory Hedera corrections

These close already-confirmed defects within the approved safety design; none is optional under cap removal:

1. **Native identity join:** native journal row ID, every stage ID, intent ID, frozen serialized ID, signed serialized ID and response ID must be identical. Also bind payer, node, operation, body/topic/message, fee and complete serialized intent. Reject substitution even when each ID is individually well-formed.
2. **Real signature/hash validation:** parse actual signed transaction protobuf bytes; verify required payer ECDSA signature over the exact node body and operator submit-key signature for messages, using pinned public identities. Reject unsigned frozen bytes relabeled as signed, empty/wrong/truncated signatures, altered bodies and extra unauthorized signer/body variants. Recompute the actual SDK/network transaction hash from the same signed protobuf representation used by the one wire send; do not accept arbitrary persisted `sdkHash` or a container SHA256 as a substitute. Response hash must match it.
3. **Lane-wide unresolved exclusion:** across both agent and operator journals, any unresolved continuation operation blocks every next reservation. Only the exact canonically verified historical record-6 fence may be ignored as a nonce blocker, while its full financial hold remains. Enforce inside the shared capability/journal boundary under the common budget lock, not only a continuation check outside it.
4. **Mandatory hooks:** verified capability creation and every capability-backed shared/native send require full pre-sign, pre-broadcast and canonical receipt hooks. Bind these hooks to the immutable capability/journal identity; missing hooks fail before reservation/signing. Hooks run after population, before each native signing callback, after durable signed persistence and before the sole submission. Receipt proof is required before accounting completion/advancement. Generic legacy call behavior is not silently weakened.
5. **Complete manifest:** enforce an exact nonempty required source/evidence manifest, including current shared authority/sender source, continuation/tests, canonical deployed artifacts/sources, fixed contracts/roles, current authoritative journal/checkpoints, migration descriptor, plan/review, and actual `require.resolve` SDK entrypoint/dependency closure. Reject empty/subset/extra/duplicate/path-escaping or mismatched manifests. Review and capability must bind the same complete snapshot. Legitimate budget evolution uses exact authorized transition validation, never omission of evidence checks.

No successful source review is implied by a regenerated source hash. Both Hedera and ENS shared-source changes require fresh combined review on the actual shared version; do not overwrite another worker's changes or automatically rebind an old PASS.

## Focused acceptance and gates

- Migration: preserve all record bytes/semantics and historical holds/totals; reject unauthorized invocation, empty evidence, wrong old hash, active locks, concurrent writes, malformed descriptors, unsafe JSON numbers and interrupted/partial migration. Version 1 stays capped; version 2 is explicit and rejected by legacy readers. Test journal fixtures only, never migrate live state during tests.
- Authority: exact integer boundary solvency, one unit short, liabilities from both roles, native/EVM unit conversion, no double-counting current reservations, unavailable funding, stale balance/chain/nonce, protocol gas and plan fee/value drift. Cumulative spent/held accounting remains exact beyond the old mission cap.
- Actual native path: unsigned-as-signed, missing/wrong signatures, body mutation, forged SDK hash, journal/stage/serialized ID substitution, wrong payer/node and malformed receipt evidence must cause zero new submission and retained original liability. Instrument installed SDK single-send and receipt-only query behavior; use public fixtures or ephemeral offline keys only, never persistent/live secrets.
- Shared boundary: absent hooks and empty/incomplete source/evidence maps fail before any reservation; opposite-role unresolved row prevents next reservation under concurrent attempts. Existing exact fence hold and original prefix stay unchanged.
- Run focused coordinator/transport/Hedera tests and ENS type-2/journal compatibility against the same shared-source hash. No blind source-pin adoption, cap removal by helper monkey-patch, or gate bypass. Known unrelated source drift is reported, not repaired outside scope.

Order: direct financial-authority confirmation → independent Fable **material spec PASS** → targeted shared migration/authority and remaining safety implementation → focused verification + fresh independent combined implementation PASS → freshly bound exact unsigned testnet plan PASS → only then signing/execution. If a gate fails repeatedly, pause and escalate rather than automatically continuing. This document makes no live-completion claim. Docs-only verification: content/hash checks; runtime tests **N/A**.
