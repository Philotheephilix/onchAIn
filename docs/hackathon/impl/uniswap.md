# Uniswap LP Risk Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` only after the spec/design gates pass. Steps use checkboxes. This document is a **plan only**, not permission to install, deploy, spend, commit, or submit forms.

**Goal:** Demonstrate an opt-in, liquid Uniswap v4 pool on Ethereum Sepolia whose synchronous `beforeSwap` calls the frozen local BNN, permits an admitted safe swap, and atomically rejects admitted risk/defer swaps.

**Architecture:** An OpenZeppelin `BaseHook` protects one pool through one authenticated exact-input router. Immutable admitted synthetic contexts bind the real actor and swap parameters; a local policy read interface supplies fresh cutoffs/blocklist state. The BNN/model spine is shared with Hedera, but LayerZero policy delivery and HCS publication remain asynchronous integrations owned by their respective slices, never a cross-chain call during a swap.

**Tech Stack:** Solidity 0.8.30/Cancun, pinned Foundry, OpenZeppelin Uniswap Hooks, Uniswap v4 core/periphery/Permit2, adapted `uniswapfoundation/v4-template`, existing Python encoder/exporter and integer Solidity BNN library. Official source revisions are recorded below.

**Spec:** `[evm-risk-guard]/docs/hackathon/03-spec.md`, especially §§4–5, 7 and U1–U6; architecture `[evm-risk-guard]/docs/hackathon/01-architecture.md`; strategy `[evm-risk-guard]/docs/hackathon/BRIEF.md`. All five `[evm-risk-guard]/docs/hackathon/research/` notes were read in full. This plan does not change those documents or claim their pending review/approval gates passed.

> **⚠ Shared-contract reconciliation (authoritative):** For all SHARED contracts — `SentinelBNN.sol`, `ContextRegistry.sol`, `SentinelTypes.sol`, and the `ISentinel*` interfaces — ownership, canonical names, location, and the policy/OApp constructor-cycle are defined in [`00-shared-contracts.md`](./00-shared-contracts.md), which **overrides any divergent statement in this plan** (resolves impl-review M1/M2/M3). In particular: the **core/shared-spine slice owns and creates** these shared contracts under `smollm-onchain/contracts/` — this Uniswap slice **imports** them, it does not create them. Use canonical names **`ISentinelPolicy`** (not `IRiskPolicy`) and **`ISentinelContextRegistry`** (not `IContextRegistry`). The hook reads policy via `ISentinelPolicy` with the policy contract (`LocalDemoPolicy` for the core build) deployed **before** the hook is mined — so there is **no constructor cycle** for the prize-critical path; the LayerZero evidence reverse-leg is a severable stretch.

## Global Constraints

