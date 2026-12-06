# Live deployment tooling — independent pre-broadcast review

**Review status: FAIL — preliminary live execution is not approved for this source snapshot.**

Reviewer: Fable 5.2, independent-spec-review / final pre-broadcast source gate. Reviewed 2026-12-06 (session date).

This is a source/tooling verdict, not a request for missing human authorization. Bounded testnet deployment/trades/HCS/ENS authorization is acknowledged. No secret contents were read; no transactions were signed or broadcast. Production source and scope amendment were not edited.

## Scope verdict

The `synthetic_admitted_venue` amendment is substantively coherent: retain the canonical synthetic feature schema, payload and original `executionReady:false`; separately admit actual chain/actor/adapter/venue/amount/minimum bindings through ContextRegistry. No production-readiness or oracle-truth claim follows from those admissions. The exact scope document reviewed has SHA256 `29607df1e642e5cf9ac6385ef452ed0280ccd60bcc08f8d23bba336ac91d9d39`.

**No PASS evidence should be issued yet.** Three implementation defects below prevent approval of the requested preliminary broadcaster. Scope remains PROPOSED, not falsely marked approved. Repair and independent re-review are needed; no redesign or broad planning task is requested.

**ENS/public hosting/browser status: incomplete, expected later stage — not a reason for this FAIL.** Missing BNN twin addresses and real immutable HTTPS hosting are legitimate deployment outputs/dependencies. The six-live outcome cannot yet be claimed, but that alone would not prevent approving safe preliminary Uniswap/Hedera execution.

## Must fix before preliminary execute

### 1. P1 — Sepolia retries redeploy after an already-mined partial attempt

Location: `/Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.mjs:93-96`; `/Users/I740422/projects/onchAIn/uniswap/deploy/live-demo.mjs:172-184, 211-214`.

Scenario: a deployment is mined and accounted, then a runtime/code RPC read fails; or Uniswap finishes and the later Hedera stage fails. The caller reruns `execute`. Unlike Hedera's checkpoint refusal, neither the coordinator nor Uniswap checks an existing Uniswap checkpoint before initializing a fresh result and starting at `deploy:tokenA`. The budget journal rejects only **unmined** records, so mined earlier work permits a second sequence. The initial save overwrites the earlier checkpoint, too. Aggregate cap enforcement remains intact, but fail-closed partial retry and no duplicate deployment are violated.

Reproduced offline against the actual `execute` implementation, real durable journal, fake provider/signer and temporary test-only scope evidence. First attempt: one mock send, `spentWei=100000`, `pendingWei=0`, checkpoint present. Retry with that checkpoint/journal: second mock send, `spentWei=200000`, labels `["deploy:tokenA","deploy:tokenA"]`. Failure was injected after the first mined deployment at `getCode`; no actual signing/network sends occurred.

Required change: atomically claim/check the execution checkpoint under the nonce/run lock **before** replacing evidence or sending. Existing partial/completed attempts must stop pending explicit reconciliation, or a separately reviewed resume path must prove/reuse completed stages. Test mined-success-plus-later-read-failure and Uniswap-success-plus-Hedera-failure retries; both must make zero additional deployment sends.

### 2. P1 — WHBAR funding calls `deposit()` on the HTS token, not the wrapping contract

Location: `/Users/I740422/projects/onchAIn/hedera/deploy/live-lane.mjs:64-68`.

Scenario: agent holds less than the intended 10,000,000 raw WHBAR units. `input` is created at `route.tokenIn` (`0.0.15058`, address `...3ad2`), then `input.deposit()` is used with native value. That address is the HTS fungible token; the wrapper is the distinct contract `0.0.15057` (`...3ad1`). Preparation does not exercise this branch, so earlier successful contract deployments/association/policy installation are followed by a predictable funding failure.

Public read-only evidence: Mirror `/tokens/0.0.15058` identifies WHBAR, 8 decimals, treasury `0.0.15057`; `/contracts/0.0.15057` identifies active contract `...3ad1`. `eth_call` of `deposit()` selector `0xd0e30db0` with 0.1 HBAR RPC value to token `...3ad2` returns `INVALID_CONTRACT_ID`. The same call to wrapper `...3ad1` enters the wrapper and returns its `Safe token transfer failed! / TOKEN_NOT_ASSOCIATED_TO_ACCOUNT` error for the anonymous unassociated caller. These are simulations only, not transactions.

Required change: distinguish and verify the pinned wrapper contract from the HTS token; call deposit on the wrapper, use the token address for association/balance/transfer/path, preserve `tinybarToWeibar` at the RPC value boundary, and verify the expected minted token delta. Add an offline/mock funding-branch test (and read-only wrapper preparation check) covering an agent without sufficient WHBAR. Alternatively reject insufficient pre-existing WHBAR before any deployment, but do not retain the nonfunctional automatic-wrap path.

### 3. P2 — Hedera's reserved registry/executor sequence is not protected by one held nonce lock

Location: `/Users/I740422/projects/onchAIn/hedera/deploy/live-lane.mjs:48, 53-56`; `/Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.mjs:48-59`.

