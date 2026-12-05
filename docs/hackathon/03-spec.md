# 03 — Sentinel specification

> Status: **research-grounded specification candidate; implementation BLOCKED pending spec review and user design approval**. Date: 2026-12-05. Derived from `[evm-risk-guard]/docs/hackathon/01-architecture.md` and its architecture-review PASS, not a deployment claim. Read the brief and all five research notes before drafting. Re-fetched official protocol documentation and source; directly inspected the repo's BNN/export/data-loader code. This step creates documentation only: no installs, code, registrations, swaps, payments, commits, or form submissions.
>
> Normative **MUST** statements below define Sentinel requirements. **External** marks an interface defined by a cited standard/vendor. **Proposed** marks a project interface/schema specified here, not an ABI claimed to exist in a vendor's docs. Source links beside proposed interfaces establish the underlying integration/ABI rules, not the invention of a standardized Sentinel contract. Mutable upstream branches must become pinned revisions before implementation.

## 1. Intent, goals, scope and non-claims

### 1.1 Intent and goals

Build an opt-in, synthetic-context DeFi risk guardian around the existing integer-only **192→256→96→1 BNN**. Its differentiator is one frozen, verifiable inference artifact running locally on both Ethereum Sepolia and Hedera testnet, not a remote model verdict. The Sepolia pool calls the local BNN synchronously; the separate Hedera agent decides on and actually executes a protective SaucerSwap action. ENS discovery must change how the live client finds and invokes the system. HCS provides receipt-linked decision and cost audit. LayerZero asynchronously carries policy that changes the hook's decision, and separately carries evaluation evidence back toward HCS.

**G1 — Deterministic spine:** same admitted three uint64 words and same frozen model produce exactly equal signed margin and score in Python, local Solidity, Sepolia and Hedera. Equal outputs over a corpus are conformance evidence, not a formal exhaustive proof.

**G2 — Atomic local gate:** a configured Uniswap v4 pool permits only admitted, risk-allowed swaps; `risk`, `defer`, stale policy and invalid context revert the whole swap. No cross-chain request inside `beforeSwap` ([Hooks source](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)).

**G3 — Native Hedera DeFi:** an unsafe observation causes the agent to select a distinct, independently allowed protective trade; the executor gates and executes that actual trade on Hedera. A Sepolia rejection, simple transfer, failed trade, quote or simulated receipt does not satisfy this goal ([SaucerSwap exact-input integration](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-tokens)).

**G4 — ENS is load-bearing:** user-chosen registered root, ≥2 distinct model subnames, explicit multichain model addresses and frozen hash/I/O schemas drive live task routing→actual inference. Per-model dedicated-resolver EAC is a verified enhancement with explicit owner-only degraded mode. No hard-coded discovered values; functional hosted URL/fresh headless check, not video alone ([ENSv2 app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers)).

**G5 — Auditable bounded agent:** bounded inventory, on-chain trading caps, approval for large actions, pause, nonce/route/recipient restrictions, HCS identity and receipt-reconciled costs. HCS is an audit mechanism, not spend enforcement ([HCS submissions](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)).

**G6 — Honest optional earn/spend:** first wire a real external paid input, then attempt an independently operated customer's payment for delivered work. Testnet nominal receipts are never described as realized profit. No external buyer means revenue zero and incomplete Most Profitable hard bar ([Hedera exact payment scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)).

### 1.2 Scope tiers

| Tier | Included | Gate / cut behavior |
|---|---|---|
| Core 3, MUST ship | Frozen BNN/export/fixtures; two verified deployments; live proof harness; dedicated guarded Sepolia pool/router; actual Hedera protective swap; enforced guardrails; decision/cost HCS audit; registered ENS identity/fleet and live resolving client; Uniswap administrative artifacts | Missing core evidence blocks that claim. Never swap simulation for execution. |
| Explicit identity enhancement | HCS-10 communication/discovery, HCS-11 profile, **HCS-14** identity | New official-source conflicts in §2/§8 must be resolved before claiming full standards conformity. HCS-11 alone is not the explicitly named HCS-14 enhancement. |
| Load-bearing cross-chain milestone | Hedera policy source → Sepolia enforcement via LZ V2; Sepolia evidence → Hedera OApp → off-chain HCS relay | Must pass real bidirectional pathway delivery tests. An honest core-only release may omit this milestone, but cannot claim to fulfill the brief's load-bearing LZ feature. No local write may pretend to be LZ delivery. |
| Bonus / stretch | x402 own-account input spend, independent buyer revenue, Most Profitable entry; verified per-model ENS EAC self-maintenance with explicit owner-only fallback; ENSIP-25 actual registry attestation; mainnet | Two-model ENS directory/routing/live link remains core and cannot be cut. EAC unverified→E7 incomplete, no self-maintaining-fleet claim. No revenue dependency for core demo. |

The scope follows the brief's Core 3 + wire Most Profitable tiering, not new user authorization. Prize descriptions are the brief's user-pasted requirements; public ETHGlobal prize criteria were not independently verified. Live prize page/sponsor confirmation remains a pre-submission gate.

### 1.3 Non-goals

- No transformer/chatbot retraining or replacement of core `artifacts/model.json` with v2. A separately frozen existing transformer/ML model is allowed as an advisory directory entry with verified deployment/schema/conformance; it does not alter core decision authority. No probabilistic calibration, real-fraud/toxic-flow accuracy claim, production custody or profitability guarantee.
- No live USD/history oracle, arbitrary token universal classifier, permissionless context publisher, exact-output/multi-hop/general-multicall guarded router, cross-chain asset bridge or atomic cross-chain swap.
- No remote Hedera inference during Sepolia `beforeSwap`, on-chain HTTP, on-chain HCS writer, fabricated ERC-8004 Hedera deployment, independently owned subname tokens unless actually registered, or session-wallet/EAC scope expansion without reviewed changes.
- No chart/UI visual design in this spec. Functional requirements apply regardless of styling.

### 1.4 Anti-goals and precise claim language

- **Never** sell synthetic historical/USD inputs as authenticated live risk data. `riskguard/features.py` uses synthetic identifiers `0x…01`–`0x…08`, not venue tokens. Context admission is trusted and disclosed.
- **Never** say the entire system is serverless: only BNN evaluation requires no backend, floating point or external feature oracle once its packed input is supplied. Scheduling, fixture preparation, signing, quoting, HCS relay, HTTP services and optionally CCIP-Read are off-chain.
- **Never** allow trader-supplied `hookData` to select arbitrary score-producing words, use `tx.origin` for the end user, or hard-code fallback identities/endpoints after ENS failure.
- **Never** count builder funding, self-payment, refunds, simulated revenue or facilitator fee-payer ID as evidence of an independent customer.
- **Never** claim a reverting hook left durable denial events; EVM REVERT rolls back state and logs ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)).

## 2. Source hierarchy, corrections and research gates

Official docs/source take precedence over the brief's infrastructure list. Repo source defines existing BNN math/serialization; project proposals are not retroactively vendor facts. Architectural choices remain proposals awaiting user approval.

