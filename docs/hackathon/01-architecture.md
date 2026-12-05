# 01 — Sentinel system architecture

> Research-grounded design, not an implementation or deployment claim. Prepared 2026-12-05. Strategy input: `BRIEF.md`; adversarial input: `00-strategy-review.md`; all five research notes were read in full. Official sources were re-fetched for the decisions below. External APIs and interfaces are cited inline; **proposed Sentinel APIs and schemas are explicitly labeled**. No product code, dependencies, transactions, name registrations, or payments are authorized by this document. Formal spec review and user design approval remain gates before implementation.

## 1. Decision, scope, and honest claim

Build Approach 1+ around **one frozen BNN artifact**, with independently deployed copies on Ethereum Sepolia and Hedera testnet. The classifier uses only integer arithmetic and reads authenticated on-chain model bytes. A Sepolia Uniswap v4 hook uses the local classifier to allow or atomically revert a swap; the Hedera agent separately executes a real, risk-gated SaucerSwap action. ENS discovery drives the live application, not a decorative name badge. HCS records decisions, receipts, expenditure, and optional external revenue.

**Correct claim:** no backend, floating point, external feature oracle, or cross-chain round trip is required to evaluate the *same admitted packed input* in the BNN. There **is** an off-chain agent for scheduling, transaction signing, feature preparation, quotes, and HCS submissions. An optional paid HTTP service is also off-chain. Deterministic computation does not establish truthful inputs or real-world fraud-detection quality: the existing classifier and token table are explicitly `synthetic_only` (`riskguard/features.py`, `riskguard/cli.py`). Historical USD fields cannot be authenticated from an arbitrary swap without a separately specified data source. Do not advertise this prototype as oracle-free autonomous real-market surveillance.

### Alternatives and tiering