Scenario: registry is constructed to admit the predicted executor at nonce N+1. Each `sendBounded` acquires and releases the per-address lock independently. After the registry send finishes, another transaction can enter that same lane; there is also a window after the `n+1` check and before `deploy()`/`sendBounded()` re-read nonce. `deploy()` adopts the new pending nonce rather than enforcing the reserved one. It can therefore mine an executor at the wrong address before the final `executor reservation` check aborts. The executor starts paused, which limits impact, but funds are spent on an unusable admission pair. The source does not satisfy the amendment's exclusive, uninterrupted CREATE sequence.

Minimal offline check confirmed an unrelated `sendBounded` can acquire/send through the lane while the logical sequence is between calls; the helper has no retained sequence reservation. Current sequence test only checks address arithmetic; it does not test concurrent callers or the post-check race.

Required change: acquire the agent nonce lock for the entire reserved registry/executor sequence (or entire Hedera run), use a lock-aware inner sender rather than nested reacquisition, and enforce the expected reserved nonce before each submission. Test a competing send and nonce drift between the external check and submission; no executor may be broadcast at an unreserved address.

## Checks that passed / bounded observations

- Canonical artifact loader checks source metadata hashes, compiler/settings, payload/data-runtime identity and frozen inference-runtime identity. Shared SentinelTypes copies are byte-identical. Original model readiness remains false; synthetic admission does not rewrite the schema.
- Real v4 PoolManager/PositionManager/Permit2 path is used; liquidity is capped, approvals bounded/revoked, safe swap checks actual PoolManager logs/balance deltas, and risk/defer require mined status-0 plus separately labeled revert provenance. Prior fork evidence is not reclassified as live.
- Router/hook future registry address is nonzero and code is required at one-way binding, before swaps activate. Runtime and binding checks cover the intended disabled-until-bound sequence. Sepolia coordinator holds its nonce lock across the full sequence.
- Hedera uses authenticated LocalDemoPolicy, not permissionless MockPolicy; operator and agent are distinct, executor starts paused, association uses HTS response 22, and the real fixed SaucerSwap route enforces exact input, positive minimum, per-action/epoch caps and allowance reset. Quote freshness/slippage check exists. The legacy preflight still lists MockPolicy as a build artifact at line 286; that is not the live deployment policy and is not this gate's failure reason.
- Durable budget journal uses 0.04 ETH and 60 HBAR caps, counts mined actual plus pending worst case across roles, preserves ambiguous sends, and serializes mutations. HAPI tinybar fees convert by 10^10 to journal weibars. Operator funding is conservatively counted at full value. The retry defect above does not bypass the total cap.
- Main coordinator loads separate Sepolia/Hedera key variables and a separate operator signer. Reviewer did not inspect secret values or claim to validate their private contents. Execution compares reviewed role addresses.
- HCS binds the reviewed scope/roles, looks up the account by derived EVM address, creates a restricted operator submit-key topic, signs submissions with that key and uses the agent native payer. Native fee reservation occurs before signing, maximum fee is explicitly tinybar-denominated, unknown outcomes stay pending, and reservation is freed only after Mirror fee reconciliation. Reviewed by source and offline encoding tests, not a live HCS submission.
- Boolean-only `reviewPass:true` is rejected. Review file is separate, scope-hash bound, role/reviewer/date/PASS checked; it is explicitly not user consent or a cryptographic trust boundary. This FAIL report must not be converted to PASS JSON.
- Admitted V20 payload SHA256 is `8a3630507ccd4cb5e2b34267bf81ba5fb122ecc446072049e63b3afb00646270`; tokenizer SHA256 is `9140b171a6a01d84d488b0c4e6bd8bf30d42ee2e009d8ce962aaba7b5e2876c0`. Offline preparation validates 64,000-byte payload/header/chunk identities, tokenizer and actual ABI against `/Users/I740422/projects/onchAIn/ens/results/bytechat-admission.json`. No fabricated hosting URL is generated.

## Verification performed

28 targeted tests passed, zero failures: coordinator (8), Hedera lane (3), native budget (2), ENS coordinated budget (2), ENS preparation (2), Uniswap tooling (10), native SDK encoding (1). Commands:

```sh
node --test /Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.test.mjs /Users/I740422/projects/onchAIn/scripts/hedera-live-lane.test.mjs /Users/I740422/projects/onchAIn/scripts/hcs-native-budget.test.mjs /Users/I740422/projects/onchAIn/scripts/ens-coordinated-budget.test.mjs /Users/I740422/projects/onchAIn/scripts/ens-publication.test.mjs /Users/I740422/projects/onchAIn/uniswap/deploy/test/tooling.test.mjs
node --test /Users/I740422/projects/onchAIn/scripts/native-sdk.test.mjs
```

Tests do not cover the three failing scenarios above. Previously reported broader suites/fork were not rerun or claimed as this review's fresh evidence. Retry repro retained at `/Users/I740422/projects/evm-risk-guard/.claude/worktrees/agent-a578239859206d084/review-retry-repro.mjs` (temporary fixture review files removed automatically).

