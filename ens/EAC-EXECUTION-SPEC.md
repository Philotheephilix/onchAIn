# ENS EAC Execution Specification

Status: specification for independent Fable review; NOT broadcast approval. No executor implementation authorized until spec PASS.

## Authority addendum — user-authorized uncapped testnet continuation

This addendum supersedes prior self-imposed **0.04 ETH mission**, **1 gwei fee**, **200000 setter gas** and similar administrative spending/gas ceilings in this specification. Historical figures and candidate hashes below remain audit evidence, not renewed limits. User explicitly authorized testnet continuation without these spend caps. Testnet-only chain11155111, network gas limits, finite exact transaction envelopes, balance solvency, secrets, source/intent identity, one wire attempt and no blind retry remain mandatory.

A fresh reviewed twelve-operation plan supplies finite gasLimit/maxFee/maxPriority/value for each actor, measured in current staged canonical state. Setters use ceil(estimate*1.2)+10000 within current network block/transaction constraints; empty-calldata funding to an independently verified EOA is exactly21000 gas, no setter buffer. Funding equals the agent's exact reviewed write-fee liability minus available balance where positive. All actor balances must cover remaining exact liabilities, including owner's restoration; fee/gas/value changes require fresh candidate/envelope/source review, never silent increases. No infinity/sentinel budget or arbitrary transaction authority.

Whole-mission accounting is retained: all historical spent, unresolved bounds (including nonce51 hold23902420868wei), current reservations and remaining unreserved exact-plan fees/values count. Any migration of persisted maxTotalWei must be explicit, separately reviewed and atomic under the existing budget lock: preserve every chain/history record verbatim, bind old/new finite ledger ceiling, plan/source/evidence hashes and migration reason. New finite ledger ceiling is historical liabilities plus the finite approved remaining plan, supported by actor balances/network bounds; it is an accounting envelope, not a reinstated user spend cap. Never reset ledger, release holds, overwrite another chain's concurrent state or count funding twice. Shared authority migration belongs to the coordinated shared-sender owner; ENS must wait for handoff and reviewed API.

Gate limited to material financial authority and concrete correctness/security: narrow independent Fable addendum/test-boundary review -> implementation and focused independent source/local verification -> fresh exact candidate/source checks -> authorized testnet execution. Cosmetic changes do not add gates. Existing user's execution authorization is retained; review artifacts cannot fabricate it or claim success without receipts/checks/restoration proof.


## Goal and scope

Execute only the exact reviewed Sepolia EAC candidate's 12 transactions and 30 state-timed read-only negative checks. Produce independently verifiable receipts, effective permissions, protected-record preservation and canonical version restoration. No deployments, root resolver grants, registry changes, model/web edits, native transactions, arbitrary calls or generic signing interface.

Future files: `ens/scripts/execute-live-eac.mjs` (inert import, narrow orchestrator), `ens/test/execute-live-eac.test.mjs`, private `.state/live-demo/ens-eac-execution-checkpoint.json`, public `ens/results/eac-executed.json`. A shared sender/journal capability extension is a separate coordinated dependency: its owner must implement and independently review it, not this ENS worker modifying shared code concurrently.

Use canonical `ethers` exported by `uniswap/deploy/live-demo.mjs`; existing `assertRawChain`, `withNonceLane`, `durableSignedIntent`, `exactTransaction`, `atomicPrivate`, `claimPrivate` and one-attempt transport from `scripts/live-demo-coordinator.mjs`. Do not copy signing, receipt accounting or transport into ENS.

## Immutable candidate and identities

Initial candidate path: `.state/live-demo/ens-eac-candidate.json`; byte SHA-256 `0x85799f2a311e2b75734ff853408892c0813192d2f5a32f9132478699a8e02082`. Public readiness: `ens/results/eac-ready.json`. This digest is the starting candidate, not an assertion it remains fresh enough to execute.

Chain ID 11155111; owner `0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305`; root `onchainai.eth`; root resolver `0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD`; subregistry `0x11800e11F25C33453CB458fA499E94685dCbAd6f`.

| Model | Dedicated resolver | Agent | Canonical version |
|---|---|---|---|
| risk-bnn.onchainai.eth | 0x5290Fc6cb495BC03a91FC2E5B4A1bF18362D9080 | 0x44564E7BF95F058184DFb6C44B52275B74DE04D1 | 1 |
| bytechat.onchainai.eth | 0x8f6De5735C32458D8560BCceC249f0F42dC357ab | 0x8ed99252ba1ee93C2DcfB5dA9bFA1C57B3C28834 | 20 |

