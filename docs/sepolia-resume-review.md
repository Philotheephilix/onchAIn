# Sepolia token-prefix continuation — independent review

**Verdict: PASS for one explicitly requested, bounded Sepolia continuation of the verified two-token prefix, using the exact source/evidence/fee snapshot below.** No remaining must-fix found in this narrow retry-safety review. Not a claim that the full live deployment or mission has succeeded.

Reviewer: Fable 5.2, independent-resume-spec-review. Session date: 2026-12-06; verification clock approximately 2026-12-05T19:38–19:42Z. Actual public evidence and independent offline reproductions informed this judgment; this is not an implementer's self-approval or fabricated `reviewPass` boolean.

No keys, signed transaction bytes, Git operations, source fixes, or broadcasts were used. Only public state evidence was read. No model/Hedera/ENS/UI source was changed. The requested report and its machine-readable review evidence are the only shared-repository writes. An inadvertently backgrounded review skill was stopped; its results were not used.

## Approved entrypoint and usable review evidence

Machine-readable evidence: `/Users/I740422/projects/onchAIn/docs/sepolia-resume-review.json`.

Supported gate fields are `verdict:"PASS"`, `role:"independent-resume-spec-review"`, nonempty `reviewer` and `reviewedAt`, and the exact `binding` below. The additional `approvedResume`/`reviewedSha256` fields document this judgment but are not independently enforced by the implementation.

- Binding: `0x0e4095265d77f0b532efd9d539d3efd9501eac7d2173d63eb09173d0c60ccce2`.
- Exact original Uniswap plan: `.state/live-demo/plan.json` → `uniswap`.
- Durable `stateDir`: `/Users/I740422/projects/onchAIn/.state/live-demo`.
- Original `resultPath`: `/Users/I740422/projects/onchAIn/.state/live-demo/uniswap-result.json`.
- `resumeTokensOnly:true`; `resumeReviewPath` must name the review JSON above.
- Actor `0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305`; chain 11155111; next nonce 11.
- Durable journal: `maxTotalWei=40000000000000000`, **fixed `maxFeePerGas=1654516` wei**, `maxGasPerTx=19000000`, `allowExpectedReverts:true`. Existing records must remain intact.
- Call the exported Uniswap `execute` API with the matching durable journal and original plan, not a fresh deployment and not a fork. Retain valid original scope-review evidence. Do not regenerate/rewrite checkpoint evidence to make the binding match.

**Important usability finding, not a safety bypass:** `executeCoordinator` fetches a fresh fee cap internally, and its CLI does not expose resume flags. Since `tokensResumeBinding` includes the full `journal.public()` object, a freshly fetched fee differing by even one wei invalidates this exact review. Use the already-supported direct Uniswap API with the fixed reviewed fee above. If a higher/different fee is needed, obtain a new explicitly reviewed binding; do not recompute a PASS binding on the broadcaster's own authority. A stale low fee may cause a fail-closed stop, not permission to raise it. No code redesign is required to use this review.

The original files stay preserved. The continuation is claimed at `.state/live-demo/uniswap-resume-checkpoint.json` and writes `.state/live-demo/uniswap-resume-result.json`. Any continuation attempt or unresolved reservation requires separate reconciliation; this approval is not reusable automatic-retry authorization. After successful Uniswap continuation, do not rerun the ordinary coordinator expecting it to skip old Uniswap evidence; downstream stages need their existing explicit orchestration.

## Public-chain reconciliation — independently verified

Read-only RPC: `https://ethereum-sepolia-rpc.publicnode.com`. Observed client: `Geth/v1.17.9-stable-9dffe6e9/linux-amd64/go1.25.14`. Representative latest block 12,277,804, hash `0xb1ee70eb21c1145a4f187b2877ed46c7abcc429d54358b7edb222674c4f0db5c`, block gas limit 200,000,000.

| Item | tokenA | tokenB |
|---|---|---|
| Address | `0xC04f6190345e1Bf74f357cb5623D1D7A4E378861` | `0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b` |
| Creation transaction | `0x54108a030fd79dd63e1eeafa1ac271504c82f55480ba2946ded50666c0e4880a` | `0xd863555f0500c953b97438275b21e338f8cdb4a75c1787ad0a9dba706dd3873b` |
| EOA nonce | 9 | 10 |
| Mined block | 12,277,759 | 12,277,760 |
| Receipt status | 1 | 1 |
| Gas used | 3,335,956 | 3,335,956 |
| Effective price, wei | 1,023,356 | 1,110,539 |
| Actual fee, wei | 3,413,870,588,336 | 3,704,709,240,284 |