## Reviewed SHA256 snapshot — identification only, NOT approval

Paths below are relative to `/Users/I740422/projects/onchAIn/`.

| File | SHA256 |
|---|---|
| docs/live-testnet-scope.md | 29607df1e642e5cf9ac6385ef452ed0280ccd60bcc08f8d23bba336ac91d9d39 |
| scripts/live-demo-coordinator.mjs | ce78816eba51bd473ba689f45bb544feefbdef3ee5ba55f6f034b03e9fc25622 |
| scripts/live-demo-coordinator.test.mjs | 818c7e2e2efbd8ca142781ac6aae6548d5211d386c112990ab3168bad82783ae |
| uniswap/deploy/live-demo.mjs | c12f7a6eaec6800d52457b35591201e4c5685495d060d1ca96b32b14cf4af6cf |
| hedera/deploy/live-lane.mjs | 824cb606a6dc2318d5d53a82e19337f57e11e9cff6ecd231f051c3033d9e7c0c |
| hedera/deploy/config.mjs | b5b118cbfb7400455bb1233ff1df9e85113c2ff7efbbb43c75fa447340e9ae96 |
| hedera/deploy/units.mjs | 2440d57fee93e6f7bef8a645b249a9e4cd9834a99661eb3c659d5fbb6baef7d5 |
| hedera/deploy/deploy-executor.mjs | a9dc420c47c5a3dcb77a9c9aac3157606183d44d15643ab23a9ddc645c62de63 |
| hedera/deploy/execute-trade.mjs | 94cc31c02ff60cfa6bb0c4a5f877dd20c37f4b229b2de22f5c27a396e54ac7bf |
| hedera/deploy/hcs-audit.mjs | fe4efd4e8c85e5a4ed9bb1ae6b6b53c91b30715fd09eea325744da88b1c612f2 |
| hedera/deploy/preflight.mjs | 1ec85784f62e854ed66380827b9d05cb24ee9909020c116507917078e97e2c7c |
| ens/src/publish.mjs | 3f88977e9eaa5f854eaf6b197931631abacba561800745bbb54b3669bc97068d |
| ens/src/prepare-publication.mjs | 1875fb596c867a429e2cfa3fa96e20d9ebb5498078044df5fa61297704d2e9a8 |
| ens/src/directory-tools.mjs | d49abefa81a9355fda45d4b75b0241e5a7db89dcc6ed605f324ca911d3cbbc8a |
| ens/results/bytechat-admission.json | 84b44e2c2e7b2ccee24db4e8be868ef14df05e4d4ee3ddd19f9820db5c2e6fbd |
| uniswap/src/GuardedSwapRouter.sol | 925aae6831e2ec5fa1a12140cc26fc70f708a96d3953b13451551efc8b4a7d15 |
| uniswap/src/RiskGuardHook.sol | 3b7619635bac7ba906c087d5b7f6c048a8223ef6d72ee091b4de25cdb84b0e84 |
| uniswap/src/LocalDemoPolicy.sol | 79a0e62fef3c31ba8718b4acdb465500078bef2c49ef63379a6a3128daa4390c |
| uniswap/src/SentinelTypes.sol | 3adea1b79c8a6c410a309417f2a6785fe68bb9b9ee882e652a209230a3a40330 |
| hedera/contracts/HederaRiskExecutor.sol | b2563ade56f9cdd6784139f076c86591189bc6403ee1bed83cd4d6271566d48c |
| hedera/contracts/ExecutorTokenAssociation.sol | 9807717c16d3b6d82ba80ac38442c3de139bf2a4a43f5700084dd26d2a8119ab |
| models/risk-guard-bnn/contracts/src/SentinelBNN.sol | bea35371aee7e0a66ced33c74b2ae1c8e3d7b1977f478f8640bbcccd945cf2fa |
| models/risk-guard-bnn/contracts/src/ContextRegistry.sol | 6c7ee782bfc45cfdcb87e4a681150168f3f633d89dbe740f15a103394445597f |
| models/risk-guard-bnn/contracts/src/SentinelTypes.sol | 3adea1b79c8a6c410a309417f2a6785fe68bb9b9ee882e652a209230a3a40330 |
| models/risk-guard-bnn/model/fixtures/model-manifest.json | 848a11f8f558d6dd94f1dd48e1985dfc005246454d5bbfe2c19385eb9bd4b22d |
| models/risk-guard-bnn/model/fixtures/schema.json | 51c128a1312ff23c1dbf536dd39203f14f2c1db4e9ea52ba13478ef8d7082ff3 |
| models/risk-guard-bnn/model/fixtures/payload.bin | afd3956859d9bf0166033f524de7dddd5a2c47668c97c5ad9f71e698c4e44880 |
| models/risk-guard-bnn/contracts/results/local-runtime-identity.json | 6db4dbf9eb22cb26a90f94259c477b1f8cd53290019402a82c907e26ba9676a5 |