Canonical model-name ordering is mandatory, never manifest child iteration order. Resource is `uint256(keccak256(bytes('version')))`; only granted bitmap is 16. Decode/re-encode every operation using pinned ABI and compare full calldata bytes, not selectors alone. Compare every model, from/to, index, label, gas, value and fee to the candidate. Reject duplicates, missing/additional operations or checks, address aliases, other resources, extra setters, multicall nesting and root grants.

All eight candidate source pins must match bytes on disk:

| File | SHA-256 |
|---|---|
| ens/scripts/prepare-exact-live-eac.mjs | 0x04caedce38b9fc1afb645d546e3e6e423f319e031fb5a4b662c0d766d2aeb553 |
| ens/test/prepare-exact-live-eac.test.mjs | 0x4eb07df734a5aa42316384390d83811fdbd6182195785c4ecc6e537b07a88fe7 |
| ens/scripts/prepare-live-eac.mjs | 0x52e20d5ffe3ccd666aac76ce29b87f58ea2d6f1ff202b33d58466f25a9dd2112 |
| ens/src/publish.mjs | 0x3f88977e9eaa5f854eaf6b197931631abacba561800745bbb54b3669bc97068d |
| ens/src/resolve.mjs | 0x0db6b9c8f41fabbf5c0e235f9428d0f924387ffa3de57a467027916ef8599744 |
| ens/src/infrastructure.mjs | 0x50a234cb52644adddecc9acd784243631d8462c30403758c2f32bad9a60bca0f |
| ens/vendor/ETHRegistry.json | 0xd8f3b9d68cbd8346468972692a3f37edc6cbe4ea962e0c0718a161d5a6f74766 |
| uniswap/deploy/live-demo.mjs | 0x02eb83b1655e9bdab92a56f0ba5a6ac94d7ceef5be184ae8dfd4d164b44dc56f |

Preparation source-review digest is `0x3149c0995e99e9591522d2e9db3bf8077fb4b9ef718ae3df53f5fc50b2e17cb1`; manifest digest `0x497d0a870e43c3ed5c1941e9cd5b8f51bd6896125e0e7f629ca78279e334433c`; initial entire budget digest `0x49cd8ff1859a34f64d25db180c59073aa0c1a8a8edb0798179aa6faf9353858e`.

Execution review additionally pins this spec, executor/tests, finalized shared sender/capability and sender/transport tests, `ens/vendor/PermissionedResolverImpl.json`, `ens/vendor/PermissionedResolverLib.sol`, relevant fence verification code, candidate bytes and safe evidence bytes. Enumerate exact filenames/digests; no wildcards or unpinned transitive transaction dependency. Current shared coordinator is actively changing: do not freeze its temporary hash as execution approval. Stop on pinned drift; never update an existing attestation to match changed code.

## Required narrow shared capability: current APIs are insufficient

`openEnsRecoveryJournal` accepts only fence or remaining-publication modes. Remaining mode permits `ens:recovery:15..27`, zero value and prescribed old nonces; it cannot accept EAC funding or labels. Generic `openBudgetJournal` blocks owner sends because historical nonce-51 reservation is unresolved. Do not forge recovery labels/mode, monkey-patch `hasUnresolved`, filter history, clear reservations or invoke a generic ignore-state option.

Required reviewed dependency interface:

`openEnsEacJournal(options, {reviewPath, candidate, approvedEnvelope, initialSepoliaPrefix, fenceProof}) -> constrained journal`

It must validate exact candidate/envelope/review/source/evidence hashes before mutation, authorize only each candidate's next operation for the selected account, enforce expected nonce/to/data/value/gas/type/fees/accessList, and retain shared journal accounting and locks. Only the following historical hold may cease blocking the OWNER nonce lane, never cease counting as a liability:

- `ens:url-rebind:15`, owner above, nonce51, gas206194, value0, worstCase23902420868, state reserved; no transactionHash/signedIntentHash/preSignFailure/reconciliation; exact immutable original record.
- Canonical mined nonce-51 self-transfer fence `0x75bb610d0babad5d4696aac64cef7191d61e551d21bf4a63158083a875d8b435`, block12280621, status1, fee1204687872000, next nonce52, plus actual completed publication continuation through owner nonce64.
- Verify live canonical transaction/receipt/block membership and raw transaction fields, chain11155111, owner from/to, nonce51, empty data/value0, exact reviewed gas/fee/type, matching existing checkpoint proof. Do not read original raw signed-intent files: reconstruct canonical RPC signed transaction if needed. Old post-fence nonce52 is historical evidence, not today's required nonce; today's latest/pending must equal newly reviewed starting nonce after all completed publication transactions.

