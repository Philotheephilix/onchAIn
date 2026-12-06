# Live deployment tooling — independent three-fix rereview

**Verdict: PASS — scoped preliminary testnet broadcast approved for the source/artifact snapshot below.**

Reviewer: Fable 5.2, independent-spec-review. Reviewed 2026-12-06 (session date).

Scope SHA256: `0x29607df1e642e5cf9ac6385ef452ed0280ccd60bcc08f8d23bba336ac91d9d39`.

This fresh rereview closes the **exactly three** prebroadcast defects in `/Users/I740422/projects/onchAIn/docs/live-deployment-tooling-review.md`. That prior FAIL is preserved, not rewritten or converted into PASS evidence. Its SHA256 is `3592afb88f1dac169656d612c854d7dfb0ee161bd2ac8ba11b6a8408ef9446d5`.

Bounded user authorization for 0.04 ETH Sepolia / 60 HBAR Hedera is acknowledged; no further human-authorization gap is asserted. This is source/tooling approval, not proof of live success. No product source edits, Git operations, secret reads, real signatures, or broadcasts were performed. Offline test signers/providers are explicitly mocks and are **not** real deployment, factory, venue, or inference evidence.

**Full canonical model differential verification remains pending.** The expensive broad rerun was not launched, awaited, or claimed complete by this reviewer. Missing deployed BNN twin addresses and immutable public ENS schemas are downstream outputs, not grounds to reject safe preliminary deployment. No six-live, full mission completion, or production-readiness claim is approved here.

## Findings: no remaining mustFix in the three-fix scope

### 1. PASS — partial/completed Uniswap retries cannot redeploy or overwrite evidence

- `/Users/I740422/projects/onchAIn/uniswap/deploy/live-demo.mjs:167-176, 320-322` moves durable execution under the shared signer nonce lock. It checks an existing result and exclusively creates the checkpoint before initializing/replacing evidence or sending.
- `/Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.mjs:20-24, 54-60, 103-109` supplies atomic `wx` claim and a single held lane. The coordinator delegates to this locked execution; it does not reacquire the same lock around it.
- Reproduced actual direct **and coordinator** execution with one mined `deploy:tokenA`, then an injected code-read failure. Retry makes **zero additional sends**; total labels stay `["deploy:tokenA"]`, spent remains `100000`, pending remains `0`, checkpoint/result bytes remain unchanged.
- Existing checkpoint-only and result-only states refuse execution. The completed-Uniswap/later-Hedera-failure checkpoint scenario refuses before sending. A held signer lock rejects both entrypoints before either can claim a new checkpoint.
- This is deliberate fail-closed refusal, not an automatic resume/reconciliation feature. Keep the durable state directory and do not erase checkpoints to retry.

### 2. PASS — wrap on contract 0.0.15057, retain token 0.0.15058 for balances/path

- `/Users/I740422/projects/onchAIn/hedera/deploy/config.mjs:27-37` pins distinct wrapper `0x0000000000000000000000000000000000003ad1` (0.0.15057) and WHBAR HTS token `0x0000000000000000000000000000000000003ad2` (0.0.15058).
- `/Users/I740422/projects/onchAIn/hedera/deploy/live-lane.mjs:24-32, 38-40` includes wrapper code in read-only preparation, rejects stale preparation without wrapper verification before deployment, pins its address, and checks the prepared code hash at execute time.
- Lines 68-78 retain the token for association/balance/transfer. `deposit()` goes to the wrapper; 10,000,000 tinybars become exactly 100,000,000,000,000,000 RPC weibars. The route path remains token-address based.
- Exact post-wrap balance delta must equal 10,000,000 raw WHBAR, not merely reach a sufficient balance. Tests cover initially zero and nonzero insufficient balances, overmint and undermint. Incorrect delta stops before executor funding. These are offline branch tests; no claim of a fresh live wrapper call is made.

### 3. PASS — uninterrupted Hedera CREATE lane with fixed expected nonces