Both runtimes exactly match canonical DemoToken bytecode/hash `0xfe5269d44e5721ea4127b444fd44577c7bfb0b0ebb6ea07bf076fd7cf4cb0b88`. Ran the actual `reconcileTokensOnly` against public RPC: creation-only destination, actor, chain, zero value, consecutive nonces, derived CREATE addresses, exact constructor data/name/symbol/supply/owner, receipts/block hashes, gas reservations, fee bounds and actual costs all passed. Original checkpoint and result parse identically; their byte hashes differ only as expected for their independent serialization.

Verified **latest=11 and pending=11**, total **spent=7,118,579,828,620 wei**, **pending=0**, remaining mission budget **39,992,881,420,171,380 wei**. The nonce-11 CREATE address has no code. A separate `dryRun` revalidated current prepared infrastructure hashes and frozen artifact fingerprint. These observations are not permanently valid: the same reconciliation must pass again under the held lane immediately before continuation, as the code requires.

## Gas diagnosis and limits — PASS

- Sepolia ceiling is **19,000,000 total transaction gas**, not an attempted increase of the protocol execution-gas cap. Hedera remains **15,000,000**. Aggregate budgets remain **0.04 ETH / 60 HBAR**.
- Public `eth_estimateGas` for the exact canonical ModelStore creation returned **15,744,773**. Existing padding `estimate*120/100 + 10000` yields **18,903,727**, below 19M by 96,273. The durable journal rejects any padded limit over its ceiling *before sending*; it neither silently clips nor sends over cap.
- Read-only creation `eth_call` at **15,619,639** failed; at **15,619,640** succeeded. At padded **18,903,727** it also succeeded and returned exactly 9,939 runtime bytes, hash `0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0`, matching the frozen STOP+payload model store. No state was persisted by these calls.
- Reviewed official Geth source pinned to observed node revision `9dffe6e9`, not merely a generic EIP claim:
  - `https://github.com/ethereum/go-ethereum/blob/9dffe6e9/params/protocol_params.go`: lines 31–32 give execution cap `1<<24 = 16,777,216` and Amsterdam total cap `1<<32-1 = 4,294,967,295`; state-byte cost is 1,530.
  - `https://github.com/ethereum/go-ethereum/blob/9dffe6e9/core/txpool/validation.go`: lines 93–97 apply the old 16.7M total limit only pre-Amsterdam and the new total limit in Amsterdam.
  - `https://github.com/ethereum/go-ethereum/blob/9dffe6e9/core/state_transition.go`: lines 521–537 split execution gas and state reservoir; lines 590–596 enforce the distinct caps. Thus 18.9M total is not rejected merely for exceeding 16.7M execution gas. The public call alone would not prove txpool acceptance; the pinned validation source supplies that distinction.
- Worst-case first continuation reservation at the approved fee cap is **31,276,518,781,132 wei**, including all gas; receipt gas is scalar billed gas and remains suitable for actual-cost accounting. Later transactions must independently estimate/reserve inside the same remaining budget. No guarantee all future operations fit is implied.

## Retry/evidence safety — PASS

Reviewed `/Users/I740422/projects/onchAIn/uniswap/deploy/live-demo.mjs:155–188, 196–257, 273–281, 370–376` and `/Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.mjs:9–10, 28–74, 104–110`.

1. Only exactly two successful token creations, exactly two matching mined reservations and zero swaps qualify. Full checkpoint records must equal durable journal records. Constructor/runtime/receipt/nonce checks use RPC, not a caller's `verified:true` assertion. The plan/current artifact and both implementation files are bound; original plan-to-checkpoint fields are checked.
2. Review binding is recomputed from the exact plan, original checkpoint, full current public budget (including selected fee/gas caps), and both current broadcasting module bytes. Missing/wrong role, missing/FAIL review, or drift fails closed. A matching review does **not** skip actual chain reconciliation.
3. Shared signer nonce lane is held across review/reconciliation, continuation claim, every reservation/send/wait/save, and remaining dependency sequence. The result run lock is also held. The last pending nonce check precedes the send, and the transaction explicitly sets that nonce. The filesystem lane coordinates only tools sharing this state directory, not unrelated external EOA users; exclusive signer use remains required.
4. Original result/checkpoint are read only on resume. Separate continuation checkpoint uses exclusive creation. Tokens are constructed as contract handles, not redeployed. First resumed deployment is ModelStore at nonce 11. Existing continuation files refuse another attempt.
5. Budget reservation happens before submission; ambiguous send outcomes retain pending worst-case liability. Failure after reservation or submission produces no automatic replay. If a process is killed, stale claim/lock evidence intentionally blocks resumption pending inspection.