All other unresolved records, mismatched historical fields or missing canonical proof stop execution. Agent journals receive NO historical-owner exception.

Current `sendBoundedInner` constructs type2 priority as `journal.maxFeePerGas/10`; candidate priority is **2 wei**, not 402316 wei. Required coordinated sender extension must take an exact validated optional priority fee for this capability, preserve existing lanes' behavior and prove exactTransaction equality. If unavailable, STOP; never silently alter candidate fee fields. No direct signing fallback.

## Approval envelope and entrypoint

Expose only `executeReviewedEac({provider, ownerSigner, reviewPath, stateDir})`, with candidate/key filenames fixed beneath the repository private state. No caller-supplied request, recipient, calldata, agent signer, raw key, fee override or signing CLI argument. Owner signer is an internal reviewed execution capability, not exported as a public endpoint. CLI accepts only an explicit execution-mode token and private review path; owner credentials may be resolved internally only after gates/preflight using the existing reviewed credential mechanism. Never read root credentials in preparation/spec/test tools.

Exact-candidate execution attestation must contain Fable PASS, role/scope, reviewedAt (age0..24h), candidate byte hash, spec/implementation-review hashes, explicit twelve allowed labels, thirty check identities/timing, source/evidence hashes, initial entire-budget hash and immutable 57-record Sepolia prefix, fence proof, starting nonce map for owner/BNN/ByteChat, exact type2 transaction envelopes, staged gas evidence and bound mission totals. This local gate is not user consent; actual execution also requires user-authorized continuation. Review scope must explicitly be financial EAC execution, not preparation.

## Read-only preflight and fee/gas freshness

Before opening any mutating journal, claiming checkpoint or loading private keys:

1. Validate all gate schemas/hashes, candidate operation/check reconstruction and evidence pins. Refuse existing execution checkpoint or EAC labels; restart requires separately reviewed reconciliation, no replay.
2. Check raw RPC chain; canonical candidate-block existence/hash; fresh current root owner/expiry/resolver/subregistry; expected child registry owners/resolvers; UR resolves each child to its dedicated resolver, exact canonical versions and all candidate protected snapshots. Also capture fresh unrelated root records including agent-context/task/kind/version/model-hash/schema/input-schema/output-schema/class/payment-preference and child address records for 296/11155111 where published. Freeze these values/resolvers/code hashes in reviewed evidence.
3. Require owner `hasRoles(0,16<<128,owner)` AND `hasRoles(versionResource,16,owner)` on both children. Read raw agent roles at root-resource0/version/protected resources on every resolver and require no existing grant/admin role. Root resolver must never receive candidate grants.
4. Fetch latest AND pending nonce of every actor; require equality and envelope starting nonces. Owner performs indices0,1,3,4,5,6,7,9,10,11 (ten consecutive owner nonces); BNN index2 and ByteChat index8 use each independent initial nonce. Agent addresses are EOAs, distinct; initial balances are candidate0/0; owner must cover remaining owner fees+funding and later restoration fees. Drift in initial balances/funding requires revision/review, not silent reduction.
5. Fresh pending block base fee plus exact priority2 must fit maxFee4023160; fresh fee estimate must fit reviewed bound. Require review-time chain snapshot no older than20 blocks and recheck fee eligibility before each signing/broadcast. Preparation's 4023160 can go stale: revise candidate/envelope fee/gas/funding and mission calculations and obtain fresh exact Fable PASS; do not raise caps, suppress priority or re-sign an old intent.
6. Before exact-candidate review, fork latest canonical Sepolia state into local Anvil and replay all twelve exact operations sequentially with actual actors, no permission/storage overrides. Local impersonation/funding for replay is test-only, never live evidence; verify real owner/agent state and fork code. Estimate each operation in its correct staged state (grant before agent write, write before restoration, grant before revoke, revoke before regrant). Record estimates and conservative `ceil(estimate*1.2)+10000` for setters; fund gas must be21000 to EOA empty calldata. Require ceilings within candidate200000/21000; otherwise candidate revision + review. Pregrant failed live write estimates are NOT valid substitutes. Immediately before every live send, call/estimate in actual mined state and confirm same ceiling. Use exact candidate gasLimit, never secretly increase it.