- `/Users/I740422/projects/onchAIn/hedera/deploy/live-lane.mjs:43-60, 88` holds the agent lane across the run, claims the checkpoint inside it, and advances a fixed `nextNonce` only after a successful send. Registry/executor deployment uses the lock-aware inner sender without nested agent-lock acquisition.
- `/Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.mjs:61-73` checks the expected pending nonce before estimation, after estimation/before reservation, and after durable reservation immediately before submission. The final request explicitly enforces that nonce rather than adopting drift or a request-supplied nonce.
- A competing same-agent sender is rejected between registry and executor. The undisturbed executor remains at nonce 14 in the fixture (registry nonce 13). Drift during executor estimation results in no executor reservation/send. Independently injected drift after reservation results in **four CREATE sends total, no executor send**, and a preserved unresolved executor reservation.
- After failure the lane releases, but the checkpoint prevents rerunning the deployment and unresolved reservations prevent unsafe sender replay. Operator transactions use a separate operator lane, share the aggregate budget, and successfully progress while the agent lane remains held. No deadlock observed in focused execution tests.
- The filesystem lane coordinates participants using the same durable state directory; it does not lock an EOA against unrelated software. The approved reserved sequence requires no outside concurrent use of that agent signer.

## Scope and usable prebroadcast gate

The unchanged `synthetic_admitted_venue` scope remains honest: canonical synthetic categories/schema/payload and original `modelExecutionReady:false` are retained. Actual chain/actor/adapter/venue/amount/minimum bindings are separately admitted by ContextRegistry. Publisher integrity does not authenticate synthetic market truth or imply production readiness.

The existing prebroadcast gate is feasible: a separate review JSON can now truthfully record **this** independent PASS, exact scope hash above, `role:"independent-spec-review"`, reviewer and review date. Main must derive it from this fresh report, not reinterpret the preserved prior FAIL or use `reviewPass:true`. Scope/roles/chains/budgets remain validated. Tests verify a valid separate test-only artifact is accepted, absent evidence or scope drift is rejected, and FAIL/boolean-only evidence is rejected. Test-only PASS fixtures were temporary, explicitly labeled non-approval, and removed automatically; no project approval JSON was fabricated by this reviewer.

Regenerate preparation with the verified wrapper and legitimate fresh review evidence before explicit execute. Compare the broadcasting snapshot below before execution; material source/scope/runtime drift requires renewed review. Existing checkpoints require reconciliation, not overwrite. Preliminary execution may proceed within the already-approved bounds without waiting for ENS hosting/twin outputs or claiming that the pending broad model rerun has passed.

## Fresh verification

**48 focused offline tests passed, zero failures**: 32 project safety regressions; 9 independent edge-case repros; 7 shared-budget/downstream-preparation regressions. None use real deployment signers or count mocks as live evidence. Canonical artifact loaders and frozen runtime identity checks ran as part of these tests; the full model suite and fork suite were not rerun.