**Trust boundary:** the review JSON is an operator-controlled local review artifact, not a signature or authentication protocol. Any local party that can replace review files/source can fabricate its metadata; this implementation does not cryptographically prove reviewer identity. Do not accept an arbitrary externally supplied JSON as approval. Under the established local-review workflow, use only this independently issued artifact and unchanged binding; importantly, even substituted metadata cannot bypass the live reconciliation checks. No claim of resistance to a malicious actor with source/state-directory write access is made.

## Fresh verification and remaining test gaps

**34 focused offline tests passed, zero failures**: 26 existing safety tests and 8 independently authored continuation-path reproductions. All mock signers are incapable of real broadcasts; none counts as public deployment evidence.

Command:

```sh
node --test /Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.test.mjs /Users/I740422/projects/onchAIn/uniswap/deploy/test/tooling.test.mjs /Users/I740422/projects/evm-risk-guard/.claude/worktrees/agent-a927c4a23fefe8344/independent-resume-repro.test.mjs
```

Independent tests exercised real exported `execute` with a copied public checkpoint and temporary durable journal: first resumed send is exact ModelStore initcode at nonce 11/padded gas 18,903,727; both original evidence files remain byte-identical; lane is held at send; ambiguous first send stays reserved and retry refuses; nonce drift during estimate sends nothing; old role/wrong binding refuse before claim; matching review cannot bypass missing creation transaction; existing continuation refuses; held lane refuses; changing the fee cap changes the binding.

Missing coverage is explicitly retained: no full live continuation or end-to-end fork run was performed; the independent fixture deliberately stops after first ModelStore receipt/runtime recording. Later pool creation/swaps, live trace availability, downstream Hedera/ENS execution and the broad model suite are outside this narrow approval. The repository's new test titled “resume cannot use old scope review” actually checks missing review-path rejection; the independent repro covers the real old-role path. These gaps do not themselves invalidate the verified bounded fail-closed continuation.

## Exact SHA256 snapshot

All file hashes were freshly recomputed. Compared all **50** hashes in the prior report: **exactly the four intended files below changed; all other 46 match**, including canonical sources, payload/schema/manifest, loaded deployment artifacts and downstream sources. The loader verified compiler-source metadata and frozen runtime identity during tests/read-only reconciliation.

Paths in this table are relative to `/Users/I740422/projects/onchAIn/`.

| File | SHA256 |
|---|---|
| scripts/live-demo-coordinator.mjs | `47d370d83375d349352c87031a062ccacc1e864b61cae6ac37fe259d9015b012` |
| scripts/live-demo-coordinator.test.mjs | `ee8bd23114e8667155bbd33926459fba1b9744c0227be06469887030ebb4ee9a` |
| uniswap/deploy/live-demo.mjs | `02eb83b1655e9bdab92a56f0ba5a6ac94d7ceef5be184ae8dfd4d164b44dc56f` |
| uniswap/deploy/test/tooling.test.mjs | `2bfae63a091800e3d608d62c15c8910d86057adebbc8351310b1245387398523` |
| docs/live-deployment-tooling-rereview.md | `bc86381112318c4fa5a2f407595ec8274c61a5fb04dd75860e18d24067137301` |
| .state/live-demo/plan.json | `705357903d30e4fd1bb44fc9d465af6ac4c340ab87a4ff815c7e327e566b3119` |
| .state/live-demo/budget.json | `a3ea16c9fa54d78a2e1417338cdad9206cedefb2cbe5c2ac953fafb37308482d` |
| .state/live-demo/uniswap-checkpoint.json | `4fcbaa76b16d29692d537cdf049b7788b911329d48276c5c9d123dbcde1886d3` |
| .state/live-demo/uniswap-result.json | `33b68fc385efe9e1f1c187e2dd59b7b05638c15c312ab66ab7f510239a771b1a` |

Independent repro: `/Users/I740422/projects/evm-risk-guard/.claude/worktrees/agent-a927c4a23fefe8344/independent-resume-repro.test.mjs`, SHA256 `7dd5f92b211868d7e37d42597810c4a41fbb1c70e25fec329eac4c65da956c80`.

User's bounded testnet authorization remains acknowledged; no new approval request is introduced. Any material source/evidence/cap drift, external nonce activity, ambiguous receipt, or partially attempted continuation invalidates this one-shot evidence and must stop execution for reconciliation rather than overwrite/retry.