Then acquire all three shared nonce lanes in deterministic address order and re-run mutable preflight. Hold them through the whole mission, including checks, preventing another actor changing owner state between agent write and restoration. Journal mutation uses its existing exclusive budget lock only during atomic transitions; never retain the budget file lock across RPC waits. Close lanes on exit, but retain checkpoint/intent/reservations on any failure.

## Exact operation and check schedule

Each `ens:eac:<index>` is immutable; funding uses owner to designated agent, empty calldata and804632000000wei. All other values0. Funding gas21000; every setter200000; total gas ceiling2042000. Both models use the exact candidate calldata, including test version `eac-live-risk-bnn` / `eac-live-bytechat` and canonical restoration1/20.

| Index | Actor | Phase | Required next evidence before advancing |
|---|---|---|---|
| 0 | owner | fund BNN | canonical receipt; BNN pending balance covers index2 fee ceiling |
| 1 | owner | grant BNN | effective version role true; 14 grant-timed BNN checks |
| 2 | BNN agent | positive write | UR version equals exact test value; protected/root unchanged |
| 3 | owner | restore canonical1 | UR version1 and unchanged protected snapshots |
| 4 | owner | revoke BNN | effective version role false; BNN post-revoke deny |
| 5 | owner | regrant BNN | effective version role true; canonical1 |
| 6 | owner | fund ByteChat | canonical receipt; ByteChat balance covers index8 fee ceiling |
| 7 | owner | grant ByteChat | effective version role true; 14 grant-timed ByteChat checks |
| 8 | ByteChat agent | positive write | UR exact test value; protected/root unchanged |
| 9 | owner | restore canonical20 | UR version20 and unchanged protected snapshots |
| 10 | owner | revoke ByteChat | effective version role false; ByteChat post-revoke deny |
| 11 | owner | regrant ByteChat | effective version role true; canonical20; final proof pending |

Per model, 14 grant-timed checks: root write denied, sibling write denied, six protected-key writes denied, six protected-key hasRoles false. Fifteenth is own version write denied after revoke. Root negative calldata is bound to candidate bytes (its child DNS on root resolver); additionally verify root actual name's version remains unchanged. Never substitute that denial for raw-role and protected-root preservation checks.

Read-only eth_call negatives run at each actual canonical grant/revoke receipt block and again latest if state advanced, BEFORE next transaction. Require CALL_EXCEPTION with exact decoded `EACUnauthorizedAccountRoles(uint256,uint256,address)` from pinned resolver ABI, resource=keccak256(correct key bytes), bitmap16, account=actual agent; reject DNS/unsupported-profile/panic/Error(string)/empty revert, transport/rate-limit/timeouts or other exception as non-evidence. Exact selector is derived from pinned ABI, not guessed. Positive role readback at the same block prevents pregrant denial masquerading as isolation. Decode hasRoles bool false; malformed return is failure. Persist check calldata, from/to, decoded error/result, block/hash and associated receipt hash. No transaction is sent for negatives.

After write/restoration/revoke/regrant repeat protected record equality at UR and verify other model/root unchanged. UR CCIP off-chain results are pinned/fetched through existing resolver client and record resolver identity must match. Role grant semantics are resolver-wide/key-scoped; never claim name-level scope.

## Durable transitions, receipts and budget

Under initial source/evidence gate, claim checkpoint exclusively (`wx`, mode0600; directories0700, symlinks refused). Checkpoint binds candidate/envelope/review/spec and immutable initial Sepolia prefix. Every send uses exact request/gas/expectedNonce via shared sender inside its actor's locked lane, with both verifyBeforeSigning and verifyBeforeBroadcast hooks. Hooks recheck review/source bytes, raw chain, fee/nonces, expected state/check cursor and journal transitions. Signer address/provider must match; keys loaded internally at this stage only, validate permissions/address, never return private material or log errors containing secrets.