- Synthetic-only admitted context protection; never advertise authenticated live USD/history, trained toxic-flow accuracy, a calibrated probability, or chain-wide censorship.
- Frozen artifact canonical SHA-256 `c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`; architecture `192→256→96→1`; `score<=488` allow, `score>=552` risk, otherwise defer. Effective policy may only tighten allow to `0…488`.
- BNN payload **9,938 bytes**, STOP-prefixed data runtime **9,939 bytes**; exact source bytes, little-endian words/thresholds, low-32-bit output padding mask. Full model/schema/data/inference identities remain distinct.
- Compile BNN once for both networks; constructor-written chain-local pointer storage, no varying immutables, proxy, owner/model setter or chain-state input in `evaluate`. Preserve existing experiments/untracked files.
- One static-fee pool: `fee=3000`, `tickSpacing=60`, sorted non-native standard ERC20 currencies, equal 18 decimals, starting `sqrtPriceX96=2**96`. These are **project choices**, not mandated v4 fee/spacing pairs ([PoolKey](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/types/PoolKey.sol), [create-pool guide](https://developers.uniswap.org/llms.mdx/docs/protocols/v4/guides/create-pool)).
- Enable only `beforeSwap`; no custom deltas, dynamic fees, exact output, multihop, generic multicall, native currency, fee-on-transfer or arbitrary recipient in the guarded swap adapter.
- Runtime **≤24,576 bytes**; no enlarged Anvil code-size setting as deployment evidence ([EIP-170](https://eips.ethereum.org/EIPS/eip-170)). Shared Hedera work retains the spec's **10,000,000 target** and active **15,000,000 cap** distinction; this slice does not claim measured gas ([Hedera gas](https://docs.hedera.com/evm/development/gas-fees)).
- Separate Fable spec-review PASS and human design/budget approval precede product work; Sonnet implementation, separate Sonnet review PASS and local verification PASS precede completion. Commits/broadcasts/form submissions require explicit user authorization. Do not copy historic keys/accounts/caps.

## Review Focus

1. Router impersonation, callback spoofing, forwarding contracts and reentrancy: actor must be the authenticated router caller, never `tx.origin` or hookData identity. Task 3 tests this.
2. Consumed/revoked/expired context, wrong chain/amount/minimum/direction/pool/model/schema: fail closed without changing balances or consuming nonce. Tasks 2–3 test this.
3. Boundary scores, missing/stale/paused policy and tightening: defer/risk deny; blocklist affects enforcement, not the underlying score. Tasks 2–3 test this.
4. Partial input fill, signed balance-delta confusion, false ERC20 returns and unclosed flash balances: revert rather than count an incomplete or unfunded swap. Task 3 tests this.
5. Reverting hook evidence and replayed demo context: no durable denial event; policy-change proof uses a fresh equivalent context, not an already consumed one. Tasks 3–5 test this.

---

## 1. Research ledger and corrections

Live primary-doc/source checks performed **2026-12-05**. Google and Bing search discovery were attempted with generic Uniswap queries; Google was inaccessible and Bing produced no relevant official result. There is no dedicated WebSearch tool in this environment. **Do not claim a successful search or cite those results**; factual evidence below comes from fetched official docs and exact Git revisions. If a successful search pass is a hard acceptance requirement, that remains open rather than fabricated.

| Issue | Verified decision / correction |
|---|---|
| OpenZeppelin release label | The local note calls v1.3.0 latest. `refs/tags/v1.3.0` was absent and that raw URL returned 404. Verified current commit **`b5f10574f943911635754dd76ed6ce95858b7d93`** is the peeled `v1.3.0-rc.0` tag; its BaseHook comment says last updated v1.3.0, not a stable release proof. Pin the SHA, explicitly disclose RC status ([BaseHook](https://github.com/OpenZeppelin/uniswap-hooks/blob/b5f10574f943911635754dd76ed6ce95858b7d93/src/base/BaseHook.sol)). |
| HookMiner path | Current upstream main `src/utils/HookMiner.sol` returned 404, but OZ's pinned periphery **`7ebd04b161745b75ed0c24ba2df3bc7c25f65606`** has it. Resolve with that graph, not a guessed remapping/copy ([verified miner](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/utils/HookMiner.sol)). |
| Template inheritance/remapping | Template **`1fbf95547791f0821a170b88c750cb2e04e6818b`** imports OZ BaseHook, but pins older OZ `e59fe72…` and maps the package root, so its import contains `/src/`. This plan maps directly to `src/` and imports `@openzeppelin/uniswap-hooks/base/BaseHook.sol`; deliberately update both together ([Counter](https://github.com/uniswapfoundation/v4-template/blob/1fbf95547791f0821a170b88c750cb2e04e6818b/src/Counter.sol), [remappings](https://github.com/uniswapfoundation/v4-template/blob/1fbf95547791f0821a170b88c750cb2e04e6818b/remappings.txt)). |
| Pool initialization example | Template/research encodes a third `hookData` argument to PositionManager `initializePool`. The verified interface takes **only `(PoolKey,uint160)`**. Do not copy the extra argument ([IPoolInitializer_v4](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/interfaces/IPoolInitializer_v4.sol)). |
| Sender/error/accounting | Hook sender is the actual `PoolManager.swap` caller/router. The outer error is `WrappedError(address,bytes4,bytes,bytes)` with `HookCallFailed.selector` in details, not necessarily top-level `RiskDenied`. Caller delta **negative = input debt**, positive = output credit; settle negative debt and take positive credit ([Hooks](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/libraries/Hooks.sol), [CustomRevert](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/libraries/CustomRevert.sol), [DeltaResolver](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/base/DeltaResolver.sol)). |
| Submission requirements | FEEDBACK/form/README requirements originate in the brief's pasted prize rules, not independently confirmed ETHGlobal eligibility. Official feedback form was fetched; it asks personal/contact fields and terms. A dedicated FEEDBACK.md URL field was not visible in fetched content: include its URL explicitly in project description/additional feedback and inspect the live form before authorized submission ([form](https://developers.uniswap.org/hackathon-feedback)). |

### Exact dependency candidate, to compile/fork-verify before acceptance

Start from the pinned template, replace its OZ gitlink with the pinned candidate, preserve only scaffolding/helpers needed for this slice. Use one canonical core mapping rather than the nested duplicate periphery copy.

- Template `uniswapfoundation/v4-template@1fbf95547791f0821a170b88c750cb2e04e6818b` ([source](https://github.com/uniswapfoundation/v4-template/tree/1fbf95547791f0821a170b88c750cb2e04e6818b)).
- OZ `OpenZeppelin/uniswap-hooks@b5f10574f943911635754dd76ed6ce95858b7d93`; its gitlinks select core **`d153b048868a60c2403a3ef5b2301bb247884d46`**, periphery **`7ebd04b161745b75ed0c24ba2df3bc7c25f65606`**, OZ Contracts **`fcbae5394ae8ad52d8e580a3477db99814b9d565`** ([pinned lib graph](https://github.com/OpenZeppelin/uniswap-hooks/tree/b5f10574f943911635754dd76ed6ce95858b7d93/lib)).
- Periphery's Permit2 gitlink **`cc56ad0f3439c502c246fc5cfcc3db92bb8b7219`** ([graph](https://github.com/Uniswap/v4-periphery/tree/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/lib)); template forge-std **`8bbcf6e3f8f62f419e5429a0bd89331c85c37824`**. Hookmate need not remain a runtime dependency; our authenticated router replaces its demo swap helper.
- Pin a stable Foundry binary/release and record `forge --version`/`cast --version`; **no version was verified or installed in this step**. Choose Solidity **0.8.30**, Cancun, optimizer=true/runs=200, via_ir=false, bytecode_hash=none; these are explicit project settings compatible with existing `^0.8.30` BNN and OZ `^0.8.26` pragmas, not a completed compile ([template config](https://github.com/uniswapfoundation/v4-template/blob/1fbf95547791f0821a170b88c750cb2e04e6818b/foundry.toml), [OZ config](https://github.com/OpenZeppelin/uniswap-hooks/blob/b5f10574f943911635754dd76ed6ce95858b7d93/foundry.toml)). Disable template `ffi=true` unless a reviewed test actually needs it; grant read access to frozen fixtures and write access only to slice results.

Proposed `[evm-risk-guard]/uniswap-v4/remappings.txt`:

```text
forge-std/=lib/forge-std/src/
@openzeppelin/uniswap-hooks/=lib/uniswap-hooks/src/
@uniswap/v4-core/=lib/uniswap-hooks/lib/v4-core/
@uniswap/v4-periphery/=lib/uniswap-hooks/lib/v4-periphery/
@openzeppelin/contracts/=lib/uniswap-hooks/lib/openzeppelin-contracts/contracts/
permit2/=lib/uniswap-hooks/lib/v4-periphery/lib/permit2/
```

### Ethereum Sepolia verified infrastructure

Official deployment listing re-fetched, including its `llms.mdx` redirect ([deployment table](https://developers.uniswap.org/llms.mdx/docs/protocols/v4/deployments)). Read-only `eth_getCode` through `https://ethereum-sepolia-rpc.publicnode.com` returned the lengths below. **Latest-block presence is not a pinned historical proof, ABI verification or deployment success**; repeat at a captured block and chain ID in Task 4.

| Dependency | Exact address | Observed code bytes |
|---|---|---:|
| PoolManager | `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543` | 24,009 |
| PositionManager | `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4` | 23,877 |
| StateView | `0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c` | 3,531 |
| Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` | 9,152 |
| CREATE2 deployer proxy | `0x4e59b44847b379578588920cA78FbF26c0B4956C` | 69 |

Chain **11155111**. The factory is sourced separately from [HookMiner NatSpec](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/utils/HookMiner.sol), not the v4 deployment table. BNN, data store, contexts, policy, hook, router, tokens and LP NFT **have no verified deployed project addresses yet**. Record actual values only after receipts; no template Anvil addresses or synthetic `0x…01/04` as real tokens. Unichain Sepolia is not this slice's target.

## 2. File ownership map

All paths below are absolute and **proposed**, except marked existing. No product files are created by this planning step.

| Path | Responsibility / owner |
|---|---|
| `[evm-risk-guard]/solidity/contracts/BinaryInference64.sol` (existing) | Reuse pure `forward(uint64[],bytes)` implementation; do not replace already implemented integer math. |
| `[evm-risk-guard]/solidity/tools/export_solidity_v1.py` and `/solidity/fixtures/v1-{payload.bin,manifest.json,golden.json}` (existing under repo root) | Reuse strict export and golden traces. Existing governance wrapper `/solidity/contracts/RiskGuardV1.sol` is **not** the spec's frozen packed `evaluate` ABI: it has active-model and pause controls plus raw synthetic-token encoding. Do not call its mutable convenience `predict` from the hook. |
| `[evm-risk-guard]/smollm-onchain/contracts/SentinelBNN.sol` | Shared-spine owner creates frozen storage-pointer wrapper; import existing BinaryInference64, validate STOP length/hash/thresholds/padding. Reuse loader pattern from existing ByteChatV20 lines 93–145, not its transformer header or three-chunk sizing. |
| `[evm-risk-guard]/smollm-onchain/contracts/{SentinelTypes.sol,ContextRegistry.sol}` and `/interfaces/{ISentinelBNN.sol,IContextRegistry.sol,IRiskPolicy.sol}` beneath that contracts directory | Shared-spine owner defines exactly spec §5 Context/types/admission/policy-read ABI. Agree ownership and names before separate workers touch them. |
| `[evm-risk-guard]/uniswap-v4/{foundry.toml,remappings.txt,dependencies.lock.json}` | Isolated pinned template-derived build, artifact/compiler hashes and exact revision lock. |
| `[evm-risk-guard]/uniswap-v4/src/{RiskGuardHook.sol,GuardedSwapRouter.sol,LocalDemoPolicy.sol}` | Hook + single-pool router; local-only bootstrap policy implementation. No production/local policy backdoor posing as LZ mirror. |
| `[evm-risk-guard]/uniswap-v4/src/demo/DemoToken.sol` | Two project ERC20s, 18 decimals, fixed constructor supply to deployer; no public mint or transfer tax. |
| `[evm-risk-guard]/uniswap-v4/tools/build_uniswap_fixtures.py` and `/fixtures/{contexts.json,semantic-map.json}` | Reuse Python strict encoder/exporter; authentic same-category safe/risk/defer corpus; schema mapping and explicit integer strings. |
| `[evm-risk-guard]/uniswap-v4/test/{DependencySmoke.t.sol,SentinelSpine.t.sol,ContextPolicy.t.sol,RiskGuardHook.t.sol,GuardedSwapRouter.t.sol,SepoliaFork.t.sol}` | Compile/permission/math/admission/accounting/fork tests; fork calls actual listed dependencies. |
| `[evm-risk-guard]/uniswap-v4/script/{00_DeployTokens.s.sol,01_DeployGuard.s.sol,02_CreatePoolAndAddLiquidity.s.sol,03_RegisterContexts.s.sol}` | Explicit-chain dry-run-first deployment/setup, separate token bootstrap before shared schema freezing, full hook constructor salt mining. |
| `[evm-risk-guard]/uniswap-v4/script/base/SentinelConfig.sol` | Manifest/env reads and assertions; no private keys or hardcoded Sentinel address placeholders. |
| `[evm-risk-guard]/uniswap-v4/tools/{demo.mjs,verify.mjs,check_submission.mjs}` and `/package.json`, `/package-lock.json` | Proposed ethers **6.13.5**, matching existing `/solidity/package.json`; dry-run/preflight, bounded intentional failed swap, receipt/ABI/error decoding and source-line checks. No new frontend. |
| `[evm-risk-guard]/uniswap-v4/results/{sepolia-deployment.json,swap-evidence.json,verification.json,submission-check.json}` | Future generated evidence only; explicit `network`, block/tx identities, measured gas, synthetic scope. Never secrets. |
| `[evm-risk-guard]/{README.md,FEEDBACK.md,LICENSE}` | Root submission artifacts. Currently README/FEEDBACK/license were not found; create during approved implementation, not now. Use user-approved open-source license, preserve third-party licenses. |

`SepoliaPolicyOApp`, evidence dispatch and HCS relay files are owned by the LayerZero/Hedera plans. This slice consumes `IRiskPolicy`; shared deployment manifest names must be reconciled before code. The live ENS app consumes the finalized configuration from records, never a hardcoded app fallback manifest ([ENS app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers)).

## 3. Exact interfaces

### External v4 / OZ (do not redesign)

Import `BaseHook` through the remapping above; types `PoolKey`, `SwapParams` from `v4-core/src/types/PoolOperation.sol`, `BeforeSwapDelta`, `BeforeSwapDeltaLibrary`, `Hooks`, `IHooks`, `IPoolManager` from their pinned sources ([BaseHook](https://github.com/OpenZeppelin/uniswap-hooks/blob/b5f10574f943911635754dd76ed6ce95858b7d93/src/base/BaseHook.sol), [IHooks](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/interfaces/IHooks.sol)).

```solidity
// Inherited external entry point, onlyPoolManager; override the internal one.
function beforeSwap(address sender, PoolKey calldata key,
    SwapParams calldata params, bytes calldata hookData)
    external returns (bytes4, BeforeSwapDelta, uint24);
function _beforeSwap(address sender, PoolKey calldata key,
    SwapParams calldata params, bytes calldata hookData)
    internal override returns (bytes4, BeforeSwapDelta, uint24);
function getHookPermissions() public pure override
    returns (Hooks.Permissions memory);
```

Only `permissions.beforeSwap=true`, every other field false; flags **`uint160(Hooks.BEFORE_SWAP_FLAG)`**; mined address **`(uint160(hook)&0x3fff)==0x80`**. Return **`(IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0)`** on allow ([Hooks](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/libraries/Hooks.sol), [delta](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/types/BeforeSwapDelta.sol)). `SwapParams={bool zeroForOne,int256 amountSpecified,uint160 sqrtPriceLimitX96}`; negative amountSpecified is exact input ([PoolOperation](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/types/PoolOperation.sol)).

```solidity
function unlock(bytes calldata data) external returns (bytes memory);
function initialize(PoolKey memory key, uint160 sqrtPriceX96) external returns (int24 tick);
function swap(PoolKey memory key, SwapParams memory params, bytes calldata hookData)
    external returns (BalanceDelta swapDelta);
function sync(Currency currency) external;
function settle() external payable returns (uint256 paid);
function take(Currency currency, address to, uint256 amount) external;
function unlockCallback(bytes calldata data) external returns (bytes memory);
```

Sources [IPoolManager](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/interfaces/IPoolManager.sol), [IUnlockCallback](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/interfaces/callback/IUnlockCallback.sol). No bare EOA `swap`: use unlock + authenticated callback; all deltas close before unlock returns. ERC20 settlement order **sync → safeTransferFrom(actor,PoolManager,debt) → settle**, then **take(output,actor,credit)** ([DeltaResolver](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/base/DeltaResolver.sol), [ERC-20](https://eips.ethereum.org/EIPS/eip-20)).

### Proposed Sentinel ABI (project-owned, not vendor signatures)

Shared BNN constructor `(address dataContract,bytes32 expectedDataRuntimeHash,bytes32 artifactSha256,bytes32 schemaHash)`; `evaluate(uint64[3] calldata) external view returns(int32 margin,uint16 score)`; getters `modelHash()`, `schemaHash()`, `dataContract()`, `dataRuntimeHash()` as spec §4.2. Solidity tuple encoding follows the [official ABI](https://docs.soliditylang.org/en/latest/abi-spec.html).

Shared `Context` field order must be exactly: `uint256 chainId,address actor,address adapter,bytes32 venueId,bool zeroForOne,uint256 amountIn,uint256 minAmountOut,uint64 expiresAt,uint64 nonce,uint64[3] words,bytes32 modelHash,bytes32 schemaHash`. Registry methods `register(Context calldata) returns(bytes32)`, `getContext(bytes32) view returns(Context memory)`, `revoked(bytes32) view returns(bool)`, `consumed(bytes32) view returns(bool)`, `revoke(bytes32)`, `consume(bytes32)`; IDs `keccak256(abi.encode("SENTINEL_CONTEXT_V1",ctx))`. Register/revoke only publisher; consume only configured adapter. Unknown ID must reject, not be interpreted as an empty allow context.

Policy `policyState() view returns(uint64 version,uint64 validUntil,uint16 allowCutoff,bytes32 modelHash,bytes32 schemaHash)` and `isBlocked(uint256 targetChainId,uint8 subjectType,bytes32 subjectId) view returns(bool)`; subject type 1 actor padded to bytes32, 2 venue pool ID. Default version0 denies. LocalDemoPolicy constructor binds publisher/model/schema; proposed `installLocalPolicy(uint64 version,uint64 validUntil,uint16 allowCutoff,bytes32[] calldata actors,bytes32[] calldata venues)` only publisher, increasing versions, complete replacement, ≤64 total unique entries. Proposed `setPaused(bool)` only publisher: while paused, `policyState` returns version0 so the existing read ABI denies. This is explicitly **local_core**; LZ mode deploys a different OApp policy instance, never relabels this setter as delivery.

Hook proposed constructor, with **all parameters included in mining**:

```solidity
constructor(IPoolManager manager, ISentinelBNN bnn, IContextRegistry registry,
    IRiskPolicy policy, address authorizedRouter,
    Currency currency0, Currency currency1, uint24 fee, int24 tickSpacing);
error RiskDenied(bytes32 contextId, bytes32 inputHash, bytes32 modelHash,
    uint16 score, uint64 policyVersion);
```

Proposed router constructor `constructor(IPoolManager manager,ISentinelBNN bnn,IContextRegistry registry,address deploymentOwner,Currency currency0,Currency currency1,uint24 fee,int24 tickSpacing)` starts disabled. `bindHook(address)` only deployment owner, exactly once, checks manager/flags/config; no mutable routing after binding. `swapExactInput(bytes32 contextId,uint160 sqrtPriceLimitX96) external returns(uint256 amountOut)`, `activeActor() view returns(address)`, `activeContext() view returns(bytes32)`, inherited callback above. Hook computes its poolId with its actual address; router derives the same PoolKey after bind. Do not supply a self-address as a hook constructor parameter: it would make CREATE2 initcode/address circular.

Proposed evidence integration decision, to reconcile with the LZ owner before coding: `getEvidence(bytes32 evidenceId) external view returns(EvaluationEvidence memory)` and `allowedEvidenceId(bytes32 contextId) external view returns(bytes32)` on RiskGuardHook, with unknown IDs rejected. Use exactly spec §7.3 struct field order. Proposed evidence ID is `keccak256(abi.encode("SENTINEL_EVIDENCE_V1",contextId,inputHash,modelHash,schemaHash,policyVersion,actor,margin,score,uint8(1),uint8(1),bytes32(0)))`; fill `status=1`, `provenance=1`, `sourceTxHash=0` because the hook cannot know its own transaction hash. A consumed context has only one successful allowed evaluation. Its hash/getter schema is **project-owned**, not a vendor ABI; LZ dispatch reads saved evidence, never caller scores. InputHash=`keccak256(abi.encode(words))` (96-byte ABI array, not LE payload). Evidence survives only a successful outer transaction. Denied attempt capture belongs in `demo.mjs`; no denied hook event or LZ send survives revert ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)).

Other proposed constructor decisions: `LocalDemoPolicy(address publisher,bytes32 modelHash,bytes32 schemaHash)`; `DemoToken(string name,string symbol,uint256 initialSupply,address recipient)` mints only the constructor supply and uses standard 18-decimal OZ ERC20. Exact shared ContextRegistry constructor/venue authorization stays with the shared-spine plan and must be agreed before this slice builds.

## 4. Ordered build tasks

Commands below are **future implementation verification**, not executed outcomes. Use absolute roots or CLI root/prefix options. No `--broadcast` appears in default paths. Package/Git setup must preserve repository history, avoid nested `.git`, pin submodules/lockfiles without automatic commits, and not run arbitrary downloaded template scripts before inspection.

### Task 1 — Dependency/import smoke test and faithful BNN fixtures

**Files:** workspace config/lockfiles; `test/DependencySmoke.t.sol`, `test/SentinelSpine.t.sol`; `tools/build_uniswap_fixtures.py`; shared BNN files by shared-spine owner.

- [ ] Write the dependency test importing pinned OZ BaseHook, PoolOperation SwapParams, HookMiner from **src/utils**, PoolManager, PositionManager interfaces, StateView and Permit2. Assert one mined beforeSwap-only hook deploys with constructor validation; ordinary wrong-address deployment fails. No test-only override that skips BaseHook permission validation counts as production proof.
- [ ] Set up the template-derived workspace and pins; prove `forge build --root [evm-risk-guard]/uniswap-v4 --sizes` and `forge test --root [evm-risk-guard]/uniswap-v4 --match-contract DependencySmoke -vvv` succeed. Record compiler/revisions; if the graph fails, stop and revise/pin/re-review, never silently mix main branches.
- [ ] Consume shared-spine BNN after its review gate. Reuse `BinaryInference64.forward` and exporter, not the mutable RiskGuardV1 wrapper. Fail constructor tests for malformed STOP length/hash/thresholds/output padding; compare ≥1,000 seeded vectors and golden hidden traces with Python. Recompute digest and byte-exact export; test BNN runtime equality using two differing data-store addresses.
- [ ] Build fixtures with a proposed CLI `python3 -I [evm-risk-guard]/uniswap-v4/tools/build_uniswap_fixtures.py --semantic-map [evm-risk-guard]/uniswap-v4/fixtures/semantic-map.json --output [evm-risk-guard]/uniswap-v4/fixtures/contexts.json`. It uses existing strict loader/encoder and computes scores, never hardcodes a score response. Explicitly add repo root to imports as existing exporter does. No payload/artifact mutation.

**Authentic same-pair fixtures verified during planning:** existing golden vector **7** (category2, synthetic pair TOKENS[0]/TOKENS[3]) has words `[0x3007f00ff03ff,0xf0fff00ff001f,0x403ff000701ff]`, margin **−52**, score **304**. Golden vector **1**, same category/pair, has `[0x1003f7fff0007,0x301ff003f0007,0x4007f0001003f]`, margin **94**, score **888**. They can target the same real demo pool via a disclosed mapping, unlike unrelated-category examples. Existing `/solidity/fixtures/v1-golden.json` is the authoritative full raw input.

A valid defer fixture was found through Python source inference (seed20261205, attempt33), not a fabricated model response:

```json
{"account_age_days":512,"tx_amount_usd":128,"historical_avg_usd":64,"tx_count_24h":3,"tx_count_30d":5,"historical_total_usd_24h":200,"balance_usd_before":256,"unique_recipients_30d":2,"recipient_age_days":256,"prior_pair_count_30d":5,"minutes_since_last_tx":64,"token_in":"0x0000000000000000000000000000000000000001","token_out":"0x0000000000000000000000000000000000000004"}
```

Packed decimal words `[844970407691263,846619675131911,1126445368148479]`, margin **2**, score **520**. New fixture tests must re-derive them. Mapping means these frozen semantic categories encompass verified project tokens on both chains; it does **not** turn synthetic USD into a real quote. Freeze schema only after both chain mappings are available; unverified Hedera token addresses cannot be invented to unblock Sepolia deployment. Local-only mapping evidence is labeled provisional and not the dual-chain final schema.

**Verify:** `forge test --root [evm-risk-guard]/uniswap-v4 --match-contract SentinelSpine -vvv`; existing exporter checks `[evm-risk-guard]/.venv/bin/python -B -I -m pytest [evm-risk-guard]/solidity/tests/test_solidity_export_v1.py -q --no-header -p no:cacheprovider` using the approved existing test environment. Expected exact identities/lengths and three scores. Do not claim existing full test suites were run by this planning step.

### Task 2 — Admitted contexts and fresh read-only policy

**Files:** shared `ContextRegistry`, shared interfaces/types, `src/LocalDemoPolicy.sol`, `test/ContextPolicy.t.sol`.

- [ ] Write failing tests for authorized registration/adapter-only consume and immutable payload, wrong actor/adapter/chain/venue/model/schema/amount/minimum, malformed/unknown context, zero/future/past expiry, duplicate nonce, revoke and consumed replay. Registry is admission, not the score source.
- [ ] Implement the exact spec Context ABI; local policy implements §3 ABI, cutoff0…488, version monotonicity, full replacement, subject domains and publisher-only pause/install. Hook sees version0 when paused. Reject expired/absent policy; no public policy update.
- [ ] Run `forge test --root [evm-risk-guard]/uniswap-v4 --match-contract ContextPolicy -vvv`; assert 488 accepted as max allowed policy cutoff, 489 rejected; policy change does not change `BNN.evaluate(words)`. Prove replacement clears old blocks and actor/venue on wrong chain does not collide.

**Deliverable:** reviewable shared context enforcement + explicit local_core policy. LZ mirror replacement uses the same read ABI and requires its own real delivery gate.

### Task 3 — Atomic hook and guarded router against a real local v4 pool

**Files:** `src/RiskGuardHook.sol`, `src/GuardedSwapRouter.sol`, `src/demo/DemoToken.sol`, hook/router tests.

- [ ] Write failing integration tests with pinned local PoolManager, actual liquidity and mined hook. Verify exactly one hook flag, onlyPoolManager entry, unauthorized callback/sender/router/pool, 31B/33B hookData, mismatched active context, forged forwarding actor, reentrant token callback, wrong chain/nonce/schema and expiry negatives. Test router cannot bind twice or operate before bind.
- [ ] Implement `_beforeSwap`: validate actual sender=authorizedRouter, exactly32B context ID and matching activeActor/activeContext; check registered immutable context against PoolKey/direction/**negative exact input**/amount and identities; verify fresh policy/blocklist; call local `bnn.evaluate(ctx.words)`; deny score>cutoff, risk/defer both; return correct no-delta/no-fee tuple on allow.
- [ ] Implement non-reentrant router: bounded positive amount convertible to signed input delta (restrict **≤type(int128).max**); actor=msg.sender=context.actor, matching adapter; set active state; atomically consume before manager unlock; callback only manager and only while active. Restrict price to strict TickMath bounds with correct direction; construct `amountSpecified=-int256(amountIn)`; invoke manager.swap with `abi.encode(contextId)`. Extract signed deltas, require input debt exactly equals intended amount (**reject partial fills**), positive output≥minAmountOut>0; sync/pay/settle debt and take output only to actor; clear active state after successful unlock. Any failure rolls back consume/active state and transfers ([TickMath](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/libraries/TickMath.sol), [delta accounting](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/base/DeltaResolver.sol)).
- [ ] Add false-return ERC20, allowance failure, tight price partial fill, excessive minOut, price wrong-direction, pool-liquidity exhaustion, nonzero final delta, output recipient substitution and reentrancy tests. Standard DemoToken is the only live pool asset type; mocks exercise safe failure, not an unsupported-token feature claim.
- [ ] Real BNN tests assert safe304 passes, risk888/defer520 revert. Unit mock tests pin scores488/489/551/552/0/1000 and effective tightened threshold; mocks never replace real model in live evidence. Decode outer WrappedError to nested RiskDenied with input/model/context/score/policyVersion.
- [ ] Snapshot actor input/output, PoolManager token balances, pool slot0/liquidity/fee growth, context consumed flag, active state and evidence before failed swap. Assert equality after failure and no durable denial log; allow makes positive output and consumed=true. Test both zeroForOne directions with separate contexts and actual actor-funded debt.
- [ ] Run `forge test --root [evm-risk-guard]/uniswap-v4 --match-contract 'RiskGuardHook|GuardedSwapRouter' -vvv` then all tests and `--gas-report`; `forge build --root [evm-risk-guard]/uniswap-v4 --sizes`. Record actual local gas, never infer gas from 1,154 operations. Separate Sonnet review and verification must pass before deployment tasks.

### Task 4 — Sepolia deployment, pool initialization and real liquidity

**Files:** four scripts/config, `test/SepoliaFork.t.sol`, deployment manifest, tools/verify.mjs.

- [ ] Preflight capture block number/hash/chain: `cast chain-id --rpc-url "$SEPOLIA_RPC_URL"` must be11155111; `cast block-number --rpc-url "$SEPOLIA_RPC_URL"`; `cast code "$POOL_MANAGER" --block "$SEPOLIA_BLOCK" --rpc-url "$SEPOLIA_RPC_URL"` and same for PositionManager/StateView/Permit2/factory must be nonempty. Record code keccak and official address provenance. Verify actual deployment ABI via fork, not code presence alone.
- [ ] Fork test with pinned block: `forge test --root [evm-risk-guard]/uniswap-v4 --match-contract SepoliaFork --fork-url "$SEPOLIA_RPC_URL" --fork-block-number "$SEPOLIA_BLOCK" -vvv`. Deploy own hook/router/tokens on fork, initialize pool, mint through **actual deployed PositionManager**, swap real BNN safe/risk/defer; exercise exact callback/error/settlement behavior. Fork evidence is labeled fork, not Sepolia execution.
- [ ] Token bootstrap: dry-run `forge script --root [evm-risk-guard]/uniswap-v4 script/00_DeployTokens.s.sol --rpc-url "$SEPOLIA_RPC_URL" --account "$SEPOLIA_KEYSTORE"`. Only after explicit budget/broadcast approval add `--broadcast --verify --etherscan-api-key "$ETHERSCAN_API_KEY"` ([Foundry deployment](https://getfoundry.sh/forge/deploying)). Capture two actual token addresses/18 decimals/supply/code/receipts. No secrets in manifest. Final shared semantic map/schema requires approved actual Hedera mapping before final BNN deployment.
- [ ] Deploy frozen data/BNN (or consume shared manifest after verifying hashes), ContextRegistry, mode-specific policy, disabled router, then hook; call bindHook once. `01_DeployGuard.s.sol` uses `HookMiner.find(actualFactory,BEFORE_SWAP_FLAG,type(RiskGuardHook).creationCode,abi.encode(ALL constructor values))`; verifies predicted address, salt, no pre-existing code, complete initcode hash, actual deployed permissions and PoolKey ID. Compile settings/constructor changes require **re-mining**. Dry-run uses the real deployment sequence; script must not mine against its own address then broadcast via proxy ([miner](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/utils/HookMiner.sol), [template deployment](https://github.com/uniswapfoundation/v4-template/blob/1fbf95547791f0821a170b88c750cb2e04e6818b/script/00_DeployHook.s.sol)).
- [ ] Initialize and fund in `02_CreatePoolAndAddLiquidity.s.sol`: sorted currencies, fee3000, spacing60, this hook, sqrtPrice2**96. Tick range **−600 to600** (project choice, divisible60, straddles tick0). Compute liquidity from approved amount0/1 caps using `LiquidityAmounts.getLiquidityForAmounts` (never treat token amounts as liquidity units); verify in-range liquidity>0 ([LiquidityAmounts](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/test/utils/LiquidityAmounts.sol)).
- [ ] Fund PositionManager through capped ERC20→Permit2 approval, then Permit2 `approve(token,positionManager,uint160 cap,uint48 expiry)` (no blanket max). Encode `Actions.MINT_POSITION` then `Actions.SETTLE_PAIR`; mint tuple `(poolKey,tickLower,tickUpper,liquidity,amount0Max,amount1Max,LPRecipient,emptyHookData)`, settle tuple `(currency0,currency1)`. `multicall` init element is `abi.encodeCall(initializePool,(poolKey,startingPrice))` **two args**; mint element is `modifyLiquidities(abi.encode(actions,params),deadline)` ([guide](https://developers.uniswap.org/llms.mdx/docs/protocols/v4/guides/create-pool), [PositionManager interface](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/interfaces/IPositionManager.sol), [Actions](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/libraries/Actions.sol), [Permit2](https://github.com/Uniswap/permit2/blob/cc56ad0f3439c502c246fc5cfcc3db92bb8b7219/src/interfaces/IAllowanceTransfer.sol)). Record actual NFT tokenId/owner and mint receipt, revoke leftover LP approvals after setup. Check slot0 instead of trusting initializePool's return: it can return a sentinel on failed initialization.
- [ ] Read `StateView.getSlot0(bytes32 poolId)` and `getLiquidity(bytes32 poolId)` via cast; Solidity ABI unwraps PoolId to bytes32. Require correct initialized price, static LP fee, positive active liquidity; verify NFT `ownerOf(tokenId)` and actual funding balances ([StateView](https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/lens/StateView.sol), [ERC-721](https://eips.ethereum.org/EIPS/eip-721)). Pools have **IDs inside a singleton**, not a deployed pool contract address; Etherscan pointers are to PoolManager events/txs, hook/router/BNN/token contracts.

Example post-deployment read commands:

```bash
cast call "$BNN" 'evaluate(uint64[3])(int32,uint16)' '[844970407691263,846619675131911,1126445368148479]' --rpc-url "$SEPOLIA_RPC_URL"
cast call "$STATE_VIEW" 'getSlot0(bytes32)(uint160,int24,uint24,uint24)' "$POOL_ID" --rpc-url "$SEPOLIA_RPC_URL"
cast call "$STATE_VIEW" 'getLiquidity(bytes32)(uint128)' "$POOL_ID" --rpc-url "$SEPOLIA_RPC_URL"
```

Expected defer call `(2,520)`; pool checks reflect actual funded state, not an invented fixed liquidity value. BNN ABI is proposed project ABI; StateView is the external cited ABI.

### Task 5 — Live passing/rejected swaps and honest evidence handoff

**Files:** register script, demo.mjs/verify.mjs, swap evidence; LZ/HCS owner integration point only.

- [ ] Register three fresh contexts via `03_RegisterContexts.s.sol` from authorized publisher: safe304/risk888/defer520, actual actor/router/pool/chain/model/schema, exact input/minimum/direction and separate monotonic nonces/future expiry. Suggested test size is **one 18-decimal demo token** each with actual quoted positive minimum; LP funding and all gas/failed-transaction caps remain **user-approved choices**, not authority from this plan. Synthetic tx_amount_usd is fixture metadata, not the token amount or an oracle quote. Actor approves only capped input to **GuardedSwapRouter**, not Permit2 for these swaps ([ERC-20](https://eips.ethereum.org/EIPS/eip-20)).
- [ ] Proposed CLI `node [evm-risk-guard]/uniswap-v4/tools/demo.mjs --manifest [evm-risk-guard]/uniswap-v4/results/sepolia-deployment.json --mode dry-run`. It verifies chain/code/policy/context and eth_calls all three with authenticated actor. Expected safe positive output, nested RiskDenied888 and RiskDenied520. Price limit from pinned TickMath (MIN+1 for zeroForOne, MAX−1 for reverse), actual amount must fully fill ([TickMath](https://github.com/Uniswap/v4-core/blob/d153b048868a60c2403a3ef5b2301bb247884d46/src/libraries/TickMath.sol)).
- [ ] Approved live run adds explicit `--broadcast --allow-expected-revert` and an approved gas/cost ceiling. Use keystore/wallet integration, not keys on CLI. Safe receipt status1 with positive actor output/PoolManager Swap event/consumed nonce. Intentionally broadcast at least risky tx with explicit bounded gas limit: automatic estimation would otherwise refuse to send. Catch ethers rejected receipt, preserve actual tx hash/status0; never claim a failed eth_call is a mined failed swap. Defer live failed receipt is also the slice target; require separate fee approval or mark its on-chain evidence pending while retaining real-model local/fork proof.
- [ ] Capture before/after token balances and pool/context state at block-indexed reads; a quiet test pool and transaction-local trace establish rollback without misattributing another user's intervening swap. Failed tx pays network gas and increments the actor's Ethereum nonce even though token/pool/context effects roll back. Receipt alone lacks revert bytes: attach failed-transaction trace if RPC supports it, or same-state replay at the prior block with actor and identify replay provenance ([REVERT](https://eips.ethereum.org/EIPS/eip-140), [pinned ethers wait implementation: status0 throws CALL_EXCEPTION with receipt](https://github.com/ethers-io/ethers.js/blob/v6.13.5/src.ts/providers/provider.ts)).
- [ ] Save complete inputs/words, category mapping, raw BNN return, margin/score/zone/enforcement reason, input/model/schema/runtime hashes, chain/block/tx/gas/fee/currency, actor and poolId, policy version, outer/nested error, actual balance deltas, and explorer URLs. `verify.mjs --manifest … --evidence …` re-reads identities/receipts and rejects mock addresses/placeholder outcomes.
- [ ] In **LZ mode**, consume the reviewed mirror OApp address before hook mining. Show fresh equivalent contexts with same words/score: versionN allows one; Hedera-origin N+1 actor/venue block is actually delivered; another unconsumed context now rejects **for policy**, not nonce/expiry. LZ tx/GUID/destination policy receipt plus later HCS topic sequence supplied by their owners. Local_core is a separate deployment/configuration and cannot fulfill this cross-chain claim ([OApp](https://docs.layerzero.network/v2/developers/evm/oapp/overview)).
- [ ] Rejected evidence is an off-chain receipt/error plus, if LZ slice implements it, authorized post-revert `recordRejectedEvaluation` recomputation with worker-attested failedTxHash. HCS writes come through native SDK relay, not reverting hook or an invented HTS-to-HCS operation ([HCS submit](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)).

**Explorer verification:** actual `https://sepolia.etherscan.io/address/<address>#code` for hook/router/BNN/data/tokens; `https://sepolia.etherscan.io/tx/<txHash>` for deploy/mint/passing/failing swaps. Open the failed receipt and show Status Fail alongside decoded/replayed RiskDenied; open PoolManager event for allowed Swap. Hedera links supplied by shared proof/relay owners are `https://hashscan.io/testnet/contract/<actualIdOrAlias>` and `https://hashscan.io/testnet/topic/<actualTopicId>`; no HashScan link can prove a Sepolia swap. No Hedera deployment or HCS submission occurs in this plan.

### Task 6 — Mandatory submission artifacts and final gate

**Files:** root README/FEEDBACK/LICENSE; check_submission.mjs and submission evidence.

- [ ] Write honest root **FEEDBACK.md** from actual implementation experience: stack/pins, successful hook/BNN integration, real blockers (OZ RC, HookMiner revision/path, initialization extra argument, nested reverts), documentation strengths/changes, relevant source URLs. Clearly distinguish observed failures from untested concerns; do not invent developer experience or ratings in this plan.
- [ ] Root README: LP/toxic-flow **synthetic-only opt-in prototype**, architecture/caller trust boundary, exact setup/verification commands, testnet chain/actual addresses/pool ID/LP NFT, passing/failing receipts and determinism link, policy local vs LZ mode, no durable denied hook log, no production/accuracy claim. Public repo and user-approved open-source LICENSE are hard acceptance gates; dependency source includes license obligations that must be retained.
- [ ] After final authorized commit exists, generate commit-pinned GitHub `blob/<commit>/<repo-path>#Lx-Ly` URLs for **getHookPermissions**, **_beforeSwap BNN call**, **RiskDenied branch**, router **unlockCallback/settle**, shared BNN **evaluate/forward**, miner **all constructor args** and pool mint. Get final exact lines programmatically; planned line numbers do not count. `node [evm-risk-guard]/uniswap-v4/tools/check_submission.mjs --repo-url "$PUBLIC_REPO_URL" --commit "$SUBMISSION_COMMIT"` asserts paths/symbols/line ranges and links are present, not placeholders; anonymous public access is checked without publishing the repo on the user's behalf.
- [ ] Open official [Uniswap Developer Feedback Form](https://developers.uniswap.org/hackathon-feedback); human reviews completion/project description and actual development ratings/contact fields/terms. Include the public FEEDBACK.md URL explicitly even if no dedicated link field exists. Submit **only after explicit user authorization**; retain submission confirmation without committing private email/contact data. Form submission stays pending if unauthorized. Re-check current ETHGlobal sponsor requirements/human sponsor confirmation, not a fabricated verified prize page.
- [ ] Final verification: all local/fork tests PASS, runtime sizes normal, separate Sonnet review PASS, live safe/risk/defer evidence complete or explicitly pending, final public README line checks PASS, actual FEEDBACK exists and form confirmation present. Docs-only author verification of this plan is not that gate. Keep ticket in_review until independent plan review; never mark product done from a plan.

## 5. Acceptance checklist for this slice

- [ ] **U1:** Real Sepolia PoolManager/pool ID/positive liquidity and LP NFT funding receipt; actual mined hook lower14 bits0x80, constructor/caller wiring correct, verified local frozen BNN/data/model/schema identities.
- [ ] **U2:** Actual admitted safe swap status1/positive output; real-BNN risk888 and defer520 atomically deny; required failed receipts and nested error evidence, unchanged token/pool/context effects, paid gas acknowledged; auth/expiry/replay/stale-policy/partial-fill/settlement tests PASS.
- [ ] **U3:** Honest LP/toxic-flow protection prototype at configured opt-in pool; no `tx.origin`, arbitrary words, remote verdict or synthetic/live-risk conflation.
- [ ] **U4:** Public open-source repository/user-approved license and real root FEEDBACK.md.
- [ ] **U5:** Authorized official Developer Feedback Form completed with actual FEEDBACK URL and confirmation; current prize rules checked with sponsor/live event.
- [ ] **U6:** Root README links final deployed integration and commit-pinned exact source lines; checker passes after final edits.
- [ ] Shared-spine dual-chain and **load-bearing LZ + HCS** gates are linked to actual owner evidence if claimed. Uniswap completion alone does not constitute Hedera DeFi or the full brief.

## 6. Build risks / stop conditions

| Risk | Closure / owner |
|---|---|
| Candidate dependency graph is source-verified but **not compiled**; OZ is RC and nested core gitlinks differ | Task1 import smoke plus real Sepolia fork mint/swaps; record stable Foundry release and one canonical core mapping. Dependency changes require reviewed pin revisions. |
| Existing BNN pure library is reusable; fresh frozen wrapper still needed; current raw token wrapper governance conflicts with spec | Shared-spine owner implements/reviews SentinelBNN and schema/model runtime conformance; no shortcut to mutable predict. |
| Final schema contains both networks' real token mapping; actual Hedera mapping not provided | Coordinate shared-spine/Hedera owner before final schema/hash/deploy. No guessed addresses. |
| Admission and evidence shared ABI ownership not finalized | Main reconciles shared files, Context constructor/admin ABI, allowed evidence getter and canonical ID with LZ plan before implementation. Material design changes go back through spec review. |
| BNN/adapter gas, CREATE2 initcode/size and testnet liquidity funding not measured | Normal-limit local/fork tests, bounded approved small live swap, actual receipts. Factory existence now confirmed but re-check at deployment block. |
| Public RPC availability/trace support; current reads were latest not captured-block | Authorized RPC and pinned block/hash, same-state replay provenance when traces unavailable; receipt cannot alone prove exact revert cause. |
| Only local policy bootstrap available or LZ pathway unsupported | Explicit local_core evidence; no fake Hedera-synced state. LZ mode requires actual verified bidirectional delivery from separate plan. |
| Successful search discovery unavailable | Dedicated WebSearch or human-assisted official-site discovery if hard required; no false claim of search results. Live official sources already verified. |
| User authorization, approved caps/keys, public repo/license and personal form submission outstanding | Human selects budgets/keys/license and explicitly approves broadcasts/form; docs/agent/workflow cannot supply consent. |
| Current ETHGlobal prize eligibility not independently confirmed | Human/event/sponsor re-check; protocol documentation is not award eligibility evidence. |

**Planning-step verification performed:** brief, architecture, complete spec and all five research notes read; existing BNN Solidity/Python/exporter/STOP loader/fixtures inspected; canonical artifact digest recomputed; exported payload9938 byte equality verified; authentic defer fixture computed; exact official docs/source/pins and Sepolia nonempty bytecode checked read-only. **Product code/installs/deployments/swaps/form submissions/commits: none. Runtime tests: N/A for this documentation step. Independent plan review remains pending.**