- **Chosen design proposal — local inference and local enforcement, asynchronous policy synchronization.** Keeps swaps atomic and independently demonstrable; LayerZero delivers policy before a swap. This matches v4's synchronous hook calls ([Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)).
- Remote Hedera verdict during Sepolia `beforeSwap`: rejected; asynchronous cross-chain delivery cannot finish inside the swap transaction ([OApp overview](https://docs.layerzero.network/v2/developers/evm/oapp/overview)).
- Off-chain signed verdict as the only decision: rejected; it would substitute a trusted signer for the repo's on-chain integer-inference centerpiece. A registry may admit demo inputs, but it never supplies the computed score.

| Tier | Components | Severability / exit rule |
|---|---|---|
| Must ship | Frozen BNN export and two deployments; determinism harness; guarded Uniswap pool; native Hedera DeFi action and receipt; spend/approval guardrails; HCS audit; dynamically resolving ENS live link; Uniswap submission artifacts | Never replace actual chain execution with simulation. A missing item means that core claim is not complete. |
| Identity enhancement | HCS-10 communication, HCS-11 profile, **explicit HCS-14** UAID | Keep small and independent of the BNN/router deployments; no invented registry or identity registration. |
| Load-bearing wow | LayerZero policy/blocklist Hedera→Sepolia and verdict evidence Sepolia→Hedera→HCS | Independent release milestone, not a prerequisite to proving native Hedera DeFi. If no supported pathway, stop this milestone and disclose omitted cross-chain functionality; a local bootstrap policy is not an LZ demo. |
| Stretch | Verified per-model ENS EAC self-maintenance (owner-only degraded directory if unverified); paid x402 input; external x402 customers; Most Profitable entry; mainnet | Two-model ENS discovery/routing/live link cannot be cut. No EAC isolation claim without proof; no customer payment means no earned-revenue claim. ERC-8004 deployment is not part of core. |

These are architect recommendations, not inferred user approval. Prize bars are sourced from the relayed brief's user-pasted requirements, **not independently confirmed ETHGlobal pages**. Re-check event/prize wording with the live page or sponsor before submission.

## 2. Components and execution locations

```text
  OFF-CHAIN — browser / static live dapp             OFF-CHAIN — agent worker + signer
  [ENS name input, normalized]                      [fixture encoder / quotes / scheduler]
       | Universal Resolver RPC reads                   | HAPI, RPC transactions
       v                                                | spend/approval policy
  ETHEREUM SEPOLIA (11155111)                            v
  [ENSv2 records + fleet subnames]              HEDERA TESTNET (296)
       | context / payable addr / endpoint      [Agent account + HederaRiskExecutor]
       v                                               | local gate, atomic call
  [GuardedSwapRouter + ContextRegistry]                 +--> [BNN-H] --> [SaucerSwap]
       | unlock/callback                               |       |
       v                                               |       +--> [STOP + model payload]
  [Uniswap v4 PoolManager, dedicated pool]              |
       | beforeSwap                                     +--> [HederaPolicyOApp]
       v                                                       |
  [RiskGuardHook] --> [BNN-S] --> [STOP + model payload]        | LZ DVNs / Executor
       | local policy check                                    v
       +---------- [SepoliaPolicyOApp, mirrored policy] <-------+
                             |
                   accepted evaluation evidence
                   / explicit rejected-attempt evidence
                             |
                 LZ asynchronous verdict dispatch
                             v
                    [HederaPolicyOApp]
                             | store evidence + emit delivery event
                             v
  OFF-CHAIN — HCS relay (agent; durable cursor and deduplication)
                             | TopicMessageSubmitTransaction
                             v
  HEDERA NATIVE SERVICES — [HCS audit + cost/revenue topic]
                           [HCS-10 topics / HCS-11 profile / HCS-14 identity]
                             |
                             +--> HashScan / Mirror Node / live dapp

  STRETCH — independent customer's x402 client <-> paid HTTP resource service
            agent's x402 client -> external paid input service -> Blocky402 settlement
            on-chain transfer receipts -> same HCS cost/revenue ledger
```

PoolManager and SaucerSwap are venue dependencies; they are not copies of the BNN. ENS records live on Sepolia; HCS topics are native Hedera services, not Solidity contracts. LayerZero endpoints are EVM contracts plus off-chain DVN/Executor infrastructure. HCS relay outages must not change a completed BNN decision. Uniswap flash accounting uses `unlock`/`unlockCallback`, with all currency deltas settled before the callback ends ([flash accounting](https://developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting), [IPoolManager](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IPoolManager.sol)).

## 3. Repo reuse and the frozen BNN spine

### 3.1 Existing code versus new components

| Existing repo source | Reuse | Do not assume |
|---|---|---|
| `riskguard/features.py` | Numeric-field order, validation, powers-of-two encoding, frozen synthetic pair categories | Its token addresses `0x…01` through `0x…08` are not deployed demo tokens. Real token addresses need an explicit, versioned semantic mapping. |
| `riskguard/inference.py` | `pack_bipolar`, `packed_dot`, `_swar_popcount64`, hidden threshold comparisons, final margin and score | Python infinite-width integers and Solidity fixed-width integers have identical overflow behavior. Masks and signed arithmetic must be ported explicitly. |
| `riskguard/artifact.py`, `artifacts/model.json`, `riskguard/cli.py` | Strict artifact validation, canonical SHA-256, little-endian packed weights and signed int16 thresholds, allow/risk/defer cutoffs | `model_v2.json` or a chatbot payload is interchangeable with the selected artifact. |
| `smollm-onchain/contracts/ByteChatV20.sol`, `Int8TokenTransformer.sol` | STOP-prefixed data contracts, `extcodesize`/`extcodehash` checks, `extcodecopy` from offset 1 | Transformer header sizes, dot-product math, or contradictory historical comments are BNN format definitions. |
| `smollm-onchain/hedera-deploy/deploy-v20.mjs` | Dry-run default, network checks, cost bounds, deployment/resume evidence | Existing account IDs, signer, spend caps, or fallback gas estimates are suitable for this project. Never copy credentials or silently broadcast. |

Proposed implementation homes: BNN/data loader under `smollm-onchain/contracts/`; export/conformance additions beside `riskguard/`; isolated hook/router tests under a new v4-focused Foundry workspace; signer/relay operations alongside existing Hedera deployment tooling; a separate static ENS live client. These paths are proposals, not files already present. Sponsor integrations are greenfield.

### 3.2 Exact artifact and payload contract

The source inspected for this architecture is `artifacts/model.json`, architecture **192→256→96→1**, canonical SHA-256 digest **`c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`**. Existing cutoffs are `allow <= 488`, `risk >= 552`, otherwise `defer` (`riskguard/cli.py`). Score is not a calibrated probability; probability and confidence remain null.

**Proposed Sentinel payload v1**, preserving `riskguard/artifact.py` serialization:

| Offset | Bytes | Encoding |
|---|---:|---|
| 0 | 6,144 | Layer 0: 256 rows × 3 little-endian uint64 words |
| 6,144 | 3,072 | Layer 1: 96 rows × 4 little-endian uint64 words |
| 9,216 | 16 | Output row: 2 little-endian uint64 words |
| 9,232 | 706 | 353 signed little-endian int16 thresholds: 256, then 96, then output |
| Total | **9,938** | No transformer header; metadata and schema hash recorded separately |

One STOP-prefixed data contract has runtime **9,939 bytes**, so start with **one chunk**, not three gratuitous chunks. Retain the existing loader pattern for future splitting. Constructor validates exact runtime length, prefix `0x00`, and expected `keccak256(runtime)`; classification copies only the 9,938 payload bytes. Artifact SHA-256, payload/runtime keccak, and deployed inference-code hash are different identities and must be labeled separately. Never truncate the model digest to the CLI's 16-character display ID when verifying deployments.

**Proposed BNN API, not a third-party signature:**

```solidity
function evaluate(uint64[3] calldata words)
    external view returns (int32 margin, uint16 score);
```

Use 64-bit logical lanes even inside uint256 Yul temporaries: `~(x ^ w) & 0xffffffffffffffff`; mask the output row's last 32 valid bits before popcount because its fan-in is 96. Hidden bits are +1 iff `dot >= threshold`, packed LSB-first. Compute signed `dot = (matches << 1) - fanIn`, signed margin, then signed `512 + (margin << 2)` and clamp to 0…1000. Do not cast negative intermediates to uint before clamping. Widen signed int16 thresholds before comparison. The existing network performs **1,154 word XNOR/popcounts** per evaluation (`riskguard/inference.py`); this is an operation count, **not measured gas**.

For literally identical deployed inference runtime bytes, store chain-local data-contract pointers in constructor-initialized storage with **no setter**, rather than embedding different addresses as Solidity `immutable`s. Compile once with pinned compiler, optimizer, EVM target, and metadata settings; deploy the same artifact twice. Verify equal inference runtime code hashes and equal data-contract runtime hashes. Constructor data and addresses may differ; chain-local pointer storage is expected to differ. No owner, proxy upgrade, chain ID, time, randomness, account balance, or fee opcode participates in `evaluate`. Venue adapters and OApps are not required to have identical bytecode. Hedera deployment/gas limits and EVM differences must be checked separately ([deploying](https://docs.hedera.com/evm/development/deploying), [gas fees](https://docs.hedera.com/evm/development/gas-fees)).

### 3.3 Encoding and feature trust boundary

Encoding runs in the browser/agent, ported byte-for-byte from `features.py`; Python remains the reference. A fixture contains raw validated integers, the synthetic category, three packed words, and a full schema hash. Reject bools/floats/strings, out-of-domain integers, inconsistent counts, unknown pairs, and malformed input. A pure packed evaluator proves math, not provenance.

For core on-chain enforcement, use a **proposed ContextRegistry** on each chain. An authorized fixture publisher registers immutable admitted contexts binding actor, chain-local venue/pool or route, exact amount, direction, expiry, packed words, schema/model hashes, and nonce. The hook receives only a context ID and reads the words from this registry; **arbitrary trader-provided packed features are not admitted**. The router binds the context to the actual active actor and swap parameters. Context ID includes a domain discriminator/chain and may differ between chains; the harness intentionally compares only identical packed words/model identity. Revocation/pause is policy state, not a mutation of the feature payload.

This is a disclosed **trusted synthetic-context admission boundary**, not an oracle claiming actual USD or history. Unregistered inputs fail closed. A real-world source for history/USD features, signed attestation policy, and retraining/calibration is future scope requiring a new spec. Do not turn caller-supplied `hookData` into an apparently trustless risk oracle.

### 3.4 Determinism-proof harness

Acceptance evidence must include:

1. Strict-load the frozen artifact; recompute its full canonical SHA-256 and all payload sizes. Compare Python and client encoding at every `2^k−1`, `2^k`, `2^k+1`, zero, 65535, all 16 categories, and validation rejection cases.
2. Compare Python, local Solidity, Sepolia BNN, and Hedera BNN on **the same three uint64 words**, with exact equality of signed margin and score. Include seeded random words for math conformance, valid encoded fixtures for product semantics, threshold ties, clamp endpoints, and adversarial last-word padding. Random packed words are not authenticated transaction contexts.
3. A test-only trace harness exposes packed hidden activations and output dot to localize the first mismatching layer; do not expose a privileged mutable inference path.
4. Record compiler settings, full model/schema/runtime hashes, both addresses, chain IDs, RPC block numbers/hashes, input bytes, raw return bytes, decoded results, gas estimates/actual transaction gas, and explorer links. A browser side-by-side must fetch both contracts live and label captured evidence separately.
5. Use the official **15M Hedera per-transaction ceiling**, not the brief's 10M, with measured headroom for BNN plus adapter/router ([gas fees](https://docs.hedera.com/evm/development/gas-fees)). Check initcode/request and runtime size independently; the Hedera docs' approximate ~24KB creation envelope is not a license to use Anvil's enlarged size limits on testnet ([deploying](https://docs.hedera.com/evm/development/deploying)).

Equal outputs across this corpus are reproducible conformance evidence, not a formal proof for every possible bit vector. The stronger deterministic claim rests on identical verified model bytes, chain-independent instructions, and the precisely specified arithmetic.

## 4. Sepolia: Uniswap v4 atomic risk gate

### 4.1 Verified integration surface

Ethereum Sepolia chain ID `11155111`; PoolManager **`0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`**, PositionManager **`0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4`** ([official deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)). Deploy project test ERC20s and fund a dedicated static-fee pool; never use the template's Anvil token placeholders. Its `PoolKey.hooks` references our hook permanently ([hooks concepts](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)).

Use OpenZeppelin `BaseHook` from `@openzeppelin/uniswap-hooks/base/BaseHook.sol`; re-confirmed source is v1.3.0 with pragma `^0.8.26`. It validates permissions in its constructor and exposes `beforeSwap` only to PoolManager ([BaseHook source](https://github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol)). External interface and internal override use:

```solidity
function beforeSwap(address sender, PoolKey calldata key,
    SwapParams calldata params, bytes calldata hookData)
    external returns (bytes4, BeforeSwapDelta, uint24);
```

`SwapParams` is from `src/types/PoolOperation.sol`, not an assumed nested `IPoolManager.SwapParams` type in a mixed-version snippet ([IHooks](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol)). Enable **only `beforeSwap`**, `BEFORE_SWAP_FLAG = 1 << 7`; mined address must satisfy `(uint160(address(hook)) & 0x3fff) == 0x80`. Safe return: `(IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0)`; no delta or dynamic-fee override ([Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol), [BeforeSwapDelta](https://github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol)).

CREATE2 salt mining follows `uniswapfoundation/v4-template`'s `HookMiner.find(deployer, flags, creationCode, constructorArgs)` with the **complete** constructor args, not just PoolManager when BNN/registry/policy/router addresses were added ([deployment script](https://github.com/uniswapfoundation/v4-template/blob/main/script/00_DeployHook.s.sol)). The template imports `@uniswap/v4-periphery/src/utils/HookMiner.sol`, but that path returned 404 in the current upstream fetch: pin a mutually compatible dependency revision and prove imports locally. Check code at standard factory **`0x4e59b44847b379578588920cA78FbF26c0B4956C`** before mining/broadcasting; if using another factory, mine against that actual factory ([HookMiner documented factory](https://github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol)).

### 4.2 Call and authentication flow

**Proposed GuardedSwapRouter** implements `IUnlockCallback`, exposes only exact-input, single-pool swaps for the demo, and settles input/output deltas using the pinned v4 periphery pattern. Validate callback caller is PoolManager, prevent reentrant outer calls, set an active actor/context before `unlock`, and clear it on successful return. Transfer actual input from that actor and enforce nonzero minimum output/deadline; no generic multicall or arbitrary-pool forwarding. Settlement follows the official unlock accounting, not a direct bare `PoolManager.swap` from an EOA ([IPoolManager](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IPoolManager.sol), [flash accounting](https://developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting)).

The hook's `sender` is the **PoolManager.swap caller, normally the router**, not the end user's EOA: Hooks encodes `msg.sender` as the first callback argument ([Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)). Consequently the hook must:

1. Require `sender == GuardedSwapRouter` and the configured pool key; retrieve the active actor from that router. Reject unsupported routers/direct calls, never use `tx.origin` or an unverified actor in `hookData`.
2. Validate context actor, exact amount/direction/pool, expiry, schema and model hashes against actual swap parameters. Restrict exact input to avoid claiming knowledge of the actual final input amount in an exact-output swap.
3. Require unexpired local policy and check both actor and pool/pair identifiers against the mirrored blocklist. Treat an EVM address on chain 296 as distinct from the same address on chain 11155111: Hedera policy entries explicitly carry **target chain and subject type**, not unexplained cross-chain address equivalence.
4. Call **local `BNN-S.evaluate(words)`**. Only the `allow` zone at or below the effective allow cutoff passes; both `risk` and `defer` revert. Mirrored cutoff may tighten the artifact's 488 allow limit but not silently weaken it.
5. On allow, return the correct tuple. On deny, use a proposed custom error containing context/input hash, model hash, score, and policy version. PoolManager wraps/bubbles failure and the **entire swap reverts** ([Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)). Assert token/pool/context-nonce effects are rolled back while network gas is still paid.

Frame this as an opt-in pool's **LP/toxic-flow protection prototype**, not chain-wide censorship and not a trained real-market toxicity oracle. It protects only pools configured with this hook; other pools remain outside its boundary.

**Important audit consequence:** a denied swap cannot leave a durable `Denied` event or send an LZ message from inside the reverting hook. REVERT rolls back state and LOGs ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)). See §6 for explicit, labeled post-revert evidence submission.

## 5. Hedera: actual native DeFi and guardrails

### 5.1 Venue and denomination corrections

Testnet chain ID `296`, JSON-RPC `https://testnet.hashio.io/api`; Hashio is development/testing infrastructure, not a production availability promise ([JSON-RPC relay](https://docs.hedera.com/hedera/core-concepts/smart-contracts/json-rpc-relay)). SaucerSwap testnet V2 SwapRouter **`0.0.1414040`**, QuoterV2 **`0.0.1390002`**; V1 RouterV3 **`0.0.19264`**. Crucially the official table distinguishes current **WHBAR contract `0.0.15057` from WHBAR token `0.0.15058`**. The research note's use of `0.0.15057` as the swap-path token is superseded ([SaucerSwap contracts](https://docs.saucerswap.finance/developers/contracts)).

Resolve contract `evm_address` through `https://testnet.mirrornode.hedera.com/api/v1/contracts/{id}`; query token identity/decimals separately. Verify code, router ABI, token associations, token-spender allowance, pair fee, and positive quote against actual testnet state before design sign-off on a route. Do not invent EVM aliases or promise WHBAR/SAUCE liquidity from deployment listings ([contracts](https://docs.saucerswap.finance/developers/contracts), [swap quotes](https://docs.saucerswap.finance/developers/v2/swap/swap-quote)).

HBAR accounting boundary is mandatory:

| Boundary | Unit |
|---|---|
| Solidity `msg.value`, `call{value:…}`, balance, ABI HBAR amount arguments | tinybars, 8 decimals |
| HAPI `Hbar.from(amount, HbarUnit.Tinybar)` | tinybars |
| JSON-RPC transaction `value`, returned balances/gas prices | weibars, 18 decimals |
| Raw ABI return `uint256 nativeFee` | Contract-defined; not automatically rescaled |

Convert tinybars to RPC `value` with ×`10^10` **only at the RPC boundary**. Never multiply contract `msg.value` inside Solidity ([HBAR decimals](https://docs.hedera.com/evm/differences/hbar-decimals)). Use integer strings/BigInt end-to-end, never JS Number for currency or LZ fees.

### 5.2 Action flow, atomic execution, and fallback

**Proposed HederaRiskExecutor** is funded with a strictly bounded testnet inventory and controlled by the agent's distinct Hedera account. An unsafe observed demo context causes the worker to choose a preapproved reducing-exposure trade. The protective trade has its **own admitted context and BNN allow verdict**; do not execute the very swap classified as risky. A safe observed context may yield hold. At least one protective trade must actually finalize for the Hedera DeFi prize claim.

Within a single executor call: authenticate agent, check approved route/pair, admitted context/nonce, model and policy versions, per-action/epoch spend cap and operator approval threshold, then call `BNN-H`, require allow, consume nonce/reserve budget, and execute SaucerSwap with deadline/minimum output. Router revert rolls back the gate's effects; record successful balances/output and emit the actual action receipt evidence. Time/budget checks belong in the adapter, not the pure deterministic BNN.

Core router ABI is documented V2:

```solidity
struct ExactInputParams {
    bytes path;
    address recipient;
    uint256 deadline;
    uint256 amountIn;
    uint256 amountOutMinimum;
}
function exactInput(ExactInputParams calldata params)
    external payable returns (uint256 amountOut);
```

Path is token(20B) || fee(3B) || token(20B) for one hop ([tokens→tokens](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-tokens)). Restrict recipient to the executor or configured agent treasury, never arbitrary caller-supplied recipients. Associate the **actual receiving account/contract** with output HTS token and grant the real input spender allowance; associating only the external signer does not prepare executor-held inventory. HBAR-input execution uses router `multicall([exactInput, refundETH])`, with refund included even when exact input normally spends the full amount; follow payable tinybars. HBAR-output unwrap uses documented `unwrapWHBAR` flow ([HBAR→tokens](https://docs.saucerswap.finance/developers/v2/swap/swap-hbar-for-tokens), [tokens→HBAR](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-hbar)).

**Minimal fallback is concrete, but must be preflighted:** one pre-associated, pre-approved, positively quoted **V2 token→token single-hop pair**, acquired/funded before the demo. It avoids HBAR wrap/refund and route discovery while using the same documented `exactInput` ABI. A failed primary HBAR route may branch to this independently risk-allowed fallback after a fresh quote; label it as the actual selected action. Freeze its addresses, fee, token decimals, capped amounts, and evidence only after on-chain verification. The published V1 router is a possible separate spike, **not a promised implementation fallback with an unverified ABI**. A plain transfer, failed swap, synthetic receipt, or self-payment is not a substitute for a native DeFi action. If no liquid route can be preflighted, the milestone is blocked; escalate rather than invent a deposit venue.

### 5.3 Enforcement and audit order

Use **both** contract-enforced trading limits and worker-level controls: pause, allowlisted destinations/assets/routes, fixed total funded inventory, per-action and epoch budgets, deadline/slippage bounds, nonce replay protection, and operator-approved action digest above a configured threshold. Approval is scoped to exact chain/executor/route/amount/context/expiry, single use; selecting limits needs the user's budget, not a copied historic cap. A large move emits/logs approval-required and does not broadcast until approved. HCS is the audit trail, **not** enforcement: an HCS log alone cannot stop a compromised signer.

Causal order: observe/context → BNN decision → selected protective action/approval → Hedera execution receipt → **HCS final result and actual costs**. A prior decision/intent log is fine but never call it executed. Failed attempts log failure and fees only. DeFi action remains real even if the relay is temporarily down; durable queue later attaches the final receipt.

## 6. LayerZero V2 policy synchronization and verdict mirror

### 6.1 Network identities and trust

| Network | EVM chain ID | LayerZero V2 EID | EndpointV2 |
|---|---:|---:|---|
| Hedera testnet | 296 | **40285** | **`0xbD672D1562Dd32C23B563C989d8140122483631d`** |
| Ethereum Sepolia | 11155111 | **40161** | **`0x6EDCE65403992e310A62460808c4b910D972f10f`** |

Values are recorded in `research/layerzero.md` from pinned `@layerzerolabs/lz-definitions` v4.0.18 and on-chain verification; Hedera endpoint entity ID is `0.0.4339808`. Official sources are the [deployed-contracts reference](https://docs.layerzero.network/v2/developers/evm/technical-reference/deployed-contracts), [Hedera-testnet deployment page](https://docs.layerzero.network/v2/deployments/chains/hedera-testnet), and [getting started](https://docs.layerzero.network/v2/developers/evm/getting-started). **Current deployment-page fetches returned metadata rather than complete tables**; verify EID/endpoint bytecode live again and discover actual libraries/DVNs/Executor, without inventing their addresses. EIDs are not chain IDs.

The source Hedera policy owner/agent is trusted to change policy within authorized limits. OApp owner/delegate configuration and chosen DVNs are additional trust boundaries; endpoint existence alone does not establish a supported Hedera↔Sepolia path. The docs explicitly mention inactive defaults/Dead DVN and `isSupportedEid()` checks ([deployment reference](https://docs.layerzero.network/v2/developers/evm/technical-reference/deployed-contracts)). Configure required/optional DVNs, confirmation counts, send/receive libraries and Executor coherently on both directions; document the exact deployed security configuration before claiming delivery. No fabricated production security guarantee from a one-DVN testnet path.

### 6.2 Exact OApp mechanics

Inherit `OApp` and `OAppOptionsType3`; with the current OpenZeppelin-ownable dependency constructor initializes **both** `OApp(endpoint, owner)` and `Ownable(owner)` ([OApp overview](https://docs.layerzero.network/v2/developers/evm/oapp/overview)). Configure libraries/security/options first, then open peer channels:

- Hedera `setPeer(40161, bytes32(uint256(uint160(sepoliaOApp))))`.
- Sepolia `setPeer(40285, bytes32(uint256(uint160(hederaOApp))))`.

`setPeer(uint32,bytes32)` is owner-only; public `lzReceive` accepts only its local endpoint and the configured origin peer before dispatching the exact internal interface ([OAppCore](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppCore.sol), [OAppReceiver](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppReceiver.sol)):

```solidity
function _lzReceive(Origin calldata origin, bytes32 guid,
    bytes calldata message, address executor, bytes calldata extraData)
    internal override;
```

Send/quote must use the identical ABI payload and `combineOptions(dstEid, msgType, extraOptions)`:

```solidity
_quote(uint32 dstEid, bytes memory message, bytes memory options,
       bool payInLzToken); // returns MessagingFee
_lzSend(uint32 dstEid, bytes memory message, bytes memory options,
        MessagingFee memory fee, address refundAddress);
```

Stock `_payNative` requires `msg.value == fee.nativeFee` **exactly**, not ≥ ([OAppSender](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppSender.sol)). On Hedera, quote raw tinybars, pass RPC `{value: nativeFee * 10n**10n}` or HAPI payable tinybars, and leave the ABI quoted fee unchanged; Sepolia uses wei directly ([HBAR decimals](https://docs.hedera.com/evm/differences/hbar-decimals)). Re-quote near send and respect maximum approved cost.

Solidity options are already `bytes`: `OptionsBuilder.newOptions().addExecutorLzReceiveOption(measuredGas, 0)` — **no `.toBytes()`**. The TS `Options` builder does use `.toBytes()`. Measure gas for actual policy writes and verdict storage; the note's 50k/80k example is not a budget guarantee ([options](https://docs.layerzero.network/v2/developers/evm/protocol-gas-settings/options)). Native destination value is zero for these messages; each direction needs source fee balance and working execution infrastructure.

### 6.3 Proposed messages and load-bearing demonstration

**Sentinel schema, not a LayerZero standard:** ABI-tagged `(schemaVersion, messageType, payload)`; type 1 policy snapshot, type 2 verdict evidence. Bound serialized size and entry count. Policy payload contains full model/schema identity, strictly increasing version, expiry, effective allow cutoff, and target-scoped blocked subjects. Use small **complete snapshots**, rejecting version ≤ current, so unordered delivery cannot reinstall old policy and a skipped delta cannot silently lose a block. No reliance on ordered-execution examples without implementing the corresponding nonce semantics. Pause/fail closed when policy expires or identity mismatches.

Hedera commits a policy and sends that committed state, not caller-supplied arbitrary blocklists. Sepolia `_lzReceive` validates origin/type/schema and applies the snapshot; only the configured OApp may write the hook's mirror. Sending an update does not make it effective on Sepolia until confirmed receipt. The dapp displays source versus received version and pending delivery explicitly.

**Load-bearing acceptance:** show context X allowed on Sepolia under version N; source Hedera blocks X's actor/pool, delivers version N+1 through LZ; the same local context/BNN score now reverts because the hook reads version N+1. Evidence links source tx, GUID, destination delivery/policy state and failed swap. No local administrative write may masquerade as LZ synchronization. If LZ is cut, demo only a labeled local-policy core release; omit “Hedera-synced policy” entirely.

### 6.4 Verdict→HCS is asynchronous and partly off-chain

For successful swaps, the hook persists an **evaluation evidence** entry keyed by input/context/model/policy hashes; because only `beforeSwap` is enabled, call this a pre-swap evaluation, not the actual final trade output. The final transaction receipt/PoolManager swap event proves execution. A separate payable OApp dispatch reads this evidence after finalization and sends it to Hedera. Dispatch is not placed inside the swap and not paid by the PoolManager caller implicitly.

For rejected swaps, no durable hook event exists ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)). The worker records failed tx hash/receipt and custom-error data or same-input `eth_call`. A **proposed recordRejectedEvaluation** path must recompute the local score, check admitted context and expected policy version, and label the rejected-attempt receipt reference **worker-attested**. Contracts do not magically verify an external chain's failed transaction receipt; do not call this a cryptographic proof of a historical rejected swap. If the policy changed since the failure, distinguish current recomputation from historical evidence.

Hedera `_lzReceive` persists GUID/origin/nonce/evidence and emits `VerdictReceived`. The relay follows final receipts with a durable cursor, deduplicates by GUID/evidence ID, then uses `TopicMessageSubmitTransaction` to submit HCS. **There is no specified Solidity-to-HCS operation in this design**, and HTS token system calls are not an HCS writer. The supported SDK submit flow is documented separately ([HCS submit message](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)). HCS records carry LZ source/destination receipt links and attribution; HCS establishes ordering/integrity, not the truth of arbitrary worker assertions. Relay lag does not retroactively invalidate a swap.

## 7. Hedera identity and decision/cost ledger

### 7.1 HCS-10 / HCS-11 / explicit HCS-14

Use official Hiero `@hiero-ledger/sdk` for native transactions and pin the standards SDK revision providing `HCS10Client`/`HCS14Client` ([topic creation](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic), [standards SDK](https://github.com/hashgraph-online/standards-sdk)). Resolve the supported published scope at implementation time; do not mix `@hol-org` and `@hashgraphonline` examples without compile verification.

- HCS-10 inbound memo `hcs-10:0:{ttl}:0:{accountId}`, outbound `hcs-10:0:{ttl}:1`; connection memo `hcs-10:1:{ttl}:2:{inboundTopicId}:{connectionId}`. `operator_id` is **`inboundTopicId@accountId`**, not the reverse. Demonstrate a genuine connection request/created exchange if claiming coordinating agents; creating unused topics is not coordination ([HCS-10](https://hol.org/docs/standards/hcs-10)).
- HCS-11 profile has `version:"1.0"`, `type:1`, display name, model identifier, inbound/outbound topic IDs, UAID, and autonomous `aiAgent.type:1`. Store it under a real HCS-1/IPFS reference and set account memo `hcs-11:<protocol_reference>`; choose capability enums from the pinned standard, not guessed values ([HCS-11](https://hol.org/docs/standards/hcs-11)).
- **HCS-14 is the selected named identity standard.** Use `HCS14Client.createUaid` over the six actual canonical fields `registry,name,version,protocol,nativeId,skills`; trim strings, lowercase registry/protocol, sort skills/keys, SHA-384, Base58. Native ID is the genuine `hedera:testnet:<agentAccountId>`; register/discover the agent through an actual HCS-10 registry, using a clearly identified project registry if HOL's public testnet registry is unavailable. Do not assert membership in HOL or fabricate a public registry topic. Publish canonical inputs and UAID in the HCS-11 profile and audit topic, and verify recomputation/discovery. The SDK supports deterministic AID generation; hash consistency alone is **not authentication**, so account-key authorization and verifiable registry/profile anchors are required ([HCS-14 standard](https://hol.org/docs/standards/hcs-14), [SDK methods](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-14/sdk.ts)).

Explicit **ERC-8004 decision:** not used on Hedera in core. It is an EVM registry standard; its existence does not prove an official Hedera deployment. The research identifies HOL's Hedera HCS / Base ERC-8004 dual-identity pattern, not Hedera-native ERC-8004 ([ERC-8004](https://eips.ethereum.org/EIPS/eip-8004), [HOL integration](https://hol.org/blog/erc-8004-trustless-agent-registry)). No custom registry address is invented. ENSIP-25 registry attestation is stretch only after an actual compatible registry registration; HCS-11 alone does not substitute for the prize's explicitly named HCS-14/8004 enhancement. Confirm sponsors accept the implemented HCS-14 anchor/discovery evidence.

### 7.2 Topic, submission, costs, and visibility

Create a **separate submission-restricted audit/ledger topic**, not arbitrary malformed HCS-10 messages. Use `new TopicCreateTransaction().setTopicMemo(...).setSubmitKey(...)`, execute, then `getReceipt(client).topicId`; submit JSON using `new TopicMessageSubmitTransaction().setTopicId(id).setMessage(json).execute(client)` and receipt confirmation ([create](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic), [submit](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)). Capture topic ID in deployment evidence, not a placeholder `0.0.x` in the demo.

**Proposed Sentinel audit schema:** version, event/evidence ID, agent account, full model/schema/input hashes, context ID, policy version, signed margin/score/status, selected action, approval state, chain/tx/block or Hedera consensus timestamp, status/failure, actual token/HBAR deltas, actual fee with currency/unit, counterparty provenance, LZ GUID where relevant, previous-record hash. This is project JSON, not an HCS standard schema. Keep normal records within the documented 1,024-byte chunk size; hashes and receipt references can replace large arrays. Confirm actual receipts rather than claim a fixed dollar cost from approximate documentation pricing ([submit](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)).

HCS submit keys restrict **writes**, not confidentiality. HCS messages remain readable through Mirror Nodes; never put keys, raw private features, or human identifying information in them ([HCS submissions](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)). Separate action-notional spend, network fee expense, external paid-input expense, funding, refunds, and earned revenue. Record failed-tx fees as expense, not successful action spend. Idempotent ledger entries reference real receipts and cannot double-count an LZ resend/HCS retry.

Expose `https://hashscan.io/testnet/topic/<actualTopicId>` plus actual action/payment receipts ([testnet explorer](https://docs.hedera.com/hedera/networks/testnet)). A record claiming “spent” without its chain transfer/fee proof is an assertion, not verified accounting.

## 8. ENSv2: live on-chain model directory and routing

> **Material revision, 2026-12-05:** replaces the chain-selector fleet with a model directory. Prior Fable PASS does not cover this change; fresh Fable PASS is required before ENS implementation. Shared Solidity ownership, names and locations remain governed by [`impl/00-shared-contracts.md`](impl/00-shared-contracts.md); ENS consumes verified artifacts and never changes core enforcement or creates duplicate `ISentinel*` interfaces.

### 8.1 Directory subtree, registration and discoverability

The user chooses an available **`<BASE_NAME>.eth`** as the directory root. `sentinel.eth` is already unavailable on Sepolia (`isAvailable("sentinel")=false` at block 12276699, recorded in `impl/ens.md`); treat R-ENS-NAME as a build gate, not a promised registration or application constant. Pin the experimental CLI, recheck availability/authority, registrar price/token/allowance and commitment window, and obtain user authorization before any registration. ENSv2 registration uses the actual accepted ERC20, not an ENSv1 payable ETH reveal ([registrar](https://docs.ens.domains/ensv2/eth-registrar), [deployments](https://docs.ens.domains/learn/deployments), [ENS CLI](https://github.com/ensdomains/ens-cli)).

```text
<BASE_NAME>.eth                         root identity + directory index + payable records
  risk-bnn.<BASE_NAME>.eth              one frozen BNN, Sepolia + Hedera twin addresses
  <SECOND_MODEL_LABEL>.<BASE_NAME>.eth  another verified transformer/ML artifact + real inference
  <task-or-model-label>.<BASE_NAME>.eth  future models, each its own entry/resolver
```

A subname identifies a **model**, not a chain. Two deployments of the same BNN are one model entry and **do not satisfy the two-model requirement**. Root `agent-context` is a bounded, versioned **project JSON directory index** of exact model subnames and task→subname routes; ENS does not supply standardized fleet enumeration. Load this index live, then resolve each selected full name independently. Reject duplicates, foreign-root names and inherited contexts with the wrong `ensName`; a nonexistent child must not silently become the parent/default entry ([ENSIP-26](https://docs.ens.domains/ensip/26), [subnames](https://docs.ens.domains/ensv2/subnames)).

Preferred Sepolia topology: deploy/initialize a **UserRegistry**, attach it through `setSubregistry()` on the registry holding the root, then `register(label,owner,subregistry,resolver,roleBitmap,expiry)` for each model with an **explicit dedicated PermissionedResolver**. Root owner retains subname ownership/resolver control; model deploying keys receive record permissions separately. Token ownership does not grant resolver write access. Pin ABI/CLI, role constants, expiry and proxy initialization and simulate before use; exact instance deployment and registration remain build risks until live evidence exists ([research §8](research/ens-ensv2.md#8-subname-creation-on-sepolia), [subnames](https://docs.ens.domains/ensv2/subnames), [contract tutorial](https://docs.ens.domains/ensv2/tutorial-contract-developers)).

Honest fallback: full-name wildcard bundles on the parent resolver are supported on Sepolia without tokens. They can preserve the directory and live routing, but remain **owner-maintained**: no model-key grants on this shared resolver. Label `owner_only_wildcard`, no independently owned-token or isolated-self-maintenance claim; constrained EAC acceptance remains incomplete ([subnames](https://docs.ens.domains/ensv2/subnames)).

### 8.2 Exact root and per-model records

Full schema/limits are normative in spec §9.2. Custom model keys use ENSIP-5 text storage, **not invented standardized ENSIP model fields**. ENSIP-27 `schema` describes the node's **text-record inventory**, not the model's inference inputs; keep I/O schemas in separate keys ([ENSIP-5](https://docs.ens.domains/ensip/5), [ENSIP-27](https://docs.ens.domains/ensip/27)).

| Name scope / exact record | Storage and load-bearing meaning | Source |
|---|---|---|
| Root `agent-context` | Project directory JSON v2: exact model names, task routes, actual adapter/registry/policy/topic/account configuration and demo fixture references; no BNN address shortcut | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| Each model `class`, `schema` | `class="Contract"`; `schema` content-addressed URI to JSON Schema 2020-12 for string-valued node records, with kebab-case keys | [ENSIP-27](https://docs.ens.domains/ensip/27) |
| Each model `task`, `kind`, `version`, `model-hash` | Project text keys; task identifier, `bnn`/`transformer`/`ml`, release version, **full frozen artifact SHA-256** as `0x` + 64 lowercase hex; never payload/runtime keccak or truncated ID | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| Each model `input-schema`, `output-schema` | Project text keys: content-addressed URI to versioned inference I/O/ABI/codec and verification descriptors. Fetch and validate integrity; no hard-coded per-model schema/ABI/fixtures fallback | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| Each model `agent-context`, optional `agent-endpoint[mcp]`, `agent-endpoint[web]` | Model description + exact name/root + deployed-chain inventory, advisory/enforcement scope, actual fixture arguments; MCP only if working, not REST renamed | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| Each model `addr(node,0x80AA36A7)`, `addr(node,0x80000128)` | **Model contract**, 20 bytes, on Sepolia and Hedera testnet respectively; BNN MUST publish both; other model lists only genuinely deployed chains. Never borrow a missing model address from root/context/default | [ENSIP-19](https://docs.ens.domains/ensip/19) |
| Root addresses with the same explicit coinTypes | **Payable agent accounts**, not inference targets. Payments resolve root; model execution resolves the selected child. Do not send payment to model subnames in this application | [ENSIP-19](https://docs.ens.domains/ensip/19) |
| Root `payment-preference` | ENSIP-24 data, exact 17-byte preferences below; selects payment asset/chain, not a destination | [ENSIP-24](https://docs.ens.domains/ensip/24), [ENSIP-31](https://docs.ens.domains/ensip/31) |
| Root `accounts[296]`, `accounts[11155111]`, `accounts-chains`, per-account proof keys | ENSIP-24 data; association/verification **only**, never payment/swap/inference targets | [ENSIP-28](https://docs.ens.domains/ensip/28) |

Required coinTypes are explicit `(BigInt(chainId) | 0x80000000n)`: Sepolia **`0x80AA36A7n`**, Hedera testnet **`0x80000128n`**. No coinType60/default-address substitution. ENSIP-19 protocol fallback may still occur; publisher proves explicitly stored values with receipts and readback, and schemas bind permitted runtime/weight identities. A nonzero resolved address alone does not prove an explicit chain record ([ENSIP-19](https://docs.ens.domains/ensip/19)).

### 8.3 EAC self-maintenance, scope and frozen identity

**Confirmed:** Sepolia ENSv2 PermissionedResolver supports `grantSetterRoles(bytes,address)`, key/coinType resources and `revokeRoles`; generic `grantRoles` is disabled. **Limitation:** selector+key/coinType define permissions; DNS name and value are ignored. Every grant affects **all names served by that resolver**. Per-key EAC is deployable; per-name scoping within a shared instance is not ([research §§5–6](research/ens-ensv2.md#5-ensv2-enhanced-access-control-eac), [permissioned resolver](https://docs.ens.domains/ensv2/permissioned-resolver), [pinned source](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/resolver/PermissionedResolver.sol)).

With one dedicated resolver per model, the owner grants that model's deploying key only text keys `task`, `kind`, `version`, `agent-context` and enabled `agent-endpoint[mcp]`/`agent-endpoint[web]`, plus address setters for its **explicit deployed coinTypes**. No root/admin/link/upgrade/data rights, no grants on another model's resolver, and no registry registrar/ownership control. Agent may maintain an existing admitted model entry, **not permissionlessly mint a fleet entry**. Test allowed update, forbidden key/other-model/root edits and owner revocation live/fork before claiming self-maintenance.

Owner publishes and withholds agent rights to `class`, `schema`, `input-schema`, `output-schema`, **`model-hash`**. Their content-addressed schema bundle binds artifact SHA-256 to verified inference runtime and weight/data runtime hashes. SHA-256 does not by itself prove live weights; verifier checks bytecode/data and BNN getter equality or the second model's concrete verification recipe. New weights/schema are a new frozen model release requiring owner admission (prefer a new subname), not an agent rewrite of identity. **Operationally frozen** means agent cannot edit; it does not claim irrevocable ENS immutability against root owner/resolver migration. Display this trust boundary. Dedicated instance deployment/registry wiring, signer roles and actual grant tests remain verify-first risks, not accomplished features.

### 8.4 Corrected payment-preference bytes

ERC-7930 layout is `Version(2B) || ChainType(2B) || RefLen(1B) || Ref || AddrLen(1B) || Address`. For EIP-155 ChainType `0000`, zero-length target identifies a chain ([ERC-7930](https://eips.ethereum.org/EIPS/eip-7930)); **ENSIP-31 supplies the native-asset interpretation**, explicitly: “Chain Identifier (an Interoperable Address with a zero-length target address): Identifies a chain and represents its native asset” ([ENSIP-31](https://docs.ens.domains/ensip/31)).

| Preference entry | Field grouping | Correct bytes |
|---|---|---|
| HBAR, Hedera EVM testnet 296 | `0001 0000 02 0128 00` | **`0x0001000002012800`**, 8 bytes |
| ETH, Sepolia 11155111 | `0001 0000 03 aa36a7 00` | **`0x0001000003aa36a700`**, 9 bytes |
| Concatenation | Hedera entry || Sepolia entry | **`0x00010000020128000001000003aa36a700`**, 17 bytes |

Supersede odd-length research strings. Validate the **whole** record before use; malformed entry invalidates all preferences; ordering ranks chains for the same asset, not HBAR versus ETH. Hedera here is EIP155 **EVM chain296**, not an unconfirmed native `hedera` CAIP-350 profile. Payment destination still comes only from **root ENSIP-19** ([ENSIP-31](https://docs.ens.domains/ensip/31)).

### 8.5 ENSIP-28 consent, never payment or contract targeting

Store account lists as `abi.encode(address account1,address account2,…)` (32-byte words, not dynamic address[]); `accounts-chains` as consecutive uint256 words; proofs `(uint256 expiresAt,bytes signature)` under `accounts[<decimalChainId>][<lowercase0xAccount>]`. Sign EIP-712 `Consent(bytes32 node,uint256 accountChainId,address account,uint256 expiresAt)` with domain `{name:"ENS Name Owned Accounts",version:"1",chainId:11155111}`, **no verifyingContract**. For Hedera accountChainId296 the domain is still Sepolia. Check expiry/two-year window and EOA recovery/ERC-1271 on the account's chain; preflight actual secp256k1 Hedera key/alias, not Ed25519/long-zero assumptions. One invalid association does not erase valid others ([ENSIP-28](https://docs.ens.domains/ensip/28)).

**Strict separation:** root ENSIP-19 → payment account; ENSIP-31 → payment chain/asset; selected model subname ENSIP-19 → inference contract; validated root project context → guarded adapter/registry/policy. ENSIP-28 is association/verification only and **never any payment, swap or call target**. Keep literal associated addresses visible; no name substitution forbidden by the standard.

### 8.6 Universal Resolver → schema → model call, not cosmetic

Use pinned ENSv2-ready viem ≥2.35.0; normalized names, `getEnsText`/`getEnsAddress` and manual ENSIP-24 `data` through `resolve(DNS(name),calldata)`. Universal Resolver comes solely from `client.chain.contracts.ensUniversalResolver.address`; fail if unavailable. No app literals for Registry/Resolver/model/adapter/wallet/topic/endpoint/schema/price or model hashes; no owner-manifest fallback. Name input, transport and protocol/chain-library metadata are bootstrap, not discovered values ([readiness](https://docs.ens.domains/web/ensv2-readiness), [app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers), [Universal Resolver](https://docs.ens.domains/resolvers/universal), [ENSIP-24](https://docs.ens.domains/ensip/24)).

1. Resolve root directory index at a captured Sepolia block. Task selection chooses the **resolved** model subname, not a hard-coded dropdown map.
2. Resolve selected child task/kind/version/model-hash/I/O schemas/context and exact execution-chain multicoin address through UR. Validate name/root, task, ABI/view-only capability, input bounds, code/weights/artifact identity and chain. Fetch only integrity-checked bounded schema content; do not execute schema scripts or arbitrary calldata.
3. Encode from the resolved schema using reviewed bounded codecs; call that **ENS-resolved model contract** live, validate/decode output and show task→name→chain→address→schema→actual return provenance. The BNN is the existing `ISentinelBNN.evaluate(uint64[3])` model; its twin addresses drive identical-input proof. A distinct verified transformer/ML entry supplies an advisory task result, never replaces the immutable hook/executor BNN or grants trading authority.
4. At least **two distinct real models** must pass actual inference. Candidate second model: existing `ByteChatV20.nextToken(bytes)→(uint16,int32)` with validated real tokenizer/history/weights. Treat it as advisory decision context, not a trained risk classifier; artifact/ABI/tokenizer/conformance and a deployment usable by the live client are upstream build gates. Two aliases of one BNN, a mock endpoint, empty code or a dummy return fails.
5. An authorized directory-route/record edit changes a real selected model call after refresh **without rebuilding** the app. Re-resolve before transaction preview/broadcast; stale responses cannot overwrite current name/snapshot. Invalid/missing/foreign-root/unsupported schema or chain/hash mismatch blocks, never falls back.
6. Retain live guarded-action preview/authorized receipt and HCS links from resolved root adapters. Payments, if enabled, use root preference+root payable record, with verified x402 payTo mapping. Model inference remains read-only; ENS resolution grants neither custody nor authorization.

Publish a real hosted HTTPS live link; fresh headless browser with real RPC (no record/model mocks) MUST resolve directory, call both models and prove BNN twins. Video alone cannot qualify. ENS owner/RPC compromise can redirect records; frozen schema verification and explicit transaction confirmation constrain but do not eliminate owner trust. Resolved HTTPS/CCIP services remain off-chain, not “on-chain execution” of content.

### 8.7 Component → ENS criterion mapping

| Component | ENS requirement / spec criterion | Checkable evidence |
|---|---|---|
| User-chosen root + UserRegistry model subtree | Registered/resolvable discovery; E1/E5 | Root authority/receipt, ≥2 model entries, each exact name/resolver/records; wildcard degraded mode explicit |
| Root directory index + task routes | Agent/model discoverability is load-bearing; E2/E5/E8 | Live index drives model choice; route edit changes actual inference call without rebuild |
| Per-model multicoin records + I/O/frozen hash bundle | No hard-coded values, multichain model discovery; E2/E8/E9 | BNN Sepolia/Hedera address reads and raw returns; second distinct model inference; schema/code/weight binding |
| Dedicated resolver + key/coinType EAC | Constrained per-model self-maintenance; E7 | Deploying key positive update, forbidden root/other-model/frozen-key tests, revocation; no shared-resolver name-scope claim |
| Root ENSIP-26/28/31 + explicit payable records | Correct identity/payment standards; E3/E4 | Live text/data/17-byte round-trip, supported consent verification; account list never target |
| Hosted resolving/routing client | Functional live link, not cosmetic/video; E6/E8 | Fresh headless real-RPC two-model flow, BNN twin proof, guarded preview/receipt, visible fail-closed cases |

## 9. x402 earn/spend bonus, independently removable

Use x402 V2 HTTP `PAYMENT-REQUIRED`, `PAYMENT-SIGNATURE`, `PAYMENT-RESPONSE`; the resource server mediates facilitator `/verify` and `/settle` ([x402 HTTP flow](https://docs.x402.org/core-concepts/http-402), [facilitator](https://docs.x402.org/core-concepts/facilitator)). Optional resource API returns actual BNN chain/model/input/score evidence; do not ship the research note's hardcoded SAFE/0.95 response.

Pin matched packages `@x402/core`, `@x402/hedera`, `@x402/express`, `@x402/fetch`; client/server schemes are separate **subpath imports** within `@x402/hedera`. Hedera exact network is `hedera:testnet`, HBAR asset **`0.0.0`** ([Hedera constants](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/constants.ts)). Charge via **`price:{amount:"100000",asset:"0.0.0"}`** for the example 0.001 HBAR, not a dollar shorthand assumed to mean HBAR; the raw asset object and money conversion follow distinct paths ([server scheme](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/exact/server/scheme.ts), [asset validation](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/utils.ts)). Exact desired amounts remain user-budget decisions.

Client explicitly calls `setSpendControls({allowedAssets:[{network:"hedera:testnet",asset:"0.0.0",maxAmountPerPayment:"100000"}]})`, adds a durable aggregate budget and approved service/recipient list, and checks settlement before recognizing expense ([Blocky402 client example](https://blocky402.com), [buyer quickstart](https://docs.x402.org/getting-started/quickstart-for-buyers)). Cost-first demo purchases a genuine external input from the agent's own account; disclose whether that input affects strategy selection or is merely an auxiliary paid report, and do not imply the BNN requires it.

Facilitator **`https://api.testnet.blocky402.com`**, no API key according to its docs; discover current `extra.feePayer` from `/supported`, not a hardcoded `0.0.7162784` copied from research. Availability is not successful settlement evidence ([quickstart](https://blocky402.com/docs/quickstart), [supported endpoint](https://api.testnet.blocky402.com/supported)). The settlement tx ID identifies the **facilitator fee payer**, not necessarily the customer; read transfer debits/credits to identify economic sender and recipient ([exact Hedera scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)).

For revenue, an independently operated counterparty pays for delivered work. Different addresses do **not** prove independent ownership: document counterparty/team attestation and exclude all disclosed builder-controlled accounts. Funding from the builder, refunds, self-payments, and demo transfers are never earned revenue. Include actual HashScan receipts, payer/payee and delivered-work evidence in HCS ledger; label **testnet nominal revenue**, not realized profit. If no external buyer arrives, report revenue zero and do not claim Most Profitable hard-bar completion. Missing facilitator, paid input or buyer cannot block core swaps/ENS.

## 10. Trust boundaries and failure policy

| Boundary | Trusted party / failure | Containment |
|---|---|---|
| Artifact/export/compiler | Publisher could swap weights or schema | Full SHA/keccak/code identities, strict loading, reproducible fixture comparisons, no upgrade setter |
| Admitted features | Fixture publisher chooses synthetic inputs | On-chain binding to actor/params; disclosed synthetic-only scope; no free arbitrary hookData |
| Uniswap | Hook sees router, not EOA; router may be spoofed | One authorized minimal router, active actor binding, manager-only callback/hook, parameter checks, replay/expiry tests |
| Hedera custody | Agent signer can spend inventory | On-chain route/recipient/amount budgets, bounded funding, approval/pause, independent worker cap; no unlimited generic executor |
| LZ policy | Owner/delegate/DVNs compromised, messages delayed | Peer/endpoint validation, monotonic snapshots, identity checks, TTL fail closed, explicit pending version; core separately demonstrable |
| HCS relay | Omission, duplicate or false audit assertion | Cursor/dedup/retry; actual receipt links, attribution, sequence/hash chain, no claim HCS certifies truth |
| ENS / RPC / endpoints | Name owner or RPC redirects/returns stale data | Resolve live, validate identities/chains, explicit confirmation, no hardcoded fallback, no secret exposure to resolved endpoint |
| x402 | Untrusted merchant/facilitator or duplicate payment | Validated `payTo`, limits, settlement status, receipt-based dedup, independent counterparty evidence; bonus only |

The BNN is deterministic and still may be wrong about risk. Do not equate the deterministic result with a security proof, probability, attestation of live data, or guarantee of profitability.

## 11. Component → sponsor criteria and evidence gates

| Component | Sponsor criterion addressed | Required evidence / non-claim |
|---|---|---|
| Dual BNN + conformance harness | Core technical differentiator; Hedera smart/useful on-chain decision story | Equal model/data/runtime hashes and live same-word margin/score; synthetic scope disclosed |
| Uniswap hook/router/pool | Uniswap stack integration; LP protection framing | Allowed swap receipt; rejected swap and decoded error; unchanged token/pool effects on rejection; local BNN/policy call pointers |
| Uniswap administrative deliverables | Mandatory brief criteria | Public OSS repo/license; **FEEDBACK.md**; completed **[Developer Feedback Form](https://developers.uniswap.org/hackathon-feedback)** linking it; README source links with final exact contract lines. Form needs user review/authorization for personal fields/submission. |
| HederaRiskExecutor→SaucerSwap | **Smartest DeFi hard bar: agent decides and executes ≥1 DeFi action on Hedera** | Causal decision→protective swap, actual positive output/balance deltas, receipt and HashScan; Sepolia rejection alone does not qualify |
| Spend approval + HCS ledger | Hedera guardrails and audit bonuses | Deny/large-approval tests and actual expenses; HCS is audit, not cap enforcement |
| HCS-10/11/**14** | Agent discoverability/coordination; explicitly named identity enhancement | Genuine registry/profile/account anchoring; canonical UAID verification; working peer connection if coordination claimed; not invented ERC-8004 deployment |
| LZ OApps | Cross-chain live-policy/coordination enhancement, not a targeted LZ prize | Hook outcome changes only after real Hedera-origin delivery; GUID and both receipts; HCS relay described honestly |
| ENS model-directory/subtree/live router | ENS discovery obviously improves behavior; no-hardcoded-values functional live demo | User-chosen root + ≥2 distinct real model entries; live task→subname→schema/ENSIP19 address→actual inference; BNN twins; isolated EAC tested or owner-only mode disclosed; correct payment/association separation and fresh hosted headless check |
| Optional x402 paid input | Hedera pays for its own data enhancement | Agent-account debit, external delivered input, actual settlement/HCS cost |
| Optional x402 customer | Most Profitable earns **and** spends hard bar | Independent non-builder payer, delivered work, both earn/spend receipts, nominal testnet ledger; no external customer means not complete |

## 12. Strategy-review must-fix closure and outstanding build risks

### Design closures (not implementation PASS)

1. D1 payment bytes corrected and byte-counted in §8.4; live ENSIP-31 native-asset convention cited; round-trip/malformed/live tests mandatory.
2. D2 root ENSIP-19 payable + ENSIP-31 preference separated from ENSIP-28 associations in §8.5–6; model targets from child ENSIP-19, adapters from validated root context; owned accounts never any call target.
3. D3 commits explicit HCS-14 in §7; ERC-8004 not assumed Hedera-deployed, registry/profile evidence remains required.
4. Core/wow/stretch tiers and severability in §1; LZ/x402 cannot cannibalize native DeFi, deterministic BNN or live ENS.
5. Native causal BNN→action→receipt→HCS plus preflighted single-hop fallback in §5; no fictional liquidity or substitute transfer.
6. LZ genuinely feeds hook policy, with explicit release/cut behavior and off-chain verdict→HCS relay in §6.
7. Encoding/trust boundary, identical packed input, runtime/model identities, 15M gas and chain-independent math in §3; corrected HBAR boundaries in §5–6.
8. All three Uniswap admin items are explicit gates in §11, not an optional TODO.

Additional research defects corrected: WHBAR **token versus contract ID**; LZ Solidity `.toBytes()` and Ownable constructor omissions; exact native fee/RPC conversion; reverted hook logs cannot be mirrored automatically; ENS note's literal Universal Resolver address contradicts its no-hardcoding promise; coinType 60 is not an unambiguous multichain Sepolia address; scope of proof is conformance, not formal all-input verification.

### Verify-first risks, owners, and stopping conditions

| Risk / open question | Close before claiming success |
|---|---|
| Frozen BNN suitability and semantic category→deployed-token mapping | Preserve synthetic-only scope and schema digest; approve the concrete mapping/fixtures, do not retrain silently |
| Gas/endian/signed threshold correctness; identical inference runtime | Differential traces, compiler pin, actual testnet execution/gas and full hashes |
| v4 template/core/periphery HookMiner version mismatch; CREATE2 factory presence | Resolve pinned imports, real factory code and constructor-salt address, no enlarged local limit masking deployment failure |
| Hedera testnet liquidity, alias, HTS contract association, minimum output | Actual router/token state, quotes and small primary/fallback test trades; no liquid route blocks the Hedera milestone |
| LayerZero library/DVN/Executor supported path and tinybar fees | Read exact deployed configs, quote/send/delivery both directions, GUID-linked receipts and policy-dependent revert; endpoint alone is insufficient |
| HCS-14 registry/profile anchor and standards SDK version | Actual discoverable registry, account memo/profile, canonical recomputation; sponsor interpretation confirmed |
| User-chosen ENS root; registrar token/price; UserRegistry/dedicated model resolvers/EAC | Known sentinel.eth unavailable, user-approved base required; pin CLI/ABI/init/salts/roles and verify receipts/UR; key scopes are instance-wide, not name-wide. Failure→owner_only_wildcard, no EAC claim. |
| Additional real model + frozen schema/weight identity | Verified distinct artifact/ABI/tokenizer/chunks/deployment/conformance from model owner; content-addressed schema retrieval and bounded codecs. Missing second model blocks directory live demo, never mocked. Fresh Fable PASS required for this material revision. |
| viem data-record/CCIP-Read and secp256k1 Hedera consent support | Live text/address/data round-trip and signature verification; no fabricated association or constant fallback |
| ENS live site availability and changing records | Headless fresh browser resolves and acts on updated records; functional hosted link required |
| x402 pinned API maturity, facilitator and independent customers | Verify exact raw HBAR price parsing/limits; real external cost and independently owned customer's receipt; no fictitious profit |
| Event/prize current rules, Uniswap form and user budget | Human-confirm sponsor wording; user-approved caps/approval keys and authorized feedback-form submission |

**Verification status for this artifact:** source inspection, official-document fetching, artifact metadata/size inspection, and documentation consistency checks only. Runtime tests, contract deployments, swaps, ENS registration, HCS submissions, LZ deliveries and payments are **not performed** by this architecture step. Separate spec-review PASS and implementation review/local verification remain required before declaring any component done.
