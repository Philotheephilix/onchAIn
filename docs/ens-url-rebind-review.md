# ENS URI rebind — independent narrow review

**PASS — Fable 5.2.** Independent evidence gathered 2026-12-06. This gate covers only the single URI rebind within the prior 28-operation record-publication scope. Prior review reference supplied by caller: `ad48c80b6b3209ba5`; prior broad review is inherited, not repeated.

## Exact binding

- New ordered operation plan SHA256: `f7cc08781601c2ebc698db0f63977a3acb441134e9359726685580a2e1fbae30`.
- Original operation plan SHA256: `0933af1ccb9f8945645c6955cd4efad7b07a0af86f6491144cab4dcccec818d7`.
- New candidate file SHA256: `0902fd4cb60e4ae609fc135d34938a88e4804b4084c69f614df6872336f3d63e`.
- Original candidate file SHA256: `a6efabd0dd43649e93dc81761f23c91a723a720ef074879e2a9eb21f1474519e`.
- Unchanged coordinator SHA256: `38b20f3fd7c47ae60d034b884d6b12b5ebaa022ff8549b2a63285a3676c1c995`.
- Proof file SHA256: `d6626ecff3927ea28303cd39f4e90921f7a0ad35e3f4aef91c164ee52cfb898b`.

Plan hash is SHA256 of UTF-8 `JSON.stringify(operations)`, ordered topology requests, flattened model record requests, then root request; each operation is `{index,to:lowercaseAddress,data:ABIEncodedRequest,valueWei:'0'}`. It is not the pretty-printed operations file hash.

## Independent checks performed

Re-encoded both candidates with viem, without executing preparation or broadcaster scripts. Both contain 28 operations and reproduce their pinned plan hashes. New operation array exactly matches `ens-url-rebind-operations.json`. Only zero-based index **10** differs; all 27 others, all destinations and all values match.

Decoded index 10 using an independently declared ABI: one `multicall` inner `setText`, DNS name `risk-bnn.onchainai.eth`, key `input-schema`, destination `0x5290fc6cb495bc03a91fc2e5b4a1bf18362d9080`, value zero. Only the URI commit component changes from `2ae902a4e6477293508c7d8d5dd8dfc4240384a0` to its 39-character prefix `2ae902a4e6477293508c7d8d5dd8dfc4240384a`. The descriptor SHA256 remains `7c84b9cdd6c600d766a1ccb33eb54aad9ea65a233f7fb80da103a41514d5e399`. Only two linked candidate fields change: record metadata and its encoded setter. Restoring those fields makes the complete candidates deeply equal.

At 2026-12-06T05:37:13.628Z, began fresh anonymous exact-URL fetches of all seven resources listed in the proof. Every request returned **HTTP 200**, without redirect; each response matched both the URI SHA256 fragment and local descriptor/asset bytes. No cache-busting or URL substitutions. Files checked: bnn-input, bnn-output, model-node, riskguard-canonical, bytechat-input, bytechat-output, bytechat-v20-payload. Exact hashes and lengths are recorded in the JSON certificate.

GitHub's anonymous commit API resolved the 39-character prefix successfully to the exact full commit `2ae902a4e6477293508c7d8d5dd8dfc4240384a0`. Exact `heads` and `tags` reference API requests for that prefix both returned 404. Thus it resolves as a unique commit abbreviation, not an existing mutable branch/tag, at review time. The content hash remains mandatory; this is not a guarantee of permanent host availability.

All 14 candidate source hashes match current files, including the coordinator pin above. Root directory still lists the BNN Sepolia/Hedera twin and ByteChat V20 Hedera reference. Decoded record calls are text/address setters; the 28 operations contain no agent EAC grants. No live model redeployment or model admission is implied by this narrow comparison.

## Broadcaster pre-send checks — retain, do not restart preparation

1. Rehash the exact candidate, ordered operation plan and coordinator; retain all source pins. Covered chain is **Sepolia 11155111**, exactly these 28 ordered zero-value operations.
2. Fresh owner/authority reads. Private signer address must equal actual owner `0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305`. Reviewer did not inspect keys.
3. Fresh **latest = pending = 36** before first operation; exclusive owner nonce lane and durable ENS checkpoint. Unexplained pending liabilities/checkpoints/receipts stop retries.
4. Root resolver remains `0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD`; root subregistry absent; ownership/expiry/roles valid. Initial proxy addresses must still lack code: `0x5290Fc6cb495BC03a91FC2E5B4A1bF18362D9080`, `0x8f6De5735C32458D8560BCceC249f0F42dC357ab`, `0x11800e11F25C33453CB458fA499E94685dCbAd6f`. Preserve root resolver/ownership and unrelated records.
5. Reuse existing shared `.state/live-demo` budget journal; never reset. Reconcile actual spent plus pending liabilities against cumulative cap **40000000000000000 wei**. Fresh fees/gas/balance checks, bounded reservation before each send, receipt persistence before next send. Preserve post-deployment owner/role/address checks and ordering.

Any changed state/hash stops for reconciliation, not silent calldata regeneration. These live pre-send conditions were not checked by this reviewer and are not waived.

Historical candidate `hostingVerified/publicationReady=false` and old 404 evidence remain untouched. This independent gate supplies fresh hosting evidence without fabricating a readiness boolean. It clears the URI/hosting review condition only.

No source edits, signing, broadcast, Git operations or secret reads performed. No EAC exercise, agent funding/grants/revocation, browser success or post-publication inference success certified. Missing EAC/browser phase does **not** fail this record-publication gate. No runtime suite required for this artifact-only review; actual operation/hash/HTTP/API checks above passed.

Machine-readable factual certificate: `/Users/I740422/projects/onchAIn/docs/ens-url-rebind-review.json`. This reviewer-issued record is not a cryptographic signature or transaction receipt.