Expected journal evolution: preserve every original Sepolia prefix record byte-for-byte, append exactly one operation record in candidate global index order; selected actor/nonce/gas/value/worstCase must match envelope. Current appended record may evolve only reserved -> prepared -> signing -> signed -> broadcast_attempted/submitted -> mined, through shared APIs; permitted hash metadata must match exactTransaction, checkpoint and persisted signed-intent hash. No unrelated EAC append, replacement, deletion, reordering, unexplained status or finalized fee edit. Hooks inspect full prefix and exact already-mined suffix plus current permitted partial record; allow the shared sender's precise stage-specific metadata only. Separate chain296 may advance through legitimate concurrent work: retain/read latest entire file atomically, never overwrite/freeze a stale Hedera subtree. Initial entire-budget hash is an execution-start pin; after start expected Sepolia transitions replace whole-file hash equality, not blanket acceptance of arbitrary changes.

Verify receipt before journal finalization: RPC canonical signed transaction matches exact envelope including actor/nonce/type2/gas/fee/accessList/data/value; receipt hash/from/to/status1; canonical block/hash includes transaction; gasUsed>0 and<=gasLimit; effective price<=maxFee; fee arithmetic; expected resolver grant/revoke/text event evidence where present. Raw proof/keys never public. Persist canonical receipt and checkpoint operation cursor before any next send/check.

Mission cap40000000000000000wei. Initial57 Sepolia records: spent868297617025625, historical hold23902420868; candidate fees8215292720000 plus funding1609264000000; conservative projection878146076166493. Use BigInt only. Shared journal mined actual is gas fee plus successful transferred value; owner funding therefore already contributes transfer to spent, and agent write fee separately contributes once when mined. Do NOT add initial full candidate budget repeatedly to current spent or add funding twice. At each stage: latest spent + all unresolved bounds (including old hold/current reservation) + each remaining unreserved operation's gasLimit*maxFee+value <= cap. Exclude current reserved operation from remaining list; replace its bound with actual only when mined. Preserve conservative funding-transfer counting even though not net burn. All other reservations/liabilities count; never subtract historical hold using successful fence. Agent balances are solvency checks, not budget credits. Audit fee, successful transferred value and net actor balance deltas separately.

Any ambiguous broadcast/wait/receipt/check/restore outcome stops. Existing signed intent and unresolved liability remain; no automatic retry/rebroadcast/nonce fence/replacement/cleanup or unreviewed emergency restoration. If failure occurs after test write, mark canonical restoration incomplete prominently and seek separately reviewed reconciliation/restoration. Never mark complete when restoration or final effective permissions are missing.

## Verification and gates

- [ ] Write failing tests for all operation/check tampering, reversed children, admin-only owner, wrong/errorless revert, postgrant timing, stale fee, staged gas overrun, signer/chain/nonce drift, lock contention, wrong fence/prefix, unrelated unresolved record, journal-stage tampering and ambiguous send retaining intent/reservation.
- [ ] Implement narrow inert executor plus separately reviewed exact shared capability/priority interface only after this spec Fable PASS. No arbitrary-call exports; no secret CLI/logs; tests never load real credentials.
- [ ] Verify full ENS suite/typecheck, durable sender/transport tests and new capability regression tests, then local canonical Sepolia fork replay all12+30 using actual agents. Assert exact serialized transaction equality, priority2 preserved, owner/agent nonce allocation, canonical restoration and all mission accounting under partial/failure states. Fork broadcasts are local only, reported separately from live evidence.
- [ ] Independent implementation review PASS + local verification PASS. Pin finalized shared dependency hashes; drift requires re-review. Material spec change requires spec re-PASS first.
- [ ] Prepare fresh review-time evidence/envelope; revise stale candidate fees/funding/gas privately via reviewed preparation path without overwriting old evidence. Fresh independent exact-candidate Fable financial PASS plus user execution authorization precedes any live key loading/signing/broadcast.
- [ ] Run narrow execution entrypoint; stop at every unmet check. Future command: `node ens/scripts/execute-live-eac.mjs --execute-reviewed --review <private-exact-eac-execution-review.json>`; not available/approved now.
- [ ] Independent final read-only verifier reconstructs all12 canonical receipts/transactions and30 timed proofs, reads root/children ownership/resolvers/code, UR canonical versions1/20 and protected/root/address records, effective version roles true, all protected/root/sibling permissions absent, budget actuals/holds/remaining. Public `eac-executed.json` contains hashes, public addresses, bounded fee/accounting summaries and proof blocks/results only; no keys/raw signed blobs. Set complete/eacExecuted only after final independent PASS. No web integration claim.

Gate sequence: **spec Fable PASS -> implementation -> independent implementation review + local verify PASS -> fresh exact-candidate Fable financial PASS + user authorization -> execution -> independent final proof PASS**. Preparation source PASS alone authorizes none of these financial steps.