| Item | Normative resolution / unresolved boundary | Official source |
|---|---|---|
| Hedera “10M gas/tx” | Docs currently give **15,000,000 per transaction**. Adopt **10,000,000 as Sentinel's conservative target budget**, not the asserted protocol cap; measure BNN plus adapter plus venue. Above 10M needs explicit reviewed budget relaxation, never above active chain cap. | [gas fees](https://docs.hedera.com/evm/development/gas-fees) |
| “24KB” | Runtime MUST be ≤24,576 bytes as a conservative EIP-170 bound; creation/initcode plus transaction envelope MUST separately fit active Hedera config. Docs describe approximate ~24KB creation/~128KB call envelopes as configurable, not interchangeable guarantees. | [deployment constraints](https://docs.hedera.com/evm/development/deploying), [EIP-170](https://eips.ethereum.org/EIPS/eip-170) |
| Broken/different opcodes | Current docs list COINBASE as fee-collecting account `0.0.98`, not zero; SELFDESTRUCT transfers assets subject to restrictions, not “always reverts”; BASEFEE returns zero. BLOCKHASH/PREVRANDAO exact current behavior remains insufficiently confirmed by this fetch. Exclude **all** chain-state/randomness/fee opcodes from BNN evaluation irrespective of behavior. | [current table](https://docs.hedera.com/evm/development/deploying) |
| HBAR denomination | Solidity/HAPI use tinybars (8 decimals); RPC `value`/balances use weibars (18). ABI arguments/raw return integers are not relay-rescaled. | [HBAR decimals](https://docs.hedera.com/evm/differences/hbar-decimals) |
| WHBAR identity | Current testnet WHBAR **contract `0.0.15057`**, **HTS token `0.0.15058`**. Research's use of contract ID in token paths is superseded. | [SaucerSwap contracts](https://docs.saucerswap.finance/developers/contracts) |
| ENS data | `payment-preference` and `accounts[...]` are ENSIP-24 **data**, not text. Research's malformed payment hex and literal Universal Resolver example MUST NOT be copied. Correct bytes in §9. | [ENSIP-24](https://docs.ens.domains/ensip/24), [31](https://docs.ens.domains/ensip/31), [app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers) |
| LayerZero snippets | Stock `_payNative` requires exact equality; Solidity options already return bytes (no `.toBytes()`); OApp + current OZ requires Ownable initialization. Verdict delivery → HCS needs an off-chain SDK relay. | [OAppSender](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppSender.sol), [OptionsBuilder](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol), [OApp](https://docs.layerzero.network/v2/developers/evm/oapp/overview) |
| HCS-14 canonicalization — **NEW BLOCKER R-ID1** | Standard says lexicographically sorted JSON keys. Current SDK source explicitly orders `skills,name,nativeId,protocol,registry,version`, not lexical `name,nativeId,protocol,registry,skills,version`. These produce different hashes. Pin compatible code and resolve discrepancy with standards maintainers; do not label both the same canonical identity. | [HCS-14](https://hol.org/docs/standards/hcs-14), [exact canonical source](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-14/canonical.ts) |
| HCS-11 UAID — **NEW BLOCKER R-ID2** | HCS-11 says profiles shall include `uaid:did:...`; HCS-14 canonical-object `createUaid` returns `uaid:aid:...`. SDK HCS-11 `uaid?:string` accepting either is NOT standards conformity. Do not silently substitute prefixes/invent a resolvable DID. | [HCS-11](https://hol.org/docs/standards/hcs-11), [HCS-14 DID implementation](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-14/did.ts), [HCS-11 SDK types](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-11/types.ts) |
| x402 pricing | Use explicit `{amount,asset}` smallest-unit price. Research plain strings/hardcoded verdict/confidence/fee payer are not the specification. | [Hedera server scheme](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/exact/server/scheme.ts) |

**R-ID1/R-ID2 are material unresolved details of the identity design, not permission to change it.** Parent must resolve them in architecture, obtain fresh Fable PASS for material changes, then update this spec before identity implementation. Core contract design remains separable; no product build begins merely because this document exists.

### Research performed and limitations

Read all five local research notes; re-fetched official Uniswap, ENS, Hedera, SaucerSwap, LayerZero, HCS standards/SDK, x402 and Blocky402 documentation/source. Used source code rather than generated summaries for the HCS-14 ordering and Solidity-options discrepancy. Recomputed artifact hash/sizes and ENS bytes locally. Read-only Mirror Node queries confirmed SaucerSwap router and Hedera LZ endpoint identity in §3. No chain write occurred.

Web-search discovery was attempted through Google and Bing using generic protocol-only queries; it returned errors/unrelated results and **was not accepted as evidence**. No dedicated WebSearch tool was exposed. Research quality here rests on live primary docs/source, not invented search results. Uniswap docs redirected to their `llms.mdx` route; that route was fetched. LayerZero Hedera deployment pages returned metadata without full worker tables: absence is a build risk, not worker-address confirmation.

## 3. Networks, repo boundaries and deployment manifest

| Network / dependency | Value and verification boundary | Source |
|---|---|---|
| Ethereum Sepolia | EVM chain `11155111`; v4 PoolManager `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`; PositionManager `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4`. Check actual code before broadcast; addresses are not assumed equal across chains. | [official deployments](https://developers.uniswap.org/docs/protocols/v4/deployments) |
| Hedera testnet | EVM chain `296`, RPC `https://testnet.hashio.io/api`, explorer `https://hashscan.io/testnet`; Hashio testing-only availability. | [relay](https://docs.hedera.com/hedera/core-concepts/smart-contracts/json-rpc-relay), [testnet](https://docs.hedera.com/hedera/networks/testnet) |
| SaucerSwap V2 | Router `0.0.1414040`, QuoterV2 `0.0.1390002`; native IDs are not guessed EVM aliases. Current read-only router query returned `evm_address=0x0000000000000000000000000000000000159398`, `deleted=false`. This verifies identity, **not ABI/liquidity/trade success**. | [contracts](https://docs.saucerswap.finance/developers/contracts), [live router record](https://testnet.mirrornode.hedera.com/api/v1/contracts/0.0.1414040) |
| LZ Hedera testnet | EID `40285`, EndpointV2 `0xbD672D1562Dd32C23B563C989d8140122483631d`; research checked pinned `lz-definitions` v4.0.18. Current Mirror Node confirms contract `0.0.4339808`, same alias and `deleted=false`; MUST re-read endpoint `eid()` and bytecode during preflight. | [official deployment reference](https://docs.layerzero.network/v2/developers/evm/technical-reference/deployed-contracts), [Hedera deployment page](https://docs.layerzero.network/v2/deployments/chains/hedera-testnet), [live record](https://testnet.mirrornode.hedera.com/api/v1/contracts/0xbD672D1562Dd32C23B563C989d8140122483631d), local `research/layerzero.md` |
| LZ Sepolia | EID `40161`, EndpointV2 `0x6EDCE65403992e310A62460808c4b910D972f10f`; EID ≠ EVM chain ID. | [getting started](https://docs.layerzero.network/v2/developers/evm/getting-started) |
| ENS | Name/records on Sepolia; obtain canonical Universal Resolver from pinned chain-library metadata, current per-name resolver from discovery. No literal Registry/Resolver address in application. | [ENS deployments](https://docs.ens.domains/learn/deployments), [app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers) |
| x402 | Facilitator `https://api.testnet.blocky402.com`; discover `/supported` live. Network `hedera:testnet`, native asset `0.0.0`. Current advertised support is availability only, not settlement. | [Blocky quickstart](https://blocky402.com/docs/quickstart), [supported](https://api.testnet.blocky402.com/supported), [Hedera constants](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/constants.ts) |

Existing reuse paths, all absolute:

- `[evm-risk-guard]/riskguard/features.py` — exact validation, field order and bipolar encoding.
- `[evm-risk-guard]/riskguard/inference.py` — exact packed XNOR/SWAR/threshold/margin/score reference.
- `[evm-risk-guard]/riskguard/artifact.py` and `[evm-risk-guard]/artifacts/model.json` — strict artifact, canonical SHA-256 and LE payload.
- `[evm-risk-guard]/riskguard/cli.py` — synthetic scope and allow/risk/defer zone classification.
- `[evm-risk-guard]/smollm-onchain/contracts/ByteChatV20.sol` and `Int8TokenTransformer.sol` — STOP-prefixed data validation/load pattern. Reuse only length/prefix/hash/`extcodecopy` machinery, not transformer headers/math or conflicting historical comments.
- `[evm-risk-guard]/smollm-onchain/hedera-deploy/deploy-v20.mjs` — reference only for dry-run/network/spend/receipt practices; no copied signer, account, credentials, budgets or fallback gas assumptions.

**Proposed implementation homes:** BNN beside `smollm-onchain/contracts/`; export/conformance beside `riskguard/`; isolated pinned v4 Foundry workspace; agent/relay alongside Hedera tooling; separate static live ENS client. Implementation plan chooses actual filenames after review. Existing unrelated/untracked experiments must remain untouched.

**Proposed deployment manifest v1** MUST contain chain IDs; addresses/native IDs; full artifact SHA-256; schema hash; payload/runtime keccak hashes; full inference code hash; compiler/optimizer/metadata/EVM target/dependency revisions; admitted category→actual venue-token mapping; router/executor/registry/OApp/owner/delegate identities; actual HCS topics/UAIDs; quote-verified routes/fees/token decimals; policy source/received versions; budgets; receipt/explorer links. Unknowns are absent/blocked, never `0.0.x` demo values. Deployment configuration may record verified venue addresses, but the browser obtains Sentinel configuration from ENS. No secrets in manifest/HCS.

## 4. Frozen BNN, encoder and artifact interfaces

### 4.1 Source-defined mathematics and wire format

Source: the absolute repo paths above. These are existing **project facts**, not externally documented neural-network interfaces. Solidity ABI behavior follows the [official ABI specification](https://docs.soliditylang.org/en/latest/abi-spec.html); signed widening/masks must be explicit ([Solidity types](https://docs.soliditylang.org/en/latest/types.html)).

- Frozen artifact SHA-256: **`c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`**, locally recomputed from sorted compact JSON excluding `digest` and matched to source artifact.
- Architecture `192→256→96→1`; logical lanes 64 bits, +1 bit=1, −1 bit=0, LSB-first row-major packing.
- For fan-in `f`: `matches = sum(popcount((~(x XOR w)) AND laneMask AND finalPartialMask))`; signed `dot=(matches<<1)-f`; hidden activation +1 iff `dot>=signedThreshold`. Output fan-in 96 MUST mask last lane to low 32 bits.
- SWAR popcount MUST match `inference.py` shifts/masks/add/subtract, no floating point or multiplication in neuron arithmetic. Exactly **1,154 word XNOR/popcount operations**, not a gas measurement.
- Signed `margin=finalDot-finalThreshold`; signed `score=clamp(512+(margin<<2),0,1000)`. Clamp before casting to uint16; int16 thresholds sign-extended before compare. Valid source thresholds bound hidden/output ranges; final margin remains representable in int32.
- Fixed artifact display zones: `score<=488` allow, `score>=552` risk, otherwise defer. Effective policy may **tighten** allow threshold to any `0…488`; cannot weaken it. If tightened, a previously artifact-allow input can be policy-denied; display both reasons, not a changed BNN score.

**Proposed payload v1:** concatenated decoded `packed_weights[0]`, `[1]`, `[2]`, `neuron_thresholds`, with no transformer header.

| Offset | Length | Interpretation |
|---:|---:|---|
| 0 | 6,144 | 256×3 little-endian uint64 weights |
| 6,144 | 3,072 | 96×4 little-endian uint64 weights |
| 9,216 | 16 | 1×2 little-endian uint64 output weights |
| 9,232 | 706 | 353 signed int16 LE thresholds, hidden0 then hidden1 then output |
| Total | **9,938** | One payload; STOP-prefixed runtime **9,939** bytes |

One data contract suffices. Constructor MUST reject wrong runtime size/hash or first byte !=`0x00`. Copy payload from runtime offset 1. Model SHA-256, schema hash, payload keccak, data-runtime keccak and inference-runtime keccak are distinct named identities; no invented digest values. Externally callable data contract has **no ABI/functions**; its STOP-only execution must have no side effects. Code-hash checking follows the repo pattern and [EXTCODEHASH semantics](https://eips.ethereum.org/EIPS/eip-1052).

### 4.2 Proposed BNN public ABI

```solidity
constructor(address dataContract, bytes32 expectedDataRuntimeHash,
            bytes32 artifactSha256, bytes32 schemaHash);
function evaluate(uint64[3] calldata words)
    external view returns (int32 margin, uint16 score);
function modelHash() external view returns (bytes32); // artifact SHA-256 bytes
function schemaHash() external view returns (bytes32);
function dataContract() external view returns (address);
function dataRuntimeHash() external view returns (bytes32);
```

Names/types above are **Sentinel proposed ABI**, grounded in existing BNN math and Solidity ABI rules, not a vendor contract. Chain-local pointer/hash values MUST use constructor-written storage without setters or chain-varying immutable patching. Compile one inference artifact once and deploy it twice; require identical inference runtime code hash and identical data runtime code hash even though addresses/storage differ. No proxy, owner/upgrade method or mutable model. Forbidden in `evaluate` call graph: time, chain ID, randomness, block hash/coinbase, gas-price/base-fee, venue balance/history, external feature oracle or cross-chain call. Standard loop/index/memory operations do not change the integer-only inference claim.

### 4.3 Proposed encoder and context input schema

Raw fixture is exactly `features.py`'s 11 integer fields in this order: `account_age_days`, `tx_amount_usd`, `historical_avg_usd`, `tx_count_24h`, `tx_count_30d`, `historical_total_usd_24h`, `balance_usd_before`, `unique_recipients_30d`, `recipient_age_days`, `prior_pair_count_30d`, `minutes_since_last_tx`; plus `token_in`,`token_out` synthetic identifiers.

For each field append 16 bits for thresholds `2^k`, k=`0…15`: reached →1, else0. Append 16 one-hot category bits. Reject missing/unknown keys, bool/float/string numeric inputs, values outside `0…65535`, malformed/identical addresses, count inconsistencies and unknown categories. Preserve source's unordered token-pair lookup; do not assume direction changes its encoded category. The implementation MUST strict-load the source artifact and additionally compare frozen token/field/category identities against expected schema, rather than assume its generic loader enforces every proposed schema requirement.

**Proposed `schemaHash`** is keccak256 of UTF-8 compact lexicographically keyed project-schema JSON specifying field order, numeric domain/validation, threshold list, bit packing, frozen category semantics and versioned actual venue-token mapping. SHA-256 artifact identity remains unchanged by mapping; schemaHash changes if mapping changes. Freeze exact canonical JSON bytes in fixture evidence before deployment. This is a Sentinel hash rule, not HCS-14 canonicalization. Both chains MUST use the same semantic mapping table encompassing their different venue tokens.

## 5. Admitted context, local policy and guarded Sepolia interfaces

### 5.1 Proposed common ContextRegistry ABI

```solidity
struct Context {
    uint256 chainId;
    address actor;
    address adapter;
    bytes32 venueId;     // Sepolia pool ID or Hedera approved route ID
    bool zeroForOne;    // Sepolia direction; false for Hedera path-defined route
    uint256 amountIn;
    uint256 minAmountOut;
    uint64 expiresAt;
    uint64 nonce;
    uint64[3] words;
    bytes32 modelHash;
    bytes32 schemaHash;
}
function register(Context calldata ctx) external returns (bytes32 contextId);
function getContext(bytes32 contextId) external view returns (Context memory);
function revoked(bytes32 contextId) external view returns (bool);
function consumed(bytes32 contextId) external view returns (bool);
function revoke(bytes32 contextId) external;
function consume(bytes32 contextId) external;
```

**Proposed** project ABI; tuples are encoded under [Solidity ABI rules](https://docs.soliditylang.org/en/latest/abi-spec.html). Only configured fixture publisher may register/revoke; only the context's configured adapter may consume. Registry validates local `chainId`, nonzero actor/adapter, matching model/schema, future expiry, positive amount/min output, supported venue and unused publisher/actor/nonce namespace. Proposed ID=`keccak256(abi.encode("SENTINEL_CONTEXT_V1",ctx))`. No overwrite/re-registration of an existing ID, no payload mutations. Revoke/consumed flags are separate state. Context IDs differ across chains; proof compares **words and model**, not context ID.

Contexts MUST bind actual actor, adapter, exact input, minimum output, direction/route, expiry and nonce. The hook receives only `abi.encode(contextId)` (exact 32B), never free packed words. Before execution, adapters check registered/not revoked/not consumed, parameters match, then atomically consume. Failed swap reverts consume/budget changes. No history/USD truth is implied by registration. This boundary is trusted synthetic admission and remains visibly labeled.

### 5.2 Proposed policy read interface

```solidity
function policyState() external view returns
    (uint64 version, uint64 validUntil, uint16 allowCutoff,
     bytes32 modelHash, bytes32 schemaHash);
function isBlocked(uint256 targetChainId, uint8 subjectType,
                   bytes32 subjectId) external view returns (bool);
```

`subjectType`: proposed 1 actor (zero-left-padded 20-byte EVM address), 2 venue (`venueId`). This is a project enum, not cross-chain address equivalence. Default absent policy is version 0 and **deny**; bootstrap local policy may be used only as explicitly labeled local core mode. Source policy owner is trusted; Sepolia mirror writer MUST be only the configured OApp, not a public setter. Policy expiry/wrong identities/pause blocks execution. Tightening/complete snapshots specified in §7.

### 5.3 External Uniswap ABI and hook permissions

OpenZeppelin `@openzeppelin/uniswap-hooks/base/BaseHook.sol`, pragma `^0.8.26`, constructor validates address permissions; inherited `beforeSwap` is PoolManager-only ([BaseHook source](https://github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol)). Pin compatible core/periphery/OZ revisions before compiling; mixed old `IPoolManager.SwapParams` imports are forbidden.

```solidity
// External Uniswap-defined types, source: v4-core src/types/PoolOperation.sol
struct SwapParams {
    bool zeroForOne;
    int256 amountSpecified; // negative exact input, positive exact output
    uint160 sqrtPriceLimitX96;
}
// External Uniswap-defined hook entry point
function beforeSwap(address sender, PoolKey calldata key,
                    SwapParams calldata params, bytes calldata hookData)
    external returns (bytes4, BeforeSwapDelta, uint24);
// BaseHook override point
function _beforeSwap(address sender, PoolKey calldata key,
                     SwapParams calldata params, bytes calldata hookData)
    internal override returns (bytes4, BeforeSwapDelta, uint24);
```

Sources: [IHooks](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol), [PoolOperation](https://github.com/Uniswap/v4-core/blob/main/src/types/PoolOperation.sol), [PoolKey](https://github.com/Uniswap/v4-core/blob/main/src/types/PoolKey.sol). PoolKey has sorted Currency currency0/currency1, uint24 fee, int24 tickSpacing, IHooks hooks; configure one static-fee pool (fee 3000, spacing 60 is the **project choice**, not an assertion that v4 forces that pairing).

Enable **only beforeSwap**; `BEFORE_SWAP_FLAG=1<<7`, all lower 14 permission bits must equal `0x80`: `(uint160(hook)&0x3fff)==0x80`. Safe return MUST be `(IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0)`. No custom delta or dynamic fee ([Hooks](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol), [delta library](https://github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol)).

**Proposed RiskGuardHook constructor** binds PoolManager, BNN, registry, mirrored policy, authorized router, currencies/fee/spacing. Compute its configured pool ID using its actual `address(this)` in PoolKey. A proposed router `bindHook(address)` is deployment-owner-only, one-time while disabled, then permanently locked before contexts/swaps; this avoids constructor circularity without mutable runtime routing. HookMiner must mine against **complete constructor arguments and actual deployer**, then deployment checks actual address/pool key before enabling router. The current upstream HookMiner import-path mismatch is a pin/compile blocker, not a reason to paste a guessed import. Source find signature is `find(address,uint160,bytes,bytes) returns(address,bytes32)`; check standard factory `0x4e59b44847b379578588920cA78FbF26c0B4956C` code if selected ([HookMiner](https://github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol), [template script](https://github.com/uniswapfoundation/v4-template/blob/main/script/00_DeployHook.s.sol)).

### 5.4 Proposed GuardedSwapRouter ABI and exact enforcement

```solidity
function bindHook(address hook) external; // one-time deployment bootstrap only
function swapExactInput(bytes32 contextId, uint160 sqrtPriceLimitX96)
    external returns (uint256 amountOut);
function activeActor() external view returns (address);
function activeContext() external view returns (bytes32);
// External IUnlockCallback-defined interface
function unlockCallback(bytes calldata data) external returns (bytes memory);
```

Uniswap PoolManager external methods used, not bare EOA swap:

```solidity
function unlock(bytes calldata data) external returns (bytes memory);
function initialize(PoolKey memory key, uint160 sqrtPriceX96)
    external returns (int24 tick);
function swap(PoolKey memory key, SwapParams memory params, bytes calldata hookData)
    external returns (BalanceDelta swapDelta);
function sync(Currency currency) external;
function settle() external payable returns (uint256 paid);
function take(Currency currency, address to, uint256 amount) external;
```

Sources: [IPoolManager](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IPoolManager.sol), [IUnlockCallback](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/callback/IUnlockCallback.sol), [flash accounting](https://developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting). All currency deltas MUST be zero before callback completes; checkpoint ERC20 with `sync` **before** transfer/settle. Token transfer/allowance ABI is [ERC-20](https://eips.ethereum.org/EIPS/eip-20); handle false/nonstandard returns safely and grant capped allowances, not blanket unlimited approval.

Router flow MUST:

1. Be initialized/locked, non-reentrant, use only configured pool; require `msg.sender==context.actor`, matching adapter, expiry, nonce, amount and min output. Native-currency/custom-fee-on-transfer tokens are out of core Sepolia scope.
2. Set active actor/context, call `unlock`, validate callback `msg.sender==PoolManager`, construct negative `amountSpecified` from bounded positive exact input, pass 32B context ID in hookData.
3. Hook validates `sender==authorizedRouter` (sender is the **swap caller/router**, not EOA), active state and actual PoolKey/params/context. Reject raw direct manager/other-router entry. Do not use `tx.origin` ([Hooks encoding](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)).
4. Hook checks local policy freshness/model/schema and actor/venue blocklist, calls **local BNN.evaluate(words)** and permits only score≤effective allowCutoff. Denial uses proposed `RiskDenied(bytes32 contextId,bytes32 inputHash,bytes32 modelHash,uint16 score,uint64 policyVersion)`; other admission/policy errors must remain distinguishable. Uniswap wraps hook errors; tests decode nested wrapper, not assume top-level RiskDenied selector.
5. Router MUST prove full intended exact input was consumed, or revert partial fill, and require actual amountOut≥context.minAmountOut>0. Price-limit/callback failures, balance deltas and context consumption all rollback atomically. Settle actual input from actor; take output only to actor; clear active state after success. No arbitrary recipient/multicall.

**Input hash** throughout this spec is proposed `keccak256(abi.encode(words))`, Solidity's 96-byte fixed-array ABI, not LE model payload encoding. Hook may persist an allowed **pre-swap evaluation** on success; full transaction receipt and PoolManager swap event prove completed execution, not the hook alone. Rejection produces no durable event or cross-chain send inside the hook ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)).

## 6. Hedera action, custody and denomination interfaces

### 6.1 External SaucerSwap interfaces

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
function multicall(bytes[] calldata data)
    external payable returns (bytes[] memory results);
function refundETH() external payable;
function unwrapWHBAR(uint256 amountMinimum, address recipient) external payable;
function quoteExactInput(bytes memory path, uint256 amountIn)
    external returns (uint256 amountOut, uint160[] memory sqrtPriceX96AfterList,
                      uint32[] memory initializedTicksCrossedList,
                      uint256 gasEstimate);
```

External documented V2 ABI, including **deadline**, not another router version's struct. Sources: [token→token](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-tokens), [HBAR→token](https://docs.saucerswap.finance/developers/v2/swap/swap-hbar-for-tokens), [token→HBAR](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-hbar), [quote](https://docs.saucerswap.finance/developers/v2/swap/swap-quote). Quote is an `eth_call`/read-only invocation of a non-view quoter ABI, not proof of future liquidity or guaranteed free RPC service.

One-hop path MUST be exactly `tokenIn(20B)||fee(3B big-endian)||tokenOut(20B)`; real verified token aliases/fee, not synthetic addresses or WHBAR contract substituted for token. Token amounts in actual smallest unit. Query contract IDs through [Mirror Node contract API](https://docs.hedera.com/hedera/sdks-and-apis/rest-api/contracts); query HTS token identity/decimals/association separately.

Recipient MUST be executor or its configured treasury. If token→HBAR flow is enabled, exactInput recipient MUST be the SaucerSwap router so it holds WHBAR before `unwrapWHBAR(min,executor)`; do not send WHBAR to executor and then ask router to unwrap an empty balance ([token→HBAR](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-hbar)). HBAR-input flow is internal router multicall `[exactInput,refundETH]`, refund receiver stays the executor/caller. General arbitrary multicall is never exposed by the executor.

### 6.2 Proposed HederaRiskExecutor public ABI

```solidity
function executeProtectiveSwap(bytes32 observationId, bytes32 tradeContextId)
    external returns (uint256 amountOut);
function approveAction(bytes32 actionDigest, uint64 expiresAt) external;
function setPaused(bool paused) external;
function budgetState(bytes32 routeId) external view returns
    (uint256 epoch, uint256 spent, uint256 actionCap, uint256 epochCap,
     uint256 approvalThreshold);
```

Proposed interface. Only configured agent may execute; only independently configured operator approval address may approve/pause/unpause under role policy. No arbitrary owner-inventory withdrawal/recipient/call escape hatch. Approved routes and limits are frozen or changed solely under explicitly authorized paused administrative policy; implementation must include/tests these admin methods in the final ABI before review, rather than ship undocumented setters.

**Proposed route configuration:** routeId, actual path/hash, mode `TOKEN_TO_TOKEN|HBAR_TO_TOKEN|TOKEN_TO_HBAR`, exact venue, input/output identities/decimals, configured recipient, positive min-output/slippage rules, per-action/epoch budget, approval threshold, epoch duration and expiry. Core implementation MUST first support an actually quote-verified single-hop **token→token** fallback; HBAR routes are enabled only after wrap/refund/association tests. Router V1 `0.0.19264` is documented infrastructure but **not** an implemented fallback; no guessed V1 ABI.

`observationId` MUST refer to an admitted observed context with BNN risk/defer or a policy-denial trigger; recompute/classify it and store relation to selected action. Proposed action digest:

`keccak256(abi.encode("SENTINEL_ACTION_V1",block.chainid,address(executor),observationId,tradeContextId,routeId,amountIn,minAmountOut,context.expiresAt,currentPolicyVersion))`.

The protective **tradeContext** has distinct words/amount/route, bound to agent/executor and independently returns BNN **allow**. Do not execute the risky observed trade. “Reducing exposure” is a disclosed fixture/route policy, not a machine-learned portfolio optimization guarantee. Hold can be a decision, but ≥1 actual trade is still required.

Single-call enforcement order MUST be: agent authentication → paused/route/recipient/context/model/policy/freshness checks → observation/trade BNN decisions → caps and exact approval digest/expiry → reserve budget and consume context → SaucerSwap call → verify return and positive actual output/balance deltas → successful action event. Revert rolls back budget/nonce/approval consumption; failed network fees are still expenses. Above-threshold actions return a worker approval-required state without broadcasting; direct bypass tests MUST prove contract reverts absent approval. Approvals single-use, route/amount/chain/context/policy/expiry-bound. Worker also enforces aggregate paid-input/network-fee limits independently of trade notional.

**Budget units:** per-route caps are in input asset's smallest unit; do not add raw token units across assets. Native trade notional, token inventory, network fee, x402 expense and funding are separate ledgers. User must select actual caps/epoch/approval key/budget; no historical copied budget counts as consent.

### 6.3 Denomination table and funding prerequisites

| Boundary | Required unit / conversion |
|---|---|
| Solidity `msg.value`, balances, `call{value:…}` | Tinybar, 8 decimals; **do not scale inside contract** |
| ABI native amount args and raw LZ `nativeFee` | Contract-defined raw tinybars here; ABI uint values not rescaled by RPC |
| SDK native payment | `Hbar.from(amount,HbarUnit.Tinybar)` / exact tinybar API; integer amount |
| RPC tx `value` / native balance | Weibars; tinybar×10^10 entering `value`, ÷10^10 for returned native balance accounting |
| ERC/HTS amounts and `amountOut` | Actual queried token decimals, not fixed 18 or HBAR's 8 |
| Ethereum Sepolia LZ fee/value | Wei, no Hedera conversion |

Source: [HBAR decimals](https://docs.hedera.com/evm/differences/hbar-decimals). Use BigInt/decimal strings, never JS Number for money. Reject sub-tinybar/non-integral conversions. A Solidity literal `1 ether` is 10^18 units and is **not** a safe one-HBAR amount inside Hedera contracts.

Actual receiving account/contract MUST be associated with each required HTS token, not only the external signer; input inventory MUST grant the true router capped spender allowance. Contract self-association/library ABI MUST be taken from pinned official HTS interface/source and exercised on testnet; fetched prose did not unambiguously establish the single-token versus token-array signature. No guessed `associateToken(address,address[])` is prescribed here. Closure is a prerequisite/setup gate, not an unverified external ABI claim ([HTS libraries](https://docs.hedera.com/hedera/sdks-and-apis/sdks/smart-contracts/hedera-service-solidity-libraries)). ERC20 allowance/balance/transfer methods follow [ERC-20](https://eips.ethereum.org/EIPS/eip-20); inspect HTS response semantics in pinned integration.

**Route preflight:** real router code and ABI, HTS token metadata/aliases, actual executor associations/allowances, positive fresh quote, funded small input and bounded fees, successful small trade with positive output receipt. No verified liquid route means Hedera DeFi milestone **BLOCKED**. Fallback is only a separately preflighted token→token route with a fresh allow context, not a transfer or fictional venue.

## 7. LayerZero OApps, exact messages and asynchronous evidence

### 7.1 External OApp surfaces and security

Inherit pinned `OApp` + `OAppOptionsType3`, initialize `OApp(endpoint,owner)` and current `Ownable(owner)`. Quote/send same ABI bytes and `combineOptions(dstEid,msgType,extraOptions)`; native payment only (LZ token fee zero) for this demo ([OApp overview](https://docs.layerzero.network/v2/developers/evm/oapp/overview)).

```solidity
// External/base-defined types and entry point
struct Origin { uint32 srcEid; bytes32 sender; uint64 nonce; }
struct MessagingFee { uint256 nativeFee; uint256 lzTokenFee; }
struct MessagingReceipt { bytes32 guid; uint64 nonce; MessagingFee fee; }
function setPeer(uint32 eid, bytes32 peer) public; // inherited owner-only
function lzReceive(Origin calldata origin, bytes32 guid, bytes calldata message,
                   address executor, bytes calldata extraData) public payable;
function _lzReceive(Origin calldata origin, bytes32 guid, bytes calldata message,
                    address executor, bytes calldata extraData) internal override;
// Base internal send/quote surfaces
function _quote(uint32 dstEid, bytes memory message, bytes memory options,
                bool payInLzToken) internal view returns (MessagingFee memory);
function _lzSend(uint32 dstEid, bytes memory message, bytes memory options,
                 MessagingFee memory fee, address refundAddress)
    internal returns (MessagingReceipt memory);
```

Sources: [OAppReceiver](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppReceiver.sol), [OAppCore](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppCore.sol), [OAppSender](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/OAppSender.sol). Public base functions are virtual in source; snippets describe integration shape, not replacements for library access control.

Base receiver MUST enforce `msg.sender==localEndpoint`, origin EID and zero-left-padded remote peer. Configure both directions: Hedera peer 40161→Sepolia OApp; Sepolia peer 40285→Hedera OApp. Before peers open, verify send/receive libraries, required/optional DVNs, thresholds/confirmations and Executor support for **actual pair**. Read active configs, not assume defaults/endpoint existence implies pathway; inactive/Dead DVN is a blocker ([deployment reference](https://docs.layerzero.network/v2/developers/evm/technical-reference/deployed-contracts)).

Stock native payer demands **`msg.value == fee.nativeFee`**, not ≥. Hedera quote raw fee is left unchanged in ABI, passed RPC `{value:nativeFee*10n**10n}`; verify this with actual quote/send. Re-quote near send and stop above approved cost. Refund target must be authorized receiver. Options use Solidity `OptionsBuilder.newOptions().addExecutorLzReceiveOption(measuredGas,0)` returning bytes; **no `.toBytes()` in Solidity**. TS Options uses `.toBytes()`. Direct source inspection confirmed zero `toBytes` definitions/usages in Solidity builder ([OptionsBuilder](https://github.com/LayerZero-Labs/devtools/blob/main/packages/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol)). Gas numbers must come from actual bounded receive storage work; 50k/80k research examples are not guarantees.

### 7.2 Proposed exact policy message v1

```solidity
struct BlockedSubject {
    uint256 targetChainId;
    uint8 subjectType; // 1 actor; 2 venue
    bytes32 subjectId;
}
struct PolicySnapshot {
    bytes32 modelHash;
    bytes32 schemaHash;
    uint64 version;
    uint64 validUntil;
    uint16 allowCutoff;
    BlockedSubject[] blocked;
}
// Proposed Hedera source only
function commitPolicy(PolicySnapshot calldata snapshot) external;
function quotePolicy(uint64 expectedVersion, bytes calldata extraOptions)
    external view returns (MessagingFee memory);
function sendPolicy(uint64 expectedVersion, bytes calldata extraOptions)
    external payable returns (MessagingReceipt memory);
```

**Proposed envelope exactly:** `abi.encode(uint16(1),uint16(1),abi.encode(snapshot))`, i.e. `(uint16 schemaVersion,uint16 messageType,bytes payload)`; no packed encoding, no raw address[] without tags. Source only sends its committed snapshot for **fixed destination** 40161, not arbitrary caller data/dstEid. Max **64 unique blocked entries**, project bound; received raw envelope max **16,384 bytes**, project bound to be validated against real library maximum. Bound before decoding/copying; reject unsupported schema/type/subject, duplicate entries, zero/old version, expired TTL, identity mismatch or cutoff>488. Validate target chains explicitly; same bytes on chain296 and Sepolia are not assumed same actor.

Owner/authorized policy publisher commits strictly increasing versions on Hedera. Destination accepts version>current and atomically installs **complete** snapshot, clearing old blocked subjects; skipped version/delivery order cannot lose a delta or resurrect an older policy. Duplicate/obsolete authorized payload is an explicit no-op or stale rejection with no policy mutation; malformed payload reverts. Implementation MUST choose and test that stale-message disposition consistently. No ordered-execution option/nonce-order requirement unless corresponding receive semantics are implemented. Hook reads only confirmed received version and freshness; pending source version never applies locally ([message patterns](https://docs.layerzero.network/v2/developers/evm/oapp/message-design-patterns)).

### 7.3 Proposed exact evaluation evidence message v1

```solidity
struct EvaluationEvidence {
    bytes32 evidenceId;
    bytes32 contextId;
    bytes32 inputHash;
    bytes32 modelHash;
    bytes32 schemaHash;
    uint64 policyVersion;
    address actor;
    int32 margin;
    uint16 score;
    uint8 status;     // 1 allowed pre-swap; 2 rejected recomputation
    uint8 provenance; // 1 chain-persisted; 2 worker-attested failure reference
    bytes32 sourceTxHash;
}
function recordRejectedEvaluation(bytes32 contextId, uint64 expectedPolicyVersion,
                                  bytes32 failedTxHash)
    external returns (bytes32 evidenceId);
function quoteEvidence(bytes32 evidenceId, bytes calldata extraOptions)
    external view returns (MessagingFee memory);
function sendEvidence(bytes32 evidenceId, bytes calldata extraOptions)
    external payable returns (MessagingReceipt memory);
```

**Proposed type2 envelope:** `abi.encode(uint16(1),uint16(2),abi.encode(evidence))`; fixed source EID40161→Hedera40285. Evidence ID commits context/model/input/policy/status/provenance; recordRejected path restricted to authorized reporter, validates registered immutable context, recomputes **local score** and current expected policy, and stores worker-attested failedTxHash. No claim that a contract verified historical foreign-chain failed receipt. Expired/consumed historical context may be read for evidence but never re-admitted for execution. If policy changed, label current recomputation separately; don't fabricate historical policy equivalence.

Allowed hook evidence is persisted only when whole swap transaction succeeds. Hook cannot know its own transaction hash; sourceTxHash=zero for the chain-stored pre-swap record. Worker enriches HCS evidence with the actual final receipt; receipt reference remains explicitly attributed. Denied swaps emit no durable hook evidence and send nothing from the reverting path ([EIP-140](https://eips.ethereum.org/EIPS/eip-140)).

Source dispatch reads saved evidence, never caller-supplied score. Hedera receiver accepts only type2 from configured Sepolia peer, validates hashes/types, stores GUID/origin/nonce/evidence and emits proposed `VerdictReceived(bytes32 guid,bytes32 evidenceId,uint32 srcEid,uint64 nonce)`. GUID/evidence dedup prevents repeated receipt accounting. Dispatch is separate/payable after receipt, not part of `beforeSwap` or trade fees.

### 7.4 Load-bearing and relay completion

Required demonstration: context X **allowed under N**, source Hedera commits block of X's actor/venue at N+1, actual LZ delivery installs N+1, **same BNN words/score** now denies on Sepolia by mirrored policy. Record source tx/GUID/destination receipt/policyState and denied swap receipt/error; restore/test as needed with a fresh context if prior success consumed its nonce. A stale **consumed** context alone cannot demonstrate policy change; use equivalent freshly admitted execution contexts or an unconsumed quote/simulation before N+1, explicitly distinguish them.

Hedera delivery does not write HCS from Solidity. Off-chain relay follows finalized OApp receipts/events with durable cursor, queues JSON, submits via native SDK, confirms HCS receipt/sequence, then commits cursor/idempotency key. Crash after submit can yield duplicate physical HCS messages; consumers deduplicate by event/evidence ID, never promise impossible exactly-once network delivery. HCS backlog/relay outage cannot alter completed swap verdict; UI shows pending audit ([HCS submit](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)).

## 8. Native HCS interfaces, identity blockers and ledger

### 8.1 External native SDK interfaces

Use pinned `@hiero-ledger/sdk`; HAPI transactions are not EVM contract ABIs.

```typescript
new TopicCreateTransaction()
  .setTopicMemo(memo)  // <=100 bytes
  .setSubmitKey(auditSubmitKey);
// await tx.execute(client); await response.getReceipt(client); receipt.topicId
new TopicMessageSubmitTransaction()
  .setTopicId(actualTopicId)
  .setMessage(jsonBytes);
// execute and confirm getReceipt(client); capture topic sequence/running hash
```

External source: [create topic](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic), [submit message](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message). Separate submission-restricted audit topic; submitKey restricts writes, **not public reads**. Core audit messages MUST fit **1,024 UTF-8 bytes** per normal message, project restriction based on default chunk limit; larger evidence is separate hash-linked records/references, not invalid chunk assumptions. No secret/private raw feature dump. Capture actual topic/fees, not fixed cost promise. View `https://hashscan.io/testnet/topic/<actualTopicId>` ([testnet](https://docs.hedera.com/hedera/networks/testnet)).

### 8.2 External standards interfaces and exact identity expectations

- HCS-10 memo formats: inbound `hcs-10:0:{ttl}:0:{accountId}`, outbound `hcs-10:0:{ttl}:1`, connection `hcs-10:1:{ttl}:2:{inboundTopicId}:{connectionId}`. `operator_id={inboundTopicId}@{accountId}`. Registry register JSON uses `p:"hcs-10",op:"register",account_id`; inbound connection_request uses `p,op,operator_id`. Do not insert Sentinel ledger JSON into an HCS-10 schema ([HCS-10](https://hol.org/docs/standards/hcs-10)). SDK `HCS10Client` from a **pinned, actually exported package scope**; methods/schema must compile against that revision ([SDK](https://github.com/hashgraph-online/standards-sdk)).
- HCS-11 required profile includes `version:"1.0"`, `type:1`, `display_name`, top-level `uaid`; autonomous `aiAgent.type:1`, actual BNN model identity, inbound/outbound IDs. Account memo `hcs-11:<actual protocol_reference>`, actual HCS-1/IPFS stored profile. Capability enums taken from standard/pin; no guessed enum values ([HCS-11](https://hol.org/docs/standards/hcs-11)).
- **Explicit HCS-14**, not assumed Hedera ERC-8004: six canonical inputs `registry,name,version,protocol,nativeId,skills`; nativeId=`hedera:testnet:<real agent account>` for hcs-10; normalized strings, numeric skill sorting, SHA-384/Base58 identity. Actual discoverable HCS-10 registry/profile/account-key authorization are project authenticity requirements; HCS-14 hash itself does not authenticate a registry or reputation ([HCS-14](https://hol.org/docs/standards/hcs-14)).

Confirmed external SDK overload:

```typescript
HCS14Client.createUaid(existingDid: string, params?: DidRoutingParams): string;
HCS14Client.createUaid(input: CanonicalAgentData | string,
  params?: DidRoutingParams, options?: {includeParams?: boolean}): Promise<string> | string;
```

These describe **instance methods**, not static function calls; object path canonicalizes and returns `uaid:aid:...`, string DID path returns the DID-target wrapper ([SDK source](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-14/sdk.ts), [implementation](https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-14/did.ts)).

**Blocking contract for identity:** resolve R-ID1 canonical-key mismatch and R-ID2 profile did/aid mismatch before minting/publishing an identity claimed conformant. Maintain byte-exact canonical input/output golden vectors for chosen pinned implementation. If adopting an actual `uaid:did` strategy instead of the architecture's AID, specify resolvable DID creation/key binding/discovery and revise architecture/spec with new review; never “fix” by changing a prefix string. If sponsor/maintainer explicitly accepts `aid` in HCS-11, record that source and version rather than assume it. No public HOL registry ID has been verified: use discoverable verified registry or explicitly project-run registry, never claim HOL membership from routing string.

ERC-8004 remains **not core**. Standard existence or Base examples do not prove official Hedera registry deployment; no negative universal claim that nobody can deploy it either ([ERC-8004](https://eips.ethereum.org/EIPS/eip-8004), [HOL dual-identity integration](https://hol.org/blog/erc-8004-trustless-agent-registry)). If coordination is claimed, ≥1 genuine HCS-10 connection_created exchange and work message must be evidenced; unused topics aren't coordination.

### 8.3 Proposed audit/ledger schema and reconciliation

Project record v1 types: `decision`, `approval_required`, `approval`, `action_result`, `lz_delivery`, `expense`, `revenue`, `funding`, `refund`. Each contains `v`, `type`, `eventId`, `agentAccountId`, `prevRecordHash`, plus bounded relevant fields/references. Decision references context/model/schema/input hashes, signed margin/score, artifact zone, enforcement status and policy version. Action_result links observation→trade context→approval digest→actual chain receipt/status/token deltas. LZ record includes GUID/source/destination receipts. Ledger record includes economic payer/payee, asset/network/unit, integer amount string, receipt/work IDs and attribution. Large details remain separately hash-linked evidence; each message fits 1,024 bytes.

Proposed hashes use keccak256 of UTF-8 canonical compact project JSON excluding self-hash; document exact byte form/golden vectors. Hash chain plus HCS ordering shows integrity/order, **not truth of worker assertions**. No network fee recognized from an estimate. Fees use actual receipt/transaction-record charged amount and fee payer; action notional is neither earned revenue nor service expense. Builder funding separate; x402 input cost separate; refunds reverse their original entry; failures account fees only. Dedup key=`network+receipt transfer identity+ledger type+workId`, plus eventId/GUID where appropriate. Rebuild balances/totals from chain proofs; never double-count retries/resends.

## 9. ENSv2 model-directory interfaces, records and live routing

> **Material revision:** replaces chain-selector fleet names with ≥2 distinct model entries, live schema-driven routing and per-model EAC. Prior Fable PASS is stale for ENS; fresh Fable PASS required before builds. [`impl/00-shared-contracts.md`](impl/00-shared-contracts.md) remains authoritative: shared `SentinelBNN`, `ContextRegistry`, `SentinelTypes` and `ISentinel*` interfaces belong solely to core under `smollm-onchain/contracts/` and `interfaces/`. ENS imports generated artifacts; no duplicate interfaces or new core/venue deployment obligations are introduced here.

### 9.1 Registration, subtree and external storage interfaces

Root MUST be user-chosen, available **`<BASE_NAME>.eth`**, not hard-coded `sentinel.eth` (already unavailable at recorded Sepolia block12276699). Close R-ENS-NAME by verified authority or user-approved available alternative. Recheck actual registrar token/quote/allowance/commit window, preserve secret and obtain user budget/signing authorization. ENSv2 reveal is ERC20-funded/nonpayable, not an ENSv1 ETH script ([registrar](https://docs.ens.domains/ensv2/eth-registrar), [CLI](https://github.com/ensdomains/ens-cli), [deployments](https://docs.ens.domains/learn/deployments)).

Required subtree: `risk-bnn.<BASE_NAME>.eth` plus `<SECOND_MODEL_LABEL>.<BASE_NAME>.eth`, each representing a **different frozen artifact**. BNN twin deployments constitute one entry, not two models. Prefer a UserRegistry attached to root plus one explicit dedicated PermissionedResolver per model. Registry token owner remains directory owner; deploying model key receives separately scoped resolver rights (§9.6). Do not confuse token ownership with resolver permissions ([research §8](research/ens-ensv2.md#8-subname-creation-on-sepolia), [subnames](https://docs.ens.domains/ensv2/subnames)).

External read/write ABI (normalize then DNS encode/namehash):

```solidity
// ENSIP-5/24/19 reads, accessed through Universal Resolver
function text(bytes32 node,string key) external view returns (string);
function data(bytes32 node,string key) external view returns (bytes);
function addr(bytes32 node,uint256 coinType) external view returns (bytes);
function resolve(bytes dnsName,bytes callData) external view returns (bytes result,address resolver);
// PermissionedResolver writes, DNS name NOT node hash
function setText(bytes dnsName,string key,string value) external;
function setData(bytes dnsName,string key,bytes value) external;
function setAddress(bytes dnsName,uint256 coinType,bytes addressBytes) external;
function multicall(bytes[] calls) external returns (bytes[] results);
function grantSetterRoles(bytes setter,address account) external returns (bool);
function revokeRoles(uint256 resource,uint256 roleBitmap,address account) external returns (bool);
function hasRoles(uint256 resource,uint256 roleBitmap,address account) external view returns (bool);
// Registry writes; IRegistry ABI-encodes as address. Pin exact deployed ABI.
function setSubregistry(uint256 anyId,address subregistry) external;
function register(string label,address owner,address subregistry,address resolver,
    uint256 roleBitmap,uint64 expiry) external returns (uint256 tokenId);
```

Sources: [ENSIP-5](https://docs.ens.domains/ensip/5), [24](https://docs.ens.domains/ensip/24), [19](https://docs.ens.domains/ensip/19), [UR](https://docs.ens.domains/resolvers/universal), [PermissionedResolver](https://docs.ens.domains/ensv2/permissioned-resolver), [registry tutorial](https://docs.ens.domains/ensv2/tutorial-contract-developers). Deploy/initialize APIs, registry role bitmaps and resolver instance addresses MUST be pinned/verified before use; do not invent proxy initialization or infer roles from setter names. Rediscover each name's resolver before record writes.

Fallback `owner_only_wildcard`: write full-name bundles to root PermissionedResolver without tokens. Preserves directory/routing if UserRegistry/dedicated-instance path cannot be verified; **NO model agent grants** on the shared instance. E7 remains incomplete, mode disclosed, no fully self-maintaining fleet claim. Both fallback names still need exact independently validated records and two actual model calls; nonexistent name/default bundle must not pass ([subnames](https://docs.ens.domains/ensv2/subnames)).

### 9.2 Exact record inventory and proposed model schema

**Root records** (identity/payment remain root-only; BNN addresses removed from context to prevent duplicate routing source):

| Exact key / record | Kind | Value/use | Source |
|---|---|---|---|
| `agent-context` | Text | Directory JSON v2 below; enumerates exact model subnames and task routes; no standardized ENS model-list primitive claimed | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| `agent-endpoint[web]` | Text | Actual HTTPS live client | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| `agent-endpoint[mcp]`, `agent-endpoint[a2a]` | Text, conditional | Working protocol endpoint only; omit absent features | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| `payment-preference` | Data | Exact 17-byte ERC7930 concatenation §9.3 | [ENSIP-31](https://docs.ens.domains/ensip/31) |
| `accounts[296]`, `accounts[11155111]` | Data | Consecutive32B address words, verified association only | [ENSIP-28](https://docs.ens.domains/ensip/28) |
| `accounts-chains` | Data | `abi.encode(uint256(296),uint256(11155111))`,64B, not dynamic array | [ENSIP-28](https://docs.ens.domains/ensip/28) |
| `accounts[296][<lowercase0xAccount>]`, `accounts[11155111][<lowercase0xAccount>]` | Data | `abi.encode(uint256 expiresAt,bytes signature)` per listed account | [ENSIP-28](https://docs.ens.domains/ensip/28) |
| `addr(node,0x80000128)`, `addr(node,0x80AA36A7)` | Address | Actual Hedera/Sepolia **payable accounts**, never BNN targets | [ENSIP-19](https://docs.ens.domains/ensip/19) |
| `agent-registration[<registryERC7930hex>][<agentId>]` | Text, stretch | Nonempty attestation only for actual compatible registry registration; HCS identity is not this record | [ENSIP-25](https://docs.ens.domains/ensip/25) |

**Each model subname MUST have these records:**

| Exact key / record | Kind | Required value / scope | Source |
|---|---|---|---|
| `class` | Text | `Contract` (standard PascalCase class), classifies the deployed inference contract; owning/deploying agent described in context | [ENSIP-27](https://docs.ens.domains/ensip/27) |
| `schema` | Text | Content-addressed `ipfs://<CID>` URI to node-record JSON Schema2020-12; string-valued properties, kebab-case keys. **Not** inference I/O schema | [ENSIP-27](https://docs.ens.domains/ensip/27) |
| `task` | Text, project | Stable lowercase kebab-case task ID; BNN `risk-classification`; second task from its verified model manifest | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `kind` | Text, project | `bnn`, `transformer` or `ml`; no standard model-kind vocabulary claimed | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `version` | Text, project | Nonempty published model-entry/release metadata version, not ENS protocol version. Delegate may maintain metadata, never change the frozen artifact SHA/schema identity | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `model-hash` | Text, project | `0x`+64 lowercase hex of **full artifact SHA-256**, artifact canonicalization recipe published; not payload/runtime keccak | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `input-schema` | Text, project | `ipfs://<CID>` of bounded input descriptor: JSON Schema, concrete read-only ABI function, codec/limits, verification recipe below | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `output-schema` | Text, project | `ipfs://<CID>` of bounded output descriptor: ABI outputs, JSON Schema, decoder/units/advisory scope | [ENSIP-5](https://docs.ens.domains/ensip/5) |
| `agent-context` | Text | Model JSON v1 below with description/exact name/root/deployed chains/fixture args/scope; ordinary ENSIP26 text, project schema | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| `agent-endpoint[mcp]`, `agent-endpoint[web]` | Text, conditional | Actual working service supporting this model; otherwise omit. Direct inference does not depend on MCP | [ENSIP-26](https://docs.ens.domains/ensip/26) |
| `addr(node,chainId\|0x80000000)` | Address | Actual20B **model contract** for every listed deployed chain. BNN MUST store Sepolia `0x80AA36A7` + Hedera testnet `0x80000128`; second model ≥1 actual supported-chain deployment | [ENSIP-19](https://docs.ens.domains/ensip/19) |

CoinTypes are **`0x80AA36A7n`** and **`0x80000128n`**, computed with BigInt; no JS signed32-bit bitwise coercion. No legacy coinType60 or default record used as a substitute. The publisher records explicit setter receipts/readback for every declared chain; ENSIP19 resolver fallback means nonzero address alone does not prove explicitly stored record. Verify model code/weights before calling; never use root/context/account address when child chain record is missing. Root payment preferences do not choose inference chain.

**Proposed exact root `agent-context` JSON v2:**

```text
{v:2, ensName, type:"model-directory", directoryMode:"isolated_eac"|"owner_only_wildcard",
 data_scope:"synthetic_only", identity:{status:"verified"|"pending",uaid?:string},
 models:[<fullModelSubname>,...], routes:[{task,model:<fullModelSubname>,chainId:<decimalString>}],
 chains:{"11155111":{adapter,registry,policy},"296":{adapter,registry,policy,agentAccountId,auditTopicId}},
 capabilities:{proof:true,guardedSwap:true,mcp:boolean,x402:boolean},
 demo:{sepolia:{contextId,sqrtPriceLimitX96},hedera:{observationId,tradeContextId}}}
```

Optional `oapp` only when independently verified LZ stretch. No `bnn` address or model/schema hashes copied into root; resolve selected child. Route task MUST match child `task`, model MUST be in models list, route chain in child's deployed chains. BNN task route MUST target the frozen BNN entry; second task route MUST exercise its distinct artifact. Root index is owner-controlled admission, not permissionless registration or built-in ENS enumeration.

**Proposed per-model `agent-context` JSON v1:**

```text
{v:1, ensName, directory:<rootName>, type:"onchain-model", description,
 data_scope:"synthetic_only", deployedChains:[<decimalChainId>,...],
 usage:"enforcement"|"advisory", capabilities:{inference:true,mcp:boolean},
 demo:{args:[<ABI-compatible JSON arguments>]}}
```

No duplicate contract addresses/ABI/schema/hash shortcuts in context. BNN fixture args are `[[decimalString,decimalString,decimalString]]` for `evaluate(uint64[3])`; second model args from real verified corpus, never invented success bytes. BNN `usage="enforcement"`; second model `advisory` unless a separate reviewed core change authorizes otherwise. Invalid optional UAID never becomes a forged verified identity; pending identity does not block read-only inference.

**Content-addressed descriptors (project schemas, not ENS standards):** `input-schema` resolves `{v:1,abi:[<reviewed concrete function entry>],functionName,inputJsonSchema,codec,limits,verification:{artifactSha256,artifactUri,artifactHashRecipe,schemaHash?,chains:{<chainId>:{inferenceRuntimeHash,data:[{address,runtimeHash,payloadOffset,payloadLength}],modelHashGetter?:<function>,schemaHashGetter?:<function>}}}}`. `output-schema` resolves `{v:1,outputs:[<matching ABI outputs>],outputJsonSchema,codec,units,usage}`. `schema` separately defines the **text records** above, all property values strings, not these descriptor objects ([ENSIP-27](https://docs.ens.domains/ensip/27)). Freeze descriptors before publication; IPFS CID verification required, or an equivalently content-addressed HTTPS path only after verifying digest/algorithm in tests. No bare mutable URL or hash with no retrieval mechanism. JSON/ABI treated as data, never fetched/executed JS/WASM.

Safety bounds (project choices): root/context/schema each≤16KiB UTF8; ≥2 and≤32 unique normalized descendant names (max label63 bytes), ≤64 unique task routes; chains restricted to11155111/296 for this demo; nonzero20B addresses, full32B hashes; one view/pure function per descriptor, bounded static/bytes arguments and returndata; no arbitrary transactions/multicall encoded from schemas. Codec vocabulary `uint64x3-v1` for BNN and `uint16le-history-v1` for candidate ByteChat; additional codecs require reviewed implementation, not silent inference. Unsupported codec/schema/chain fails closed. Dynamic model identities, ABI/schema URIs and sample args MUST resolve, never be embedded constants. Verify selected `model-hash` equals descriptor artifactSha256 and artifact/data/runtime proof; BNN getters use canonical `ISentinelBNN`. A legacy transformer may lack `modelHash()`; verify real immutable chunk/code hashes and reconstructed artifact bytes using its concrete recipe, **do not pretend it implements ISentinelBNN**.

### 9.3 Byte-exact ENSIP-31 payment preference

ERC7930 v1: `Version(2B)||ChainType(2B)||RefLen(1B)||Reference||AddrLen(1B)||Address`; EIP155 type0000 and minimal big-endian chain. ENSIP31 supplies native-asset interpretation for zero-length address ([ERC-7930](https://eips.ethereum.org/EIPS/eip-7930), [ENSIP-31](https://docs.ens.domains/ensip/31)).

| Entry | Grouping | Exact hex | Bytes |
|---|---|---|---:|
| HBAR EVM chain296 | `0001 0000 02 0128 00` | `0x0001000002012800` | 8 |
| Sepolia ETH | `0001 0000 03 aa36a7 00` | `0x0001000003aa36a700` | 9 |
| Entire root record | HBAR || ETH | **`0x00010000020128000001000003aa36a700`** | **17** |

Malformed entry invalidates **entire** record; no partial usable prefix. Earlier entries rank chains for same asset, not HBAR over ETH. Unsupported valid profile means no supported spend, not guessed parsing. Missing preference is not recipient refusal, but paid demo requires supported configuration. Hedera is EIP155 **EVM296**, not an officially confirmed native `hedera` CAIP350 profile. root ENSIP19 supplies payee separately.

### 9.4 ENSIP-28 association only

Type `Consent(bytes32 node,uint256 accountChainId,address account,uint256 expiresAt)`; domain `{name:"ENS Name Owned Accounts",version:"1",chainId:11155111}`, **no verifyingContract**, including accountChainId296. Exact namehash, address/chain, nonzero expiry, nonempty signature, now<expiry and two-year validity window; EOA recover/ERC1271 magic0x1626ba7e on account's chain. Preflight real Hedera secp256k1 alias/current key with Mirror Node; no Ed25519/long-zero assumption. One bad account does not discard others ([ENSIP-28](https://docs.ens.domains/ensip/28)).

**Never derive any payment/swap/inference/call target from `accounts[...]`.** Root ENSIP19 yields payable account, root ENSIP31 payment chain/asset, child ENSIP19 model address, root validated context adapter/registry/policy. Literal associated addresses remain visible. A listed deploying key provides association evidence, not resolver rights or custody.

### 9.5 Proposed resolution/routing interfaces and behavior

```typescript
// Proposed project APIs, not viem exports or standardized ENS model APIs
resolveDirectory(rootName: string): Promise<DirectorySnapshot>;
resolveModel(modelName: string, chainId: bigint, blockNumber: bigint): Promise<ModelSnapshot>;
routeTask(directory: DirectorySnapshot, task: string): Promise<ModelSnapshot>;
callResolvedModel(model: ModelSnapshot, args: readonly unknown[]): Promise<ModelCallEvidence>;
```

Snapshots retain exact name/root/block/resolver/raw records, validated schema/CID/model identity, explicit chain selection and actual resolved address; no writable alias to unrelated snapshot. Use pinned ENSv2-ready viem≥2.35.0, normalized `getEnsText({name,key,blockNumber})`, `getEnsAddress({name,coinType,blockNumber})`; all reads route through UR. Manual data calls use `resolve(DNS(name),encode(data(namehash,key)))` at **`client.chain.contracts.ensUniversalResolver.address`** with CCIP handling, then decode outer+inner results; no invented getEnsData API ([readiness](https://docs.ens.domains/web/ensv2-readiness), [tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers), [UR](https://docs.ens.domains/resolvers/universal)).

Allowed bootstrap: input/user-approved default root name, transport, chain-library metadata, protocol ABIs and reviewed generic codecs. **No hard-coded Registry/Resolver/model/adapter/account/topic/endpoint/schema URI/model hash/task→model mapping/price, no owner-manifest fallback**. Model ABI from resolved integrity-checked schema, not name/kind→address or built-in per-model ABI table. Fixed `ISentinel*` action ABIs remain permitted protocol interfaces, sourced from shared compiled artifacts. Verify execution RPC chain/code/weight identities before real `eth_call`; capture its actual block/hash/return independently of Sepolia ENS record block.

Mandatory flow: root→live task route→selected full subname→text schemas/hash + ENSIP19 model address→validated argument encoding→**actual model contract call**→validated decoded result with provenance. Two distinct entries both receive real calls. BNN entry additionally resolves/calls twins with same three words and equal signed margin/score. Candidate second model is existing `ByteChatV20.nextToken(bytes)→(uint16,int32)` (repo source, not external ENS ABI); actual artifact hash/tokenizer/valid BOS+SEP little-endian history and conformance/deployment are upstream gates. Its output is advisory decision context, not risk classification or approval authority. No mock/dummy/alias-of-BNN satisfies E8; no replacement of core BNN, ContextRegistry, hook or executor.

Retain guarded action preview, authenticated signer simulation/broadcast/actual receipt using resolved root adapter configuration. Fresh re-resolution before any transaction; changed target/schema/policy invalidates confirmation. Missing/malformed/inherited-wrong-name/foreign-root/expired records, unsupported codec/chain, CID/hash/code mismatch, RPC failure or stale response blocks; no executable HTML from records or secret transmission to resolved endpoints. Owned-account failure marks that association only; identity pending still allows public model reads. Resolution grants neither custody nor generic trading rights.

Hosted HTTPS link MUST pass fresh headless test with real RPC/ENS and two live model calls, BNN twin proof, resolved action preview and separately authorized real receipt. Live owner route edit/model-delegate permitted update MUST change actual selected inference behavior after refresh **without app rebuild**. Restore controlled test records afterward. No mock responses in hosted success check; video alone insufficient. MCP optional §10.3 remains BNN-specific unless separately reviewed/extended; model MCP record omitted unless verified for that entry. HTTPS/CCIP services are off-chain even when addresses/content references are ENS-discovered.

### 9.6 EAC permissions and frozen-record policy

Confirmed Sepolia primitive: PermissionedResolver key/coinType `grantSetterRoles`; generic `grantRoles` is disabled. Permission resource ignores DNS name/value and applies to **every name on that instance**, so per-name grants on shared resolver are unsupported. Dedicated model resolvers are the documented isolation mechanism; deploy/init/wiring/live grants are verify-first, not accomplished ([research §§5–6](research/ens-ensv2.md#5-ensv2-enhanced-access-control-eac), [PermissionedResolver](https://docs.ens.domains/ensv2/permissioned-resolver), [pinned source](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/resolver/PermissionedResolver.sol)).

| Principal / resource | Permissions |
|---|---|
| Root owner | Registers/adopts entries; sets root index/routes/payment/association; controls subname resolver/expiry; publishes frozen identity/descriptors and can revoke delegate |
| Each model deploying agent, its dedicated resolver only | `ROLE_SET_TEXT=1<<4` for `task`, `kind`, `version`, `agent-context`, enabled `agent-endpoint[mcp]`/`agent-endpoint[web]`; `ROLE_SET_ADDRESS=1<<0` for that model's explicitly deployed chain coinTypes |
| Agent forbidden | `model-hash`, `class`, `schema`, `input-schema`, `output-schema`; all root/other-model records; setData/payment/account proofs; ROLE_LINK, UPGRADE, admin/root role grants; registry registration/ownership/transfer |

Encode actual setter for each allowlisted key/coinType and call owner `grantSetterRoles(setter,agentKey)`. Revoke resources: text `uint256(keccak256(bytes(key)))`; coinType `uint256(keccak256(abi.encode(uint256(coinType))))`, role as above, via `revokeRoles`. Never substitute grantRootRoles or generic grantRoles. Check `hasRoles` and actual positive/negative writes. Tests must also demonstrate same key on another name sharing instance **would** be editable; isolation rests on explicit subtree routing, no other fleet name attached to that instance, and name validation.

`model-hash` and schema references are **operationally frozen against agent edits**, not irreversible ENS immutability against owner/root migration. Root owner remains trusted. Agents may update deployment addresses only to code/data matching frozen descriptors; new weights/schema/new chain recipe need newly owner-admitted frozen release/subname, not self-overwritten hash. No StandaloneHCA/session-wallet claim. If isolation or grant verification fails, use disclosed owner_only_wildcard with zero agent grants; E7 not passed. A requirement may degrade honestly, never become an unsupported prize claim.

## 10. x402 external endpoints and proposed paid resource

### 10.1 External payment protocol and packages

Pinned matched `@x402/core`, `@x402/hedera`, `@x402/express`, `@x402/fetch`. Hedera exact client/server imports are **subpaths of same package**: `@x402/hedera/exact/client`, `/exact/server`. Native network=`hedera:testnet`, asset=`0.0.0`, amount tinybar strings ([constants](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/constants.ts), [exact scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)).

External HTTP V2 flow: request resource→402 with Base64 JSON `PAYMENT-REQUIRED`→client validates and retries with `PAYMENT-SIGNATURE`→resource server verifies/settles→response includes `PAYMENT-RESPONSE`. Header names case-insensitive; not V1 `X-PAYMENT` ([HTTP402](https://docs.x402.org/core-concepts/http-402)).

| External endpoint | Request / response shape | Source |
|---|---|---|
| `GET <facilitator>/supported` | `{kinds:[{x402Version,scheme,network,extra}],extensions,signers}`; discover current feePayer/capabilities, don't hardcode historic account | [V2 spec](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md), [live supported](https://api.testnet.blocky402.com/supported) |
| `POST <facilitator>/verify` | `{x402Version:2,paymentPayload,paymentRequirements}`; response `{isValid,invalidReason?,invalidMessage?,payer?,...}` | [V2 spec](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md) |
| `POST <facilitator>/settle` | Same request shape; response `{success,transaction,network,payer?,errorReason?,errorMessage?,...}`; pending/failure is not settled expense/revenue | [V2 spec](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md), [facilitator](https://docs.x402.org/core-concepts/facilitator) |

PaymentRequired V2 has `x402Version`, resource description, `accepts` array of `scheme,network,amount,asset,payTo,maxTimeoutSeconds,extra`; PaymentPayload has `x402Version,resource,accepted,payload`. Hedera cryptoTransfer `payload.transaction` is partially signed serialized transfer Base64, **not an EVM authorization object** ([Hedera exact scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)). Specific Hedera scheme prose uses `transactionId` while generic V2 settlement has `transaction`; matched SDK adapter MUST be round-trip tested and any legacy `transactionId` normalized explicitly, never assume two shapes interchangeable. Economic payer MUST come from actual transfer debit, not `payer`/transaction prefix field which may denote facilitator fee payer.

Facilitator URL no API key according to testnet docs, no SLA/maturity promise. Source server mediates verify/settle; browser/payment client does not sign blind arbitrary payments to facilitator ([Blocky quickstart](https://blocky402.com/docs/quickstart)). Payer debit/payTo credit exact amount; actual transfer receipt settles ledger, not successful HTTP alone.

### 10.2 Proposed Sentinel HTTP resources and spend controls

**Proposed** paid route: `GET /api/risk-verdict?contextId=<0x32-byte-ID>&chainId=<296|11155111>`, resource origin discovered from a validated endpoint/context record, not fixed hostname. Strict unknown/malformed parameter rejection (400 before payment); unsupported chain/context unavailable (422/503), no invented safe response. Successful 200 JSON:

`{v:1,data_scope:"synthetic_only",chainId,bnnAddress,contextId,modelHash,schemaHash,inputHash,words:[decimalString×3],margin,score,status,policyVersion,blockNumber,blockHash,rawReturnData}`.

Server calls actual chain BNN at recorded block, identifies artifact zone and enforcement policy separately; no fabricated confidence/probability or future trading guarantee. Payment pricing example **not approved budget**: `price:{amount:"100000",asset:"0.0.0"}` means 0.001 HBAR, not dollar string/default USDC. Real amount/payTo must come from current published config/resolved payable address and validated offered payment requirement ([Hedera server price handling](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/exact/server/scheme.ts), [seller quickstart](https://docs.x402.org/getting-started/quickstart-for-sellers)). Idempotent work/request ID and receipt-linked delivery tracking required; client retry must not cause duplicate recognized work/payment. Precompute/cache resource briefly without payment side effects if needed to prevent known unavailable work charging; test failure/refund handling explicitly.

External client signer `createClientHederaSigner(accountId,privateKey,config)` with `PrivateKey` from Hiero, explicit network; `new x402Client().register("hedera:testnet",new ExactHederaScheme(signer))`, `wrapFetchWithPayment(fetch,client)` ([signer source](https://github.com/x402-foundation/x402/blob/main/typescript/packages/mechanisms/hedera/src/signer.ts), [buyer guide](https://docs.x402.org/getting-started/quickstart-for-buyers)). Configure `setSpendControls({allowedAssets:[{network:"hedera:testnet",asset:"0.0.0",maxAmountPerPayment:<approved integer string>}]})`; default HBAR acceptance does not exist ([Blocky](https://blocky402.com/docs/quickstart)). Worker MUST also enforce durable aggregate daily/mission budget, allowlisted service and **resolved payTo match**, no blind automatic multiple payment retry. Key never enters browser/HCS/paid request.

**Order:** pay for a genuine independently supplied input from agent's own account first, demonstrate delivered work and receipt/cost; then solicit a non-builder buyer for actual risk report. Paid input can be auxiliary strategy report but MUST disclose whether it affects action selection; BNN itself never secretly depends on this HTTP input. Buyer absence/facilitator failure does not block core. Builder funding/self-payments/refunds excluded from revenue; external counterparty identity/team attestation plus transfer receipts required. Report testnet nominal revenue and costs separately by asset; never unsupported net real-dollar profit.

### 10.3 Conditional real MCP endpoint, not REST alias

To fulfill the ENSIP26 MCP enhancement if chosen, **Proposed** service `POST /mcp` (actual full URL stored in `agent-endpoint[mcp]`), compatible MCP protocol `2025-11-25` or explicitly negotiated supported version. This adds a small read-only interface, not an unrestricted trading tool. `GET /mcp` returns 405 if no SSE stream; POST JSON-RPC requests accept application/json and text/event-stream, actual JSON/SSE response as specified. Validate Origin (invalid present Origin→403), rate-limit and authenticate sensitive paths ([official transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)).

Initialize request includes `protocolVersion,capabilities,clientInfo`; response `protocolVersion,capabilities:{tools:{}},serverInfo`; then `notifications/initialized`. Subsequent HTTP requests carry negotiated `MCP-Protocol-Version` ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)). `tools/list` exposes proposed `sentinel.evaluate` with JSON schema `{contextId:string,chainId:integer enum[296,11155111]}`, no additional properties. `tools/call` for that tool returns verified §10.2 evidence via `structuredContent` and matching serialized text content, `isError` on execution failure; no unsafe signing/custody tool ([tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)). A plain REST route or stdio CLI is not this remotely discoverable HTTP MCP service. Paid REST and optional free read-only MCP are separate; do not assert undocumented x402-over-MCP negotiation. If this conditional scope is cut, remove the MCP record and claim rather than leave a dead endpoint.

## 11. Per-prize checkable acceptance blocks

Prize hard bars below are from `[evm-risk-guard]/docs/hackathon/BRIEF.md`'s user-pasted criteria, not independently confirmed ETHGlobal award text. Protocol links ground how evidence is obtained, not a guarantee sponsor accepts the submission. All unchecked boxes remain incomplete; review PASS ≠ deployment/prize PASS.

### A. Hedera — Smartest DeFi Agent (core)

- [ ] **H-S1:** Agent with own actual Hedera account observes admitted unsafe context, records exact BNN result and chooses a distinct protective trade whose own local BNN result is allow; causal observation/action linkage visible.
- [ ] **H-S2:** ≥1 actual Hedera testnet SaucerSwap DeFi trade finalized successfully with positive output and verified balance/transfer deltas, router/executor/token IDs and HashScan receipt; Sepolia-only gating/quotes/transfers/simulation do not count ([SaucerSwap swap](https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-tokens)).
- [ ] **H-S3:** On-chain caps/recipient/route/nonce/pause tests prevent excess/unauthorized spend; over-threshold action does not broadcast without exact single-use operator approval. Approved small action succeeds; rollback preserves budget on failure.
- [ ] **H-S4:** Separate restricted HCS audit contains decision→approval→execution/failure→actual cost receipt references; topic and action receipts publicly inspectable, no simulated execution ([HCS](https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message)).
- [ ] **H-S5:** Same frozen BNN/data/runtime identities and exact words produce bit-identical margin/score on both networks and Python; recorded live calls, signed values, block identities and compiler settings; synthetic-only feature scope visible.
- [ ] **H-S6 enhancement, not hard bar:** Explicit HCS-14 identity correctly resolved after R-ID1/R-ID2, actual registry/profile/account binding and independent golden-vector verification; not HCS-11 alone or guessed ERC-8004 address ([HCS-14](https://hol.org/docs/standards/hcs-14)).
- [ ] **H-S7 enhancement:** Actual LZ Hedera policy delivery changes Sepolia enforcement and evidence reaches HCS via disclosed relay. Any paid external input/coordination claims have receipts/genuine exchange, or are omitted.

### B. Uniswap — Build with Uniswap (core)

- [ ] **U1:** Real Sepolia configured v4 pool has valid mined hook address with only beforeSwap flag, correct PoolManager, local BNN call and real liquidity; pool/hook/runtime configuration verified ([deployments](https://developers.uniswap.org/docs/protocols/v4/deployments), [Hooks](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)).
- [ ] **U2:** Admitted safe swap finalizes with positive output; risk and defer swaps revert atomically; token/pool/context/budget changes rollback while paid network gas is acknowledged. Tests reject forged actor/router/context/expired policy.
- [ ] **U3:** Honest opt-in LP/toxic-flow protection **prototype**, not arbitrary chain censorship or trained real-market protection promise; score obtained on-chain during synchronous hook, no remote verdict substitute.
- [ ] **U4 administrative HARD:** Public open-source GitHub repository and license; actual root `FEEDBACK.md` with honest development feedback.
- [ ] **U5 administrative HARD:** Completed [Uniswap Developer Feedback Form](https://developers.uniswap.org/hackathon-feedback) with actual FEEDBACK.md link and submission confirmation; user authorization/review of personal fields/terms before submission.
- [ ] **U6 administrative HARD:** README identifies final deployed hook/BNN/router integration files and **exact final source line links** at commit; automated line-link check after final edits. Planned filenames/line numbers don't count.

### C. ENS — Best Integration of AI Agents with ENSv2 (core)

- [ ] **E1:** User-approved available root `<BASE_NAME>.eth` is actually registered/authorized and resolves on Sepolia (or verified mainnet stretch); real authority/registration/resolver receipts/state. `sentinel.eth` known unavailable is never assumed owned. Preferred UserRegistry subtree has model entry owner/resolver/expiry evidence; wildcard fallback clearly labeled ([deployments](https://docs.ens.domains/learn/deployments), [subnames](https://docs.ens.domains/ensv2/subnames)).
- [ ] **E2:** Root index/task routes and selected child text/address/schema records are read live through Universal Resolver. Production dependency graph/source/bundle audit finds no hard-coded registry/resolver/model/address/schema URI/model hash/task→model map/endpoint/fixture/price and no owner-manifest or failed-resolution fallback. Protocol ABIs, bounded codecs, transport/chain metadata and user-chosen bootstrap name are allowed.
- [ ] **E3:** Root ENSIP26 web/context, exact ENSIP24/28 account words/chain list/valid per-account consent and ENSIP31 preference resolve live; child inventory `class`, `schema`, `task`, `kind`, `version`, `model-hash`, `input-schema`, `output-schema`, `agent-context` validates exactly. MCP/A2A/ENSIP25 only claimed when real; ENSIP27 node schema is not conflated with inference I/O ([26](https://docs.ens.domains/ensip/26), [27](https://docs.ens.domains/ensip/27), [28](https://docs.ens.domains/ensip/28)).
- [ ] **E4:** Preferences round-trip as **8+9=17 bytes**, malformed entry invalidates whole record. Root ENSIP19 supplies payee; root ENSIP31 supplies payment chain/asset; child ENSIP19 supplies model target; validated root context supplies adapters. `accounts[...]` is association only, never payment/swap/inference/call target; literal address display retained.
- [ ] **E5:** Root live directory enumerates ≥2 distinct normalized model subnames/artifact hashes including BNN and real additional transformer/ML; no BNN twin/aliases counted twice. Each resolves its exact context/name/root/task/deployed chains. An authorized task-route or allowed model-record edit changes actual model invocation after refresh without rebuild; default/inherited wrong-name or foreign-root/duplicate entries fail closed.
- [ ] **E6 HARD:** Actual hosted HTTPS **working live demo link**, fresh headless real-RPC/ENS (no record/model mocks) passes root→task→child→schema/address→both real model calls, BNN twin proof and resolved action preview; separately authorized real guarded-action receipt included. No private keys required for read-only hosted check; video/mock-only/local-only cannot qualify.
- [ ] **E7 constrained self-maintenance:** ≥2 dedicated model resolver instances with explicit UserRegistry routing and approved deploying-key grants per §9.6. Live positive update/role reads, forbidden frozen-key/payment/root/other-model/upgrade/admin simulations/fork tests and live revocation with subsequent failed write. Demonstrate shared-instance grant has no name scope. If deployment/isolation/grants unverified, explicit `owner_only_wildcard`, **E7 incomplete**, no fully self-maintaining directory claim ([EAC](https://docs.ens.domains/ensv2/enhanced-access-control), [resolver](https://docs.ens.domains/ensv2/permissioned-resolver)).
- [ ] **E8 two real models + routing:** Task choice comes from resolved root routes, actual child ENSIP19 address+integrity-checked I/O schema encode/decode real inference. Record both chains/addresses/schema CIDs/function/args/rawReturnData/decoded result/block hashes for BNN and distinct second model. Second artifact/weight verification + conformance succeeds; mock REST/dummy bytecode/alias BNN fail. Advisory output never replaces immutable hook/executor gate.
- [ ] **E9 multichain frozen identity:** BNN explicit setter receipts + UR readbacks for Sepolia **0x80AA36A7** and Hedera **0x80000128**, both match canonical model/schema/data/inference proof and getters. `model-hash` full SHA256 equals artifact and descriptor, not keccak/truncated ID; each declared second-model chain has real address/code/weight identity. Changed wrong code/CID/hash or missing/unsupported chain blocks, no root/coinType60/default shortcut; delegate cannot mutate frozen hash/schema.
- [ ] **E10 optional mainnet:** Mainnet ownership/resolution only with real mainnet receipts; otherwise not claimed. Never conflate optional mainnet with required two-model live flow or passed constrained EAC milestone.

### D. Hedera — Most Profitable Agent (bonus only)

- [ ] **H-P1 HARD:** Actual agent's own Hedera account both receives ≥1 payment for delivered work and spends ≥1 payment for a genuine external input; funding/network fees alone do not replace paid input/work.
- [ ] **H-P2 HARD:** Revenue counterparty independently operated, **not builder-owned**; disclose builder-controlled account exclusion and independent counterparty attestation plus actual transfer debit/credit receipts. Different account address alone is insufficient ([Hedera exact scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)).
- [ ] **H-P3 HARD:** Revenue/cost ledger and real receipts viewable on HashScan; transfer payer identified from economic debit, not facilitator transaction ID; refunds/self-payments/funding excluded, receipt/work idempotency prevents double counting.
- [ ] **H-P4:** Testnet nominal amounts/currency/units and realized-work status truthful; no claimed mainnet real revenue/profit without mainnet receipts. If no external buyer, revenue **0**, hard bar incomplete; core demo unaffected.
- [ ] **H-P5 optional:** Directory discovery/HCS ledger/HCS-14 identity/other-team agent payment only claimed with corresponding live discovery/settlement/identity evidence. x402 availability alone is not successful business revenue ([Blocky supported](https://api.testnet.blocky402.com/supported)).

## 12. Component-specific verification strategy

No runtime tests or deployments were performed in writing this document. The following are **future gates**, not passing results. Implementers must pin dependencies, TDD the contract/math/adapters, then separate Sonnet review + actual local verification; webapp headless verification before done. Document-only verification of this spec is separate.

| Component | Required local tests | Required live/evidence checks / stopping condition |
|---|---|---|
| Artifact/export/data | Strict loader; digest tamper/duplicate JSON/size/base64/shape/threshold/padding rejection; frozen schema/category comparison; exact offsets 6144/3072/16/706; prefix/length/hash constructor negatives; payload hex golden vectors | Frozen artifact hash/runtime identities and deployment code match; no differing immutable/runtime patches; reject upgraded/wrong data. |
| Encoder | Every numeric field at zero,65535 and all `2^k−1`,`2^k`,`2^k+1` valid boundaries; all16 categories, token reversal invariance, invalid types/bools/keys/counts/unknown pairs | Python/client three words exact; cross-chain mapping same schema; synthetic identifiers never sent as real token targets. |
| BNN | ≥1,000 seeded packed-vector differential cases plus valid encoded fixtures; all-zero/all-one/alternating lanes; hidden threshold ties/±1; signed extremes; low32 output padding; trace hidden0/hidden1/output dot to first divergence; clamp helper boundaries and valid model behavior | Same corpus Python/local/Sepolia/Hedera raw ABI return+decoded margin/score exact; block numbers/hashes and both code/data hashes; live UI equality; measured gas, no invented probability or all-input formal proof. |
| Shared context/policy | Auth/replay/revoke/expiry/chain/adapter/amount/venue/model/schema negatives; bool direction/32B data format; consumed rollback; cutoff tightens only; missing/expired policy fail closed | New context for repeat live demos; synthetic admission actor bindings verified. |
| Uniswap hook/router | Real pinned local v4 pool + liquidity; hook permission flags/address; PoolManager-only hooks/callback; wrong sender/EOA forged actor/tx.origin forwarding; allowed/risk/defer; price limit partial fill/no positive minOut; settlement currency delta zero; wrong pool; reentrancy; nested error decoding and rollback/no durable denied event | Real Sepolia safe receipt and rejected tx/error; actual creator factory code/address salt args; code size normal limits (no oversized Anvil masking); README final lines and FEEDBACK/form evidence. |
| Hedera executor/SaucerSwap | Exact params/path/recipient; quote stale/deadline/slippage/input decimals; unauthorized agent/approval/pause/route/cap/epoch; observation distinct from trade; BNN deny; approval replay/policy-change; router failure rollsback budgets; association/allowance negatives; HBAR scaling/refund/unwrap if enabled | Actual funded/associated executor + fresh positive quote + small successful native trade; output/balance deltas/status/charged fees; primary/fallback both honestly labeled; blocked if no liquid route. |
| Hedera deployment | Compiler target compatible with active EVM; init/runtime/transaction envelopes; gas budget profiling; no chain-variable opcodes reachable in evaluate; denomination round-trip with tinybar/weibar | Query actual chain/config before broadcast, actual total gas≤10M target and≤active15M cap; runtime≤24576 and creation fit; separate receipt fee units. |
| LZ OApps | Endpoint/peer/type/schema/GUID/origin negatives; ABI encode/decode golden vectors; version out-of-order/duplicate/full replacement/TTL/hash/cutoff/entry+byte limits; quote/send options equality; native exact fee ±1; unknown subject/target; same-input recomputation provenance; relay crash/retry | Bidirectional real quote→GUID→delivery receipts and active DVN/library/Executor configs; actual source-policy-induced hook behavior (not nonce/stale context denial); evidence received then HCS; endpoint presence insufficient. |
| HCS identity/audit | Mock SDK receipt failures/sequence retry; 1024B serialized bound; schema attribution/no secret; event/receipt dedup; rollback/failure fees; ledger rebuild; canonical/did-vs-aid golden vectors after resolution; profile/registry/account signature validation | Real topics/messages/HashScan receipt reconciliation; R-ID1/R-ID2 closed with pinned source/review; actual discoverable HCS14/HCS11 identity; genuine HCS10 exchange if claimed. |
| ENS records/client | Normalize/DNS/namehash/UR/CCIP; root v2/model v1; ≥2 unique descendant names/tasks/routes/artifacts; exact keys/coinTypes; IPFS CID/16KiB limits/node-vs-I/O schema; view-only ABI/codec bounds; frozen SHA/code/chunk verification; owner-vs-model address separation; EAC key/coinType resources and dedicated-instance/forbidden-key/revoke tests; account word/consent/1271 and 17-byte payment full-record tests; stale snapshot/foreign-root/default fallback/source graph negatives | Root and ≥2 real model entries; explicit BNN twin setters/readbacks; second actual artifact/conformance; hosted fresh headless task→model→schema/address→both real calls+proof/action preview; live permitted update and revoked/other-model/frozen-key failures for E7; unverified isolated EAC honestly owner_only_wildcard. No owner-manifest/model hardcode fallback. |
| x402 bonus | Unpaid402/signature/verify/settle success/fail/pending/malformed/expired/replay; raw HBAR price; wrongnetwork/asset/payTo/feePayer; max+aggregate budget; same signed payment duplicate/request delivery dedup; generic transaction vs legacy transactionId adapter; failed work/refund ledger | Genuine external input receipt+content and independent buyer delivered-work receipt; actual payer debit/payTo credit; no buyer→zero revenue; no settlement success from supported response. |
| Conditional MCP | initialize/version/capability then initialized; tools/list/call schema; structuredContent+text match; Origin rejection; requests/notifications HTTP status/Accept; read-only no key leakage; unknown/error tool | ENS-resolved endpoint reachable by actual MCP client and read-only BNN evidence works; otherwise omit record/claim. |

**Evidence bundle proposed format:** committed source revision/compiler/lockfile hashes, complete fixture inputs/words, artifact/model/schema/runtime hashes, addresses/native IDs/chains, context/policy/approval records, raw ABI returns, receipt status/block/tx/hash/gas/fee, token balance deltas, explorer URLs, LZ GUID/origin/delivery, HCS topic/sequence, ENS record read block/registration/update proofs, x402 settlement/work/counterparty attestations, fresh hosted browser test output. Captured/fork/live evidence clearly differentiated. No credentials or personal information sent to external services without explicit user authorization.

## 13. Build risks, decisions requiring approval and exit gates

| ID | Risk / open decision | Required closure; no speculative replacement |
|---|---|---|
| R-ID1 | HCS14 standard/SDK JSON canonical key-order conflict | Pin corrected/approved implementation; golden-vector compare standard and SDK, maintainer/source evidence; architecture revision+fresh Fable PASS if material identity change. |
| R-ID2 | HCS11 uaid:did requirement vs canonical HCS14 uaid:aid | Decide supported resolvable DID or explicitly sourced standards compatibility; no prefix rewrite. Update identity architecture/spec/review before building it. |
| R-HTS | Exact contract self-association ABI/authorization and executor token approvals | Pin official HTS source and actual token metadata; live self-association/allowance tests; no guessed library signature or signer-only association. |
| R-GAS | Gas/endian/sign/masks/init/runtime and chain config | Differential traces, compiler/code hash evidence, actual deployment/complete native trade gas with headroom; current docs cap15M, target10M. |
| R-V4 | HookMiner/core/periphery/BaseHook incompatibility and constructor/factory wiring | Pin coherent revisions, local compile/import/constructor validation, real factory code and mined address; freeze one-time router binding; no overlarge local size masking. |
| R-ROUTE | SaucerSwap aliases/HTS liquidity/path/fee/funding/quote | Actual positive quote+small successful preflight for primary or fallback; none liquid→native DeFi blocked. |
| R-LZ | Supported bidirectional libraries/DVNs/Executor and tinybar fee | Query real deployed configs/eid, quote/pay/delivery both directions; no worker addresses invented. Unsupported→explicitly incomplete LZ milestone, no full-brief completion claim. |
| R-ENS | User-chosen available root/registrar token/price; ENS-ready UR/CCIP/data; UserRegistry explicit subtree + unique per-model resolver initialization/roles | Known sentinel.eth unavailable→user gate; pin source/CLI/salts/role/init/calldata, live receipt/record/consent tests; CLI may only emit unsigned plan. Shared-resolver name scope unsupported: failure→owner_only_wildcard, zero agent grants, E7 incomplete. |
| R-ENS-MODEL | Distinct additional real model, frozen artifact canonicalization/tokenizer/ABI/chunk proof, retrievable content-addressed schema and bounded codecs | Additional model owner supplies verified deployment/conformance; no BNN alias/mock/modelHash getter invention; absent second model blocks E5/E6/E8. Runtime/weight/CID/hash mismatch prevents call. Does not change core gate or deploy ownership. |
| R-ENS-REVIEW | Material directory/EAC/schemas/routing supersede prior Fable PASS | Fresh independent Fable PASS for revised docs before ENS builds; approved budgets/names/model inventory remain human gates. No claim old review covers new design. |
| R-HTTP | Working hosted client, remote MCP optional, HTTPS endpoint integrity | Real live URL/headless flow; don't publish dead endpoint/protocol alias. |
| R-X402 | Package version/schema mismatch, Blocky maturity, external input/buyer | Matched published SDK plus actual receipts; cost-first; no buyer zero revenue, not blocking core. |
| R-BUDGET | User spend cap, mission allowance, epoch/threshold/operator approval/account custody | User selects explicit testnet budgets/keys/funding and authorized actions; docs/workflow/agent message never authorize transactions. |
| R-PRIZE | Exact current event hard bars/feedback form/personal fields | Re-check live sponsor criteria; authorize/review form submission and proof links; no invented prize eligibility or guaranteed award. |

**Exit gates:** (1) spec source/content verification; (2) separate Fable spec review PASS; (3) resolve material identity changes with reviewed architecture/spec; (4) user approves design/budgets before product implementation; (5) researched pinned implementation plan; (6) Sonnet implementation, separate Sonnet review PASS and local verification PASS; (7) live component evidence and hosted headless test; (8) administrative submission checks. This document does **not** waive any gate.

**Verification completed for this spec only:** all named local research/architecture inputs read; relevant Python/math/data loader source inspected; live primary docs/source fetched; artifact canonical SHA-256 matched and payload sizes `[6144,3072,16,706]`=9938, STOP runtime9939 verified; ENS preference lengths8/9/17 and chains296/11155111 verified; read-only Mirror Node contract identities confirmed; new identity conflicts escalated to parent. Product/runtime/deployment/payment tests: **N/A — documentation step**. Separate review remains pending; ticket must not be marked done on author verification alone.