Exact test commands (run from the reviewer's isolated working directory; targets are the actual shared source):

```sh
node --test /Users/I740422/projects/onchAIn/scripts/live-demo-coordinator.test.mjs /Users/I740422/projects/onchAIn/scripts/hedera-live-lane.test.mjs /Users/I740422/projects/onchAIn/uniswap/deploy/test/tooling.test.mjs
node --test /Users/I740422/projects/evm-risk-guard/.claude/worktrees/agent-a1573f1ada8e2541f/independent-rereview-repro.test.mjs
node --test /Users/I740422/projects/onchAIn/scripts/hcs-native-budget.test.mjs /Users/I740422/projects/onchAIn/scripts/ens-coordinated-budget.test.mjs /Users/I740422/projects/onchAIn/scripts/ens-publication.test.mjs /Users/I740422/projects/onchAIn/scripts/native-sdk.test.mjs
```

Independent repro file SHA256: `36c441928e5eae2ffb35004bdf8454d8e1079fa715758d3c5f0e9e69f3822227`. Its only writes are temporary offline fixtures; it imports the actual shared execution modules.

## Reviewed SHA256 snapshot

Paths in these tables are relative to `/Users/I740422/projects/onchAIn/`. SHA256 was computed from actual file bytes with `shasum -a 256`. Deployment artifact JSONs below additionally bind ABI, bytecode, immutable metadata and compiler-source metadata checked by the loaders. Hashing unchanged downstream modules records identity, not completion of their live stages.

### Broadcasting scripts, scope and adjacent stages

| File | SHA256 |
|---|---|
| docs/live-testnet-scope.md | 29607df1e642e5cf9ac6385ef452ed0280ccd60bcc08f8d23bba336ac91d9d39 |
| scripts/live-demo-coordinator.mjs | 483aefb43271a0510c2302b7bd15e248f23aee7082c503f44a0af55a857bd013 |
| uniswap/deploy/live-demo.mjs | e2871b7c99f178b58d8090c120597099ef9277d61ee44f4eb4b905c1002bd068 |
| hedera/deploy/live-lane.mjs | 7b985eac71cfc23aeca9780c599935e563ceecfa538cbbc9b363576f4ed46949 |
| hedera/deploy/config.mjs | 461b30617f3c7782878774d79a106fe898e446360923693a535624c133fe7a91 |
| hedera/deploy/units.mjs | 2440d57fee93e6f7bef8a645b249a9e4cd9834a99661eb3c659d5fbb6baef7d5 |
| hedera/deploy/deploy-executor.mjs | a9dc420c47c5a3dcb77a9c9aac3157606183d44d15643ab23a9ddc645c62de63 |
| hedera/deploy/execute-trade.mjs | 94cc31c02ff60cfa6bb0c4a5f877dd20c37f4b229b2de22f5c27a396e54ac7bf |
| hedera/deploy/hcs-audit.mjs | fe4efd4e8c85e5a4ed9bb1ae6b6b53c91b30715fd09eea325744da88b1c612f2 |
| hedera/deploy/preflight.mjs | 1ec85784f62e854ed66380827b9d05cb24ee9909020c116507917078e97e2c7c |
| ens/src/publish.mjs | 3f88977e9eaa5f854eaf6b197931631abacba561800745bbb54b3669bc97068d |
| ens/src/prepare-publication.mjs | 1875fb596c867a429e2cfa3fa96e20d9ebb5498078044df5fa61297704d2e9a8 |
| ens/src/directory-tools.mjs | d49abefa81a9355fda45d4b75b0241e5a7db89dcc6ed605f324ca911d3cbbc8a |
| ens/results/bytechat-admission.json | 84b44e2c2e7b2ccee24db4e8be868ef14df05e4d4ee3ddd19f9820db5c2e6fbd |

### Deployed source and canonical model inputs

| File | SHA256 |
|---|---|
| uniswap/src/GuardedSwapRouter.sol | 925aae6831e2ec5fa1a12140cc26fc70f708a96d3953b13451551efc8b4a7d15 |
| uniswap/src/RiskGuardHook.sol | 3b7619635bac7ba906c087d5b7f6c048a8223ef6d72ee091b4de25cdb84b0e84 |
| uniswap/src/LocalDemoPolicy.sol | 79a0e62fef3c31ba8718b4acdb465500078bef2c49ef63379a6a3128daa4390c |
| uniswap/src/demo/DemoToken.sol | 13b5820f9a823162d22832383e83848886fb70069c4cab42db4d9d0f2ef9e141 |
| uniswap/src/SentinelTypes.sol | 3adea1b79c8a6c410a309417f2a6785fe68bb9b9ee882e652a209230a3a40330 |
| hedera/contracts/HederaRiskExecutor.sol | b2563ade56f9cdd6784139f076c86591189bc6403ee1bed83cd4d6271566d48c |
| hedera/contracts/ExecutorTokenAssociation.sol | 9807717c16d3b6d82ba80ac38442c3de139bf2a4a43f5700084dd26d2a8119ab |
| models/risk-guard-bnn/contracts/src/SentinelBNN.sol | bea35371aee7e0a66ced33c74b2ae1c8e3d7b1977f478f8640bbcccd945cf2fa |
| models/risk-guard-bnn/contracts/src/bnn/ModelStore.sol | 01d09c7bc5989fa596424ccff9f5e67edb31565638508f4e4ac3dd64f1ff72d3 |
| models/risk-guard-bnn/contracts/src/ContextRegistry.sol | 6c7ee782bfc45cfdcb87e4a681150168f3f633d89dbe740f15a103394445597f |
| models/risk-guard-bnn/contracts/src/SentinelTypes.sol | 3adea1b79c8a6c410a309417f2a6785fe68bb9b9ee882e652a209230a3a40330 |
| models/risk-guard-bnn/model/fixtures/model-manifest.json | 848a11f8f558d6dd94f1dd48e1985dfc005246454d5bbfe2c19385eb9bd4b22d |
| models/risk-guard-bnn/model/fixtures/schema.json | 51c128a1312ff23c1dbf536dd39203f14f2c1db4e9ea52ba13478ef8d7082ff3 |
| models/risk-guard-bnn/model/fixtures/payload.bin | afd3956859d9bf0166033f524de7dddd5a2c47668c97c5ad9f71e698c4e44880 |
| models/risk-guard-bnn/model/fixtures/corpus.json | d9ee2460d961bbc6be5cddf559ecf85d92f1e7ec145843cfb5d005924fdf5367 |
| uniswap/fixtures/contexts.json | f3d4a95c1c957b5b1da3efe5c8bfa922cd768e22493814c759abb6767f982ade |
| models/risk-guard-bnn/contracts/results/local-runtime-identity.json | 2e9269ab2c1af2f6a8637b53d58b2af9a7a5f8eaf03035dd937f3700e2c25afc |

The local runtime-identity **result file** differs from the prior report snapshot; its checked inference runtime is still `0x2dbf9d8eeaef38bc4d62a579ba1a680e71b5e015d0383b3e6a26d7a4bddacc78` and data runtime is `0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0`. This is not treated as proof that the pending broad differential has completed. Canonical BNN source, schema, payload and manifest hashes above match the prior review.

### Loaded deployment artifacts and dependency locks

| File | SHA256 |
|---|---|
| models/risk-guard-bnn/contracts/build/ModelStore.json | b313f934ee1865e7da30f4d011037eb75391a9e25be3e240f899dc828ca33b32 |
| models/risk-guard-bnn/contracts/build/SentinelBNN.json | d3459146cd616d3d59691cd0b213bbb697959293381df6e0aaf170afa3315f51 |
| models/risk-guard-bnn/contracts/build/ContextRegistry.json | e535c6384bf1ac395c893c72fb20e661570c6d313075de800a7400f841c2f55d |
| uniswap/out/DemoToken.sol/DemoToken.json | a373fbf175d70c9a55f19f046f215d7eed0a2d59719c8b832becbd6c4edf0140 |
| uniswap/out/LocalDemoPolicy.sol/LocalDemoPolicy.json | 2f23298e3977aa93c3de43800d5d43afca4373801cc95169c0cd45840967d21b |
| uniswap/out/GuardedSwapRouter.sol/GuardedSwapRouter.json | 01e9a4fdc9311930f1412e2da0f61766dda0d6bfa881602c9572b771c4f9eb77 |
| uniswap/out/RiskGuardHook.sol/RiskGuardHook.json | c2c4bae4e4526c06ba0911516d129711cd2ac5a9fd08399b4dc9ec52b6b0bd58 |
| hedera/build/HederaRiskExecutor.json | 165653b6c271717a3546cf50d93886983ede8cae4216bfd618aeba4625a538c3 |
| hedera/build/LocalDemoPolicy.json | c40227916ca436da0c695dc6917e91e3cc37b593ed55e8a1ba306337eabe8e98 |
| models/risk-guard-bnn/contracts/package-lock.json | a9c9ec5e270b54e4420529e69cfed8ccd6679825b8cda5d34e5a9d18661b3040 |
| hedera/deploy/package-lock.json | eaaa6e834c4dba027175043b3105d506466efb32ab25de14ca29bee0250d389e |
| ens/package-lock.json | 81032c577fd3314d2374b0706e6ac090e1b21fe85589e0f7caf68b5acec85ae4 |

### Focused tests

| File | SHA256 |
|---|---|
| scripts/live-demo-coordinator.test.mjs | ed0178da3335204c51834c3cae4635527b54ecd74bfb3804c70898b8fbadaaf3 |
| scripts/hedera-live-lane.test.mjs | c93d87821b16cc8e6469ffd05d54fe1c10780d24a1b0e7a16014f1f9cfc99bd8 |
| uniswap/deploy/test/tooling.test.mjs | 8cb625efc753cbc8d3f3788aa731ee009611c154ab7bd604174a34414946b97e |
| scripts/hcs-native-budget.test.mjs | d67e0870a3b2a5c6b1328cc62bd34c7b3394781653cdd8d1283f1a871fdad3a1 |
| scripts/ens-coordinated-budget.test.mjs | 9a4c88db94c42c2f55b2a6f8429cb0d9d81e75baf2d670b205b54f4a7400dc31 |
| scripts/ens-publication.test.mjs | 0368a97546b0013b09ac1e00979fbc1fc9ec87ad4399e9e65b8f289181ad78f3 |
| scripts/native-sdk.test.mjs | 67e374bbd1c852f7ff3c3e85816475a42479416a05a01ce23324dd8881773201 |
