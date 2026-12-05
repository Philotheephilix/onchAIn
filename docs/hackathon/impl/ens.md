# ENS live model-directory Implementation Plan

## Model-directory revision (changelog)

- **Material change, 2026-12-05 — fresh Fable gate REQUIRED.** Previous architecture/spec/implementation-plan PASS does not cover this revision; no ENS builds until revised spec receives independent Fable PASS.
- Root becomes a live directory index/task router; `risk-bnn.<BASE_NAME>` plus ≥1 distinct real transformer/ML subname replace `guard`/`hedera` chain selectors. Each entry publishes explicit ENSIP19 model addresses, exact metadata, frozen artifact SHA256 and integrity-checked I/O schemas; live app resolves→encodes→calls both models.
- Preferred UserRegistry subtree routes each model to its own PermissionedResolver with key/coinType EAC grants to its deploying agent. Grants are resolver-wide, **not per-name**. Unverified isolation degrades to owner-only wildcard records with EAC milestone incomplete, never broad shared-resolver agent rights.
- Preserve 17-byte ENSIP31 preferences, ENSIP28 association-only/no-call-target semantics, user-chosen available base-name gate, functional hosted live link/fresh headless check, and authoritative [`00-shared-contracts.md`](00-shared-contracts.md). No product code/deployment or other sponsor/core-plan changes in this revision.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax. Follow the repo's model-routing and independent-review gates; do not treat this document as authority to build, fund, sign, register, deploy, publish, or commit.

**Goal:** Ship a registered Sepolia directory root and ≥2 distinct real model subnames (frozen risk BNN + another verified transformer/ML artifact), explicit per-chain contract records, per-model schema/hash metadata, constrained EAC self-maintenance and a hosted live resolve→task-route→model-call demo. BNN twins are one model, not two.

**Architecture:** Separate `sentinel-ens/` workspace contains owner-only directory registration/admission tooling, pure codecs, schema integrity/verification and static browser client. Root ENSIP26 JSON indexes exact models/task routes and existing action adapters; inference contract addresses live only in child ENSIP19 records. All discovery uses normalized names and UR from pinned viem metadata, never application resolver/registry literals or owner-manifest fallback. Preferred UserRegistry + dedicated per-model PermissionedResolvers enable honest isolated EAC. Wildcard owner-only fallback preserves live directory but not self-maintenance claim. Optional read-only BNN MCP stays independently removable.

**Tech Stack:** TypeScript, viem, Vite, Vitest, Playwright; pinned experimental ENS CLI for resolver creation/registration assistance; official ENSv2 deployed contracts, not a new custom ENS Solidity contract; optional read-only MCP SDK/Express service.

**Spec:** `[evm-risk-guard]/docs/hackathon/03-spec.md` §§9–10.3, **E1–E10**; architecture `[evm-risk-guard]/docs/hackathon/01-architecture.md` §8. Prior `04-spec-review.md` PASS is superseded for this material ENS change. Revised Opus spec→fresh Fable PASS before product builds; user design/budget approval and separate Sonnet implementation review/verification remain gates. [`00-shared-contracts.md`](00-shared-contracts.md) overrides this plan on shared ownership/names/paths: core alone owns canonical `SentinelBNN`, `ContextRegistry`, `SentinelTypes`, `ISentinel*` under `smollm-onchain/contracts/` and `interfaces/`; ENS imports generated artifacts, never duplicates Solidity/tuples or changes policy/OApp constructor choreography.

## Global constraints

- PLAN ONLY. This step writes only this requested plan; no package installation, product source, transaction, registration, hosting publication or commit.
- Ethereum Sepolia ENS resolution chain `11155111`; Hedera execution chain `296`. ENS names/records are not registered on Hedera. Bootstrap name, transport configuration, protocol ABIs and library chain metadata are allowed; discovered identities/addresses/topics/endpoints/prices are not application constants ([ENSv2 app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers)).
- Pinned ENSv2-ready viem version must be ≥`2.35.0`; always pass explicit address coin type ([readiness](https://docs.ens.domains/web/ensv2-readiness)).
- `payment-preference` and owned-account records are ENSIP-24 **binary data**, not text. Consent associations never select a payment recipient or swap adapter ([ENSIP-24](https://docs.ens.domains/ensip/24), [ENSIP-28](https://docs.ens.domains/ensip/28), [ENSIP-31](https://docs.ens.domains/ensip/31)).
- Preserve `synthetic_only`; BNN `evaluate(uint64[3]) → (int32,uint16)` is canonical project `ISentinelBNN` from spec §4/reconciliation, not an ENS/vendor model standard. A distinct frozen additional transformer/ML may supply **advisory decision context only**, never replace hook/executor BNN or silently become trading authority. No retraining/core-model changes, real-market accuracy, calibrated probability, oracle-free feature provenance or fully serverless-system claim.
- Root ENSIP19 address records are payable accounts; child ENSIP19 records are model contracts. Root preferences choose payment chain/asset, not inference chain. `accounts[...]` may never become **any payment/swap/inference/call target**. No root/context model-address shortcut when child resolution fails.
- Exact custom model keys `task`, `kind`, `version`, `model-hash`, `input-schema`, `output-schema` use ENSIP5. ENSIP27 `class`/`schema` classify node **text records**, not model I/O. URI/ABI/artifact hash/task mapping/sample arguments resolve live and are not bundled defaults ([ENSIP5](https://docs.ens.domains/ensip/5), [ENSIP27](https://docs.ens.domains/ensip/27)).
- Private keys/commit secrets stay out of browser, public records, evidence, logs and git. Transactions need the user's explicit authorized wallet/budget. Existing untracked transformer/deployment experiments are untouched.
- HCS-14 R-ID1/R-ID2 remain upstream blockers; do not invent a UAID. Publish only a verified identity, otherwise display `identity_pending` and disable claims requiring it; full identity milestone remains incomplete.
- No fake link or example endpoint as a deployed value. Submission requires an actual reachable HTTPS live client and, if claimed, working MCP endpoint. Current live demo URL: **not deployed by this planning step**.

## Review focus

1. ENS data changes while RPC calls are in flight: an older response must not overwrite the current name/snapshot or authorize a transaction. Task 4 adds a name-generation race test; Task 7 adds transaction-time re-resolution.
2. Valid but oversized context or endpoint content: bounded parsing, safe text rendering and unsupported capabilities must not crash the client or become executable HTML. Tasks 2/4 add size/injection tests.
3. A fleet subname inherits parent/default records: distinguish intentional wildcard resolution from independently owned subname tokens, and reject a returned context whose `ensName` does not match the selected fleet name. Tasks 3/4 add inherited-context tests.
4. Hedera account key rotation or non-ECDSA control: recoverable alias consent alone must not be presented as proof of current native-account custody. Task 3 adds Mirror Node key/alias mismatch and rotated-key preflight rejection.
5. Changed destination after a wallet preview or a pending record write: pending is not final; require fresh resolution, simulated call and renewed confirmation before broadcast. Tasks 3/7 add reverted/replaced write and changed-target tests.

---

## 1. Research, exact-name blocker and source corrections

Read the brief, architecture, spec and **all five** research files under `[evm-risk-guard]/docs/hackathon/research/`, including their unresolved sections. Inspected `[evm-risk-guard]/riskguard/features.py`, `inference.py`, existing deploy package and `smollm-onchain/contracts/ByteChatV20.sol`/`hedera-deploy/deploy-v20.mjs`. The repo has no existing ENS app/workspace. Preserve Python as the encoder/math reference; the STOP-prefixed transformer loader is the BNN slice's deployment precedent, not an ENS record schema. Do not copy its signer, account or spend cap.

**Research now, 2026-12-05:** primary ENS docs and pinned contract/CLI source re-fetched. Google/Bing web-search discovery attempted with protocol-only queries; Google returned an error page and Bing unrelated results. No dedicated WebSearch tool was available; neither result is technical evidence. URLs below are actual confirmed primary docs/source, not search snippets.

**Read-only Sepolia preflight performed:** RPC `https://ethereum-sepolia-rpc.publicnode.com`, chain `11155111`, block **12276699**. Official registrar `isAvailable("sentinel")` returned **false**; MIN/MAX commitment age getters returned **60 / 86400 seconds**. All six addresses in §2 had nonempty code. `getRegisterPrice("sentinel",31536000,MockUSDC)` reverted; no successful quote, ownership, registration or fee-token payment is established. State is time-sensitive and MUST be rechecked. False availability can reflect registered, reserved or grace-period state; it does not establish the user's ownership ([registrar](https://docs.ens.domains/ensv2/eth-registrar), [exact deployed ABI](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/deployments/sepolia/ETHRegistrar.json)).

**Hard gate:** do not promise fresh `sentinel.eth` registration. Stop until the user approves an available alternative base name, or verifies authority over the existing `sentinel.eth` and approves using it. Do not silently choose another name. All `<BASE_NAME>` and derived fleet names below are runtime owner-tool input; no placeholder is published. Read-only client/codecs can be built after normal design approval without closing name registration, but E1/E6 cannot pass until the actual name works.

Corrections against the research/brief:

- Research contains truncated/odd-length payment hex. Use the spec's corrected **17-byte** record in §4, generated and independently decoded ([ERC-7930](https://eips.ethereum.org/EIPS/eip-7930), [ENSIP-31](https://docs.ens.domains/ensip/31)).
- Research's manual Universal Resolver snippet hardcodes a literal despite its heading; never copy it. Use `client.chain.contracts.ensUniversalResolver.address` ([viem action source](https://github.com/wevm/viem/blob/viem%402.58.10/src/actions/ens/getEnsAddress.ts)). The pinned action accepts **bigint** coin types; old web examples listing `number` are not the pinned API.
- ENSv2's PermissionedResolver generic `grantRoles` is **disabled**; use `grantSetterRoles(bytes,address)` and inherited `revokeRoles`, not a guessed `revokeSetterRoles`. Grants are key/record-type scoped but apply across **every name on the resolver** ([docs](https://docs.ens.domains/ensv2/permissioned-resolver), [pinned source](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/resolver/PermissionedResolver.sol)).
- Resolver/EAC deployment is supported in official Sepolia docs and code exists at implementation/factory. `grantSetterRoles` is key/coinType-scoped, but DNS name/value ignored and **all names on the instance** affected. Dedicated resolver per model is the documented isolation mechanism; actual proxy initialization, UserRegistry routing and grants MUST be simulated/live-verified. Fallback keeps wildcard records owner-only; no broad shared-instance agent grant. No StandaloneHCA/session-wallet claim ([resolver](https://docs.ens.domains/ensv2/permissioned-resolver), [subnames](https://docs.ens.domains/ensv2/subnames)).
- ENSIP27 `schema` uses URI/CBOR JSON Schema2020-12 for **string-valued node text properties**; model I/O is separate `input-schema`/`output-schema`. Project selects content-addressed IPFS URIs and `class="Contract"`, not a guessed standardized `Model` class ([ENSIP27](https://docs.ens.domains/ensip/27)).
- MCP is a real protocol endpoint, not `GET /api/risk-verdict` renamed. Read-only MCP is independent of optional x402 revenue; A2A/ENSIP-25 omitted unless genuinely implemented and verified ([ENSIP-26](https://docs.ens.domains/ensip/26), [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)).

## 2. Infrastructure, dependencies and repo boundaries

### Verified official Sepolia values — deployment tooling/evidence ONLY

All below are from [ENS official deployments](https://docs.ens.domains/learn/deployments). The browser must not embed these literals; use chain metadata for UR and name discovery for its resolver. Owner tooling records a refreshed official infrastructure manifest and checks bytecode/chain before use.

| Contract | Address | Code bytes observed at block12276699 |
|---|---|---:|
| Upgradable Universal Resolver proxy | `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe` | 2491 |
| ETHRegistrar | `0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3` | 8037 |
| ETHRegistry | `0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4` | 16000 |
| VerifiableFactory | `0xda70306c98e97ece36f997a21368e53298572991` | 1524 |
| PermissionedResolverImpl | `0x115eb53f0c60696633855f90b138178fb40b2b2c` | 15608 |
| MockUSDC | `0x240b0316df57887dbbe58b586508b19e633a14aa` | 4309 |

Sentinel resolver instance, BNNs/adapters/policies, wallets, HCS topics and live URLs are **not yet known/deployed** in this slice. Never populate them with examples. Record actual Sepolia transactions under `https://sepolia.etherscan.io/tx/<txHash>` and contracts under `/address/<address>#code`. Hedera topic/account/contract evidence uses `https://hashscan.io/testnet`; canonical native IDs/aliases come from [Mirror Node account API](https://docs.hedera.com/hedera/sdks-and-apis/rest-api/accounts), not conversion guesses.

### Pins confirmed from official registries/source (no installs performed)

Use `npm install --save-exact` / `--save-dev --save-exact` only during approved implementation; commit lockfile only if user asks for commits. Initial exact pins:

- `viem@2.58.10` ([registry](https://registry.npmjs.org/viem/latest)); `zod@4.6.7` ([registry](https://registry.npmjs.org/zod/latest)).
- `typescript@7.0.2`, `vite@8.4.1`, `vitest@5.1.2`, `tsx@4.23.15`, `@playwright/test@1.65.2` ([TypeScript](https://registry.npmjs.org/typescript/latest), [Vite](https://registry.npmjs.org/vite/latest), [Vitest](https://registry.npmjs.org/vitest/latest), [tsx](https://registry.npmjs.org/tsx/latest), [Playwright](https://registry.npmjs.org/@playwright/test/latest)). Proposed workspace runtime Node26; verify pin compatibility with typecheck/build rather than assuming latest versions compose.
- MCP `@modelcontextprotocol/sdk@1.32.2`, `express@5.3.0` plus matching `@types/express`/`@types/node` development pins checked at install ([SDK registry](https://registry.npmjs.org/@modelcontextprotocol/sdk/latest), [Express registry](https://registry.npmjs.org/express/latest)). Use v1 stable SDK imports; current `main` is a different v2 alpha/workspace API, not a compatible drop-in ([v1.x README](https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x)).
- ENS CLI commit **`9aa8a8cc3d5804b0c094babce135fed3089646c2`**, install locally, not globally: `npm --prefix "$ENS" install --save-dev --save-exact 'https://pkg.pr.new/ensdomains/ens-cli/@ensdomains/cli@9aa8a8cc3d5804b0c094babce135fed3089646c2'`. Verify artifact/install and `ens --help` before execution; pkg.pr.new availability is unverified ([CLI install](https://github.com/ensdomains/ens-cli), [pin](https://github.com/ensdomains/ens-cli/commit/9aa8a8cc3d5804b0c094babce135fed3089646c2)).
- Vendor needed official ABIs from contracts-v2 **`5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb`**, the revision linked by official deployments. Preserve source revision/checksum, not unpinned GitHub `main` ([PermissionedResolver source](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/resolver/PermissionedResolver.sol)).

### Exact proposed file map

All paths below are relative to **`[evm-risk-guard]/`**. They are **future creates**, not claims files exist. No existing inference/transformer source modification is required.

| Files | Responsibility |
|---|---|
| `sentinel-ens/package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `index.html`, `.gitignore` | Isolated build/test/app scripts; ignore secrets/results/session files; no production secrets |
| `sentinel-ens/src/ens/abi.ts`, `infrastructure.ts`, `resolve.ts` | Pinned protocol ABIs; metadata-only bootstrap; one UR read path for text/data/address/name resolver |
| `sentinel-ens/src/records/payment.ts`, `accounts.ts`, `context.ts`, `model.ts`, `schemas.ts` | Byte-exact codecs/consents; root directory v2/model context v1; strict ENSIP27 record schema; integrity-checked I/O/ABI/verification descriptors |
| `sentinel-ens/src/actions/model.ts`, `proof.ts`, `guarded.ts`, `mcp.ts` | Task→resolved child→real model calls; BNN twins; resolved authorized action preview; optional BNN MCP |
| `sentinel-ens/src/app.ts`, `styles.css` | Functional static client states; design skill before implementation; no charts required |
| `sentinel-ens/scripts/preflight.ts`, `register.ts`, `publish.ts`, `verify.ts`, `delegate.ts`, `check-no-hardcodes.ts` | Owner root/UserRegistry/model-subname admission, explicit resolvers, schema publishing, grant/revoke, dry-run+receipt/readback, production scan |
| `sentinel-ens/server/mcp.ts`, `server/index.ts` | Stateless read-only BNN MCP HTTP service, no signing keys |
| `sentinel-ens/test/payment.test.ts`, `accounts.test.ts`, `context.test.ts`, `model.test.ts`, `schemas.test.ts`, `resolve.test.ts`, `publish.test.ts`, `delegation.test.ts`, `actions.test.ts`, `mcp.test.ts` | Byte/schema/identity/routing/isolation negatives and failure states |
| `sentinel-ens/e2e/live.spec.ts`, `failure.spec.ts` | Fresh hosted real-RPC two-model routing/proof flow and failure/race regressions |
| `sentinel-ens/results/preflight.json`, `registration.json`, `models.json`, `records.json`, `delegation.json`, `live-demo.json` | Generated nonsecret registry/model/resolver/chain/raw-call/receipt/URL evidence; no production fallback |

**Upstream input contract:** owner publish consumes verified existing deployment evidence `--manifest <absolutePath>`, actual admitted fixture evidence `--fixtures <absolutePath>` and **directory model inventory `--models <absolutePath>`**, never guessed sibling paths. Core/Uniswap/Hedera supply actual BNN/adapters/registry/policy addresses, hashes, receipts, native account/topic IDs and fixtures as already defined; ENS does not modify those slices. Model inventory defines each user-approved label/task/kind/release/artifactSha256/canonicalization recipe, actual per-chain addresses/code/immutable weight-chunk evidence, generated ABI, supported codec, I/O schemas and valid demo args. Risk BNN consumes canonical shared `ISentinelBNN` and both chains. Additional-model owner must supply verified distinct artifact/deployment/conformance; candidate existing `ByteChatV20.nextToken(bytes)` needs real tokenizer/header/chunk/history evidence, not ISentinelBNN getter assumptions. Missing second verified model blocks E5/E6/E8, not permission to register a mock. No ENS product contract or model deploy in this slice. Agree exact inventory shape/inputs before Task3. Tool compiles these into frozen schemas and ENS records; **browser never imports manifest/models/results/fixtures JSON**.

## 3. External ABI inventory — pin and typecheck, do not guess

Use exact ABIs from the linked source. Solidity contract/interface types `IRegistry`/`IERC20` encode as ABI `address` ([Solidity ABI](https://docs.soliditylang.org/en/latest/abi-spec.html)).

**Registration surface** ([deployed ETHRegistrar ABI](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/deployments/sepolia/ETHRegistrar.json), [IETHRegistrar](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/registrar/interfaces/IETHRegistrar.sol)):

```solidity
isAvailable(string label) external view returns (bool);
getRegisterPrice(string label,uint64 duration,address paymentToken)
    external view returns (uint256 base,uint256 premium);
MIN_COMMITMENT_AGE() external view returns (uint64);
MAX_COMMITMENT_AGE() external view returns (uint64);
commitmentAt(bytes32 commitment) external view returns (uint64);
makeCommitment(string label,address owner,bytes32 secret,address subregistry,
    address resolver,uint64 duration,bytes32 referrer) external pure returns (bytes32);
commit(bytes32 commitment) external;
register(string label,address owner,bytes32 secret,address subregistry,
    address resolver,uint64 duration,address paymentToken,bytes32 referrer)
    external returns (uint256 tokenId);
```

Register is nonpayable: ETH only funds gas. Use real MockUSDC `mint(address,uint256)` from [deployed MockUSDC ABI](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/deployments/sepolia/MockUSDC.json), only after actual fee-token/price verification. `decimals() → uint8`, `balanceOf(address) → uint256`, `allowance(address,address) → uint256`, `approve(address,uint256) → bool` are [ERC-20](https://eips.ethereum.org/EIPS/eip-20) interfaces. Approve registrar at most the quoted total under approved budget, not unlimited. Recheck price immediately before reveal and stop if changed beyond authorized amount.

**Read/write surface** ([ENSIP-5](https://docs.ens.domains/ensip/5), [24](https://docs.ens.domains/ensip/24), [Universal Resolver](https://docs.ens.domains/resolvers/universal), [PermissionedResolver](https://docs.ens.domains/ensv2/permissioned-resolver)):

```solidity
text(bytes32 node,string key) external view returns (string);
data(bytes32 node,string key) external view returns (bytes);
addr(bytes32 node,uint256 coinType) external view returns (bytes);
resolve(bytes dnsName,bytes callData) external view returns (bytes result,address resolver);
setText(bytes dnsName,string key,string value) external;
setData(bytes dnsName,string key,bytes value) external;
setAddress(bytes dnsName,uint256 coinType,bytes addressBytes) external;
multicall(bytes[] calls) external returns (bytes[] results);
grantSetterRoles(bytes setter,address account) external returns (bool);
revokeRoles(uint256 resource,uint256 roleBitmap,address account) external returns (bool);
hasRoles(uint256 resource,uint256 roleBitmap,address account) external view returns (bool);
```

Setter DNS name is normalized then `toHex(packetToBytes(name))`; reads use `namehash(name)` encoded inside DNS-name UR calls ([app tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers)). Do not confuse `setName` reverse-name record with creating a model subname.

**UserRegistry/parent-registry additions:** vendor pinned `UserRegistry`, `IPermissionedRegistry` and initialization/factory ABIs. Documented registry `setSubregistry(uint256 anyId,address subregistry)` and `register(string label,address owner,address subregistry,address resolver,uint256 roleBitmap,uint64 expiry) returns(uint256 tokenId)` are verified interfaces; IRegistry is ABI address. Initial root grants must include chosen regular roles **and corresponding admin variants**, particularly registrar/renew admins; clone exact pinned initializer/role constants, not guessed bitmaps. `ProxyDeployed` and registry state/owner/resolver/expiry getters must be checked from actual ABI. CLI supports distinct resolver salts, but default per-owner resolver deploy can reuse an instance. Owner tooling tracks unique salts and explicitly passes resolver to subname create ([registry tutorial](https://docs.ens.domains/ensv2/tutorial-contract-developers), [resolver CLI pin](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/resolver.ts), [subname CLI pin](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/subname.ts)). Exact factory/proxy initialization remains R-CLI until locally simulated and live receipt-verified.

**Project interfaces consumed, not vendor claims:** spec BNN `evaluate(uint64[3]) returns(int32,uint16)`, `modelHash()`, `schemaHash()`, `dataContract()`, `dataRuntimeHash()`; context `getContext(bytes32)`, `revoked(bytes32)`, `consumed(bytes32)`; policy `policyState()`; Sepolia adapter `swapExactInput(bytes32,uint160)`; Hedera adapter `executeProtectiveSwap(bytes32,bytes32)`. Use reviewed generated deployment ABIs, with full Context tuple from spec §5.1. Do not reconstruct tuple calldata from prose or silently alter these signatures. These follow [Solidity ABI rules](https://docs.soliditylang.org/en/latest/abi-spec.html); upstream implementation must agree.

## 4. Exact records and pure codec requirements

### Required inventory — root vs model addresses are different namespaces

| Name scope / exact key/profile | Kind | Required value | Citation |
|---|---|---|---|
| Root `agent-context` | Text | **Directory JSON v2**, exact spec §9.2: full model-name index/task routes, root identity/adapters/registries/policies/topic/account/action fixtures; no copied BNN address/hash shortcuts | [ENSIP26](https://docs.ens.domains/ensip/26) |
| Root `agent-endpoint[web]`, conditional `[mcp]`/`[a2a]` | Text | Actual HTTPS live link; protocols only if verified | [ENSIP26](https://docs.ens.domains/ensip/26) |
| Root `accounts[296]`, `accounts[11155111]` | Data | Consecutive ABI address words, association only | [ENSIP28](https://docs.ens.domains/ensip/28) |
| Root `accounts-chains` | Data | `abi.encode(uint256(296),uint256(11155111))`,64B, no dynamic-array header | [ENSIP28](https://docs.ens.domains/ensip/28) |
| Root `accounts[296][<lowercase0xAccount>]`, `accounts[11155111][<lowercase0xAccount>]` | Data | `abi.encode(uint256 expiresAt,bytes signature)` per actual listed account | [ENSIP28](https://docs.ens.domains/ensip/28) |
| Root `payment-preference` | Data | Exact17B below, HBAR EVM296 + ETH Sepolia | [ENSIP31](https://docs.ens.domains/ensip/31) |
| Root `addr(node,0x80000128)`, `addr(node,0x80AA36A7)` | Address | Actual authenticated **payable account** on each chain | [ENSIP19](https://docs.ens.domains/ensip/19) |
| Each model `class` | Text | `Contract`; standard class, not invented `Model` primitive | [ENSIP27](https://docs.ens.domains/ensip/27) |
| Each model `schema` | Text | Content-addressed IPFS URI for node-record JSON Schema2020-12; all properties strings, kebab-case keys, no model I/O conflation | [ENSIP27](https://docs.ens.domains/ensip/27) |
| Each model `task`, `kind`, `version` | Text, custom project keys | Stable task ID, bnn/transformer/ml kind, published entry/release metadata version; metadata edits never replace frozen artifact identity | [ENSIP5](https://docs.ens.domains/ensip/5) |
| Each model `model-hash` | Text, custom | Full artifact SHA256 `0x`+64 lowercase hex, never payload/runtime keccak/truncated ID; no agent setter grant | [ENSIP5](https://docs.ens.domains/ensip/5) |
| Each model `input-schema`, `output-schema` | Text, custom | Integrity-checked `ipfs://<CID>` descriptors with concrete read ABI/codec/input-output bounds/verification from spec §9.2; owner-frozen references | [ENSIP5](https://docs.ens.domains/ensip/5) |
| Each model `agent-context` | Text | Exact model JSON v1: name/root/type/description/deployedChains/usage/capability/actual demo args; no address/ABI/hash shortcut | [ENSIP26](https://docs.ens.domains/ensip/26) |
| Each model optional `agent-endpoint[mcp]`/`[web]` | Text | Working endpoint specific to entry; absent if unsupported | [ENSIP26](https://docs.ens.domains/ensip/26) |
| Each model `addr(node,0x80AA36A7)` and/or `addr(node,0x80000128)` | Address | Actual **model contract** per deployed chain; BNN MUST publish both, second model≥1 real supported deployment | [ENSIP19](https://docs.ens.domains/ensip/19) |

CoinTypes explicit bigint **`0x80AA36A7n`** (Sepolia11155111) and **`0x80000128n`** (Hedera296). No coinType60/default substitution; publisher proves explicit setter receipts/readback, since protocol fallback may return a nonzero address even absent an explicit chain record. Root payable records are never inference targets, model addresses are never this app's payee, and association records are never **any** payment/swap/call target.

**Normative schema shapes:** use spec §9.2 as sole root directory v2/model context v1/I/O descriptor contract; do not retain old Sentinel context v1 `model/chains.bnn/fleet` fields. Root models/routes are normalized exact descendants, ≥2≤32 unique model names, ≤64 routes; root/model contexts and schema documents each≤16KiB UTF8. Models have genuinely distinct artifactSha256 values. BNN task `risk-classification`, actual canonical `ISentinelBNN` ABI, codec `uint64x3-v1`, demo args `[[word0,word1,word2]]` decimal strings. Candidate second `ByteChatV20.nextToken(bytes)` uses concrete generated ABI and `uint16le-history-v1`, valid real BOS/SEP/history/tokenizer; advisory result, not a second risk authority. Schema v1/ABI/json limits/units are data, not downloaded executable codecs. Reject unsupported codec/function/chain/CID/schema/hash rather than guessing.

**Frozen verification bundle:** model-hash equals descriptor artifactSha256 and recomputed canonical artifact bytes. Schema declares actual per-chain inference runtime hash and immutable data chunk addresses/runtime hashes/offsets/lengths plus BNN getter checks when present. Owner verifies code/chunks/reconstruction and real conformance before admission; legacy transformer without modelHash() is verified through its own chunk recipe, not fake `ISentinelBNN`. `class`, `schema`, `input-schema`, `output-schema`, `model-hash` owner-only; model agent cannot rewrite frozen identity. Owner/root migration remains a disclosed trust boundary, not claimed irreversible ENS immutability. New weights/schema are newly owner-admitted frozen release/subname.

### Byte-exact payment encoding

ERC-7930 v1: `version(2)||chainType(2)||refLen(1)||ref||addressLen(1)||address`; EIP155 type `0000` with minimal big-endian chain reference ([ERC-7930](https://eips.ethereum.org/EIPS/eip-7930), [EIP155 CAIP350](https://namespaces.chainagnostic.org/eip155/caip350)). ENSIP-31 assigns native-asset semantics to chain identifiers with zero-length target ([ENSIP-31](https://docs.ens.domains/ensip/31)).

- Hedera testnet native HBAR: `0001 0000 02 0128 00` → **`0x0001000002012800`**, 8B.
- Sepolia native ETH: `0001 0000 03 aa36a7 00` → **`0x0001000003aa36a700`**, 9B.
- Entire record: **`0x00010000020128000001000003aa36a700`**, 17B.

No delimiters/ABI dynamic header. Order ranks chains **for the same asset**, not HBAR over ETH. Parse/validate the entire record before exposing usable preferences; malformed tail invalidates everything. Valid unsupported namespace/version/profile entries are not mapped to guessed assets; report unsupported and do not spend. If unable to validate an unsupported entry, the full record cannot be accepted. Missing/empty preference means no ENS preference, not refusal to accept funds; the proposed paid demo still requires supported validated config. Hedera here is EIP155 **EVM chain296**, not an invented native-Hedera CAIP350 profile.

### Exact consent

Domain `{name:"ENS Name Owned Accounts",version:"1",chainId:11155111}`, **no verifyingContract**. Exact primary type `Consent(bytes32 node,uint256 accountChainId,address account,uint256 expiresAt)`; node is namehash of listing name. Domain remains Sepolia even for accountChainId296 ([ENSIP-28](https://docs.ens.domains/ensip/28)).

Choose a bounded expiry at signing, e.g.30days (project operational choice). Verify `expiresAt !=0`, nonempty signature, `now < expiresAt`, and not more than the standard's two-year verification window ahead. Each account independently: read code on the **account's chain**, EOA recover against exact typed data, or ERC-1271 `isValidSignature(bytes32,bytes)` returning **`0x1626ba7e`** ([ENSIP-28](https://docs.ens.domains/ensip/28), [ERC-1271](https://eips.ethereum.org/EIPS/eip-1271)). Do not assume an unimplemented universal EIP-6492/counterfactual signature path.

Hedera core choice: actual secp256k1 key-controlled EVM account, no Ed25519/long-zero recovery assumption. Query Mirror Node by real account ID and address, confirm alias/key association and no incompatible key rotation; publish/list only consent produced with supported signer and independently verified. A native SDK or `personal_sign` signature is not an EIP-712 consent. Displays retain literal associated addresses; payment recipient resolves multicoin `addr`, not the owned-account list.

## 5. Ordered implementation tasks

Commands in this section are **future instructions**, not tests run during planning. Each shell session sets `ENS=[evm-risk-guard]/sentinel-ens`; npm `--prefix "$ENS"` avoids cwd assumptions. **Shell `BASE_NAME` is the normalized full root including `.eth`**; descriptive `<BASE_NAME>.eth` in architecture/spec denotes a label placeholder, not a suffix to append to the shell variable. `SECOND_MODEL_LABEL` is one approved label only; full children are `risk-bnn.$BASE_NAME` and `$SECOND_MODEL_LABEL.$BASE_NAME`. Registrar APIs receive the extracted root **label**, while CLI receives full name. Script command names below are proposed workspace APIs defined in Task1, not vendor CLI commands.

### Task 1 — Isolated workspace, pinned ABI and reproducible preflight

**Files:** workspace config files, `src/ens/abi.ts`, `infrastructure.ts`, `scripts/preflight.ts`, `test/resolve.test.ts`.

**Produces (proposed):** `createResolutionClient(rpcUrl?:string): PublicClient`; `getUniversalResolver(client:PublicClient): Address` reads chain metadata and fails if missing; `preflight({name,duration,paymentToken,rpcUrl}):Promise<PreflightReport>` includes block/chain/code/hash/availability/price or explicit blocked reason. Use `createPublicClient({chain:sepolia,transport:http(...)})`, CCIP-read enabled; no custom address fallback ([viem public client](https://viem.sh/docs/clients/public), [ENS tutorial](https://docs.ens.domains/ensv2/tutorial-app-developers)).

- [ ] Write tests: missing UR metadata throws, wrong chain rejected, registrar false blocks registration, failed quote never becomes zero price; owner-tool manifest never imported by browser.
- [ ] Run `npm --prefix "$ENS" run test -- test/resolve.test.ts`; confirm failures before minimal implementation.
- [ ] Install exact approved pins; vendor pinned ABIs and source checksum; implement preflight using `getChainId`, `getBlock`, `getBytecode`, `readContract` with registrar ABI. Define scripts `typecheck`=`tsc --noEmit`, `test`=`vitest run`, `build`=`vite build`, `preview`=`vite preview`, `preflight`/`register`/`publish`/`verify`/`delegate`=`tsx scripts/<name>.ts`, `check:no-hardcodes`, `mcp`=`tsx server/index.ts`, `test:e2e`=`playwright test` ([Vite](https://vite.dev/guide/static-deploy), [Playwright CLI](https://playwright.dev/docs/test-cli)).
- [ ] Run `npm --prefix "$ENS" run typecheck` and targeted tests. Run `npm --prefix "$ENS" run preflight -- --name "$BASE_NAME" --duration "$DURATION_SECONDS" --rpc "$SEPOLIA_RPC"`; persist real report, not expected-address test fixtures. Output must say BLOCKED for current `sentinel.eth` unless state/authority resolution changed.
- [ ] Owner/user gate: approve actual available base or verify existing-name authority, registration duration, fee/gas cap and owner signer. No automatic alternative.

**On-chain check:** report chain11155111, registrar `isAvailable(label)` at captured block, price/getters/code. Inspect each infrastructure contract on Sepolia Etherscan. Code presence is not proof of official equivalence: compare expected official artifact/hash where available; don't use arbitrary nonempty code.

### Task 2 — Exact codecs, directory/model schemas and frozen verification

**Files:** `src/records/{payment,accounts,context,model,schemas}.ts`, respective tests.

**Produces (proposed):** retain payment/account encoders/parsers/typed-consent verifier; add `parseDirectoryContext(text,expectedRoot)`, `parseModelContext(text,expectedName,root)`, `loadVerifiedSchemas(inputUri,outputUri,nodeSchemaUri)`, `verifyModelIdentity(snapshot,chainClient)` and strict spec §9.2 types. Allowed codecs are reviewed generic implementations, never fetched scripts; ABI comes from resolved CID, not a per-model bundle lookup.

- [ ] Payment tests retain exact HBAR8B + ETH9B =17B, full-record rejection, unsupported-valid no-spend, round-trip and correct word/proof encodings. Consent tests retain wrong domain/node/account/chain/expiry/signature/1271 magic and single-bad-account isolation ([ENSIP28](https://docs.ens.domains/ensip/28), [31](https://docs.ens.domains/ensip/31)).
- [ ] Directory tests: ≥2 distinct artifacts, descendant names only, duplicate/foreign-root/routes-to-unlisted-name/task mismatch/unsupported route chain rejection; bounded32 names/64 routes/16KiB; stale/wrong v1 root rejected, no default parent-context substitution.
- [ ] Model/schema tests: required exact keys, full lowercase SHA256, frozen SHA≠runtime keccak, exact model name/root/deployedChains; IPFS CID verification and size/injection rejection; JSON Schema2020-12 node records all strings vs separate I/O objects; concrete view/pure ABI and supported codec/argument/output bounds. BNN uint64 lanes and ByteChat uint16LE BOS/SEP/history validation use real reference vectors; missing codec/tokenizer prevents call.
- [ ] Verify frozen descriptors link full artifact SHA to real code/weights/data runtime hashes and canonicalization. BNN getter equality, legacy transformer chunk/header/reconstruction path without pretend modelHash getter; bad chunk/code/CID/artifact mismatch blocks. Only verified retrieval/digest recipe, no bare hash without location or mutable URL.
- [ ] Run targeted tests to observe failures; implement using typed viem encoders/BigInt and bounded CID/schema parser. Exact coinTypes bigint `0x80AA36A7n`, `0x80000128n`; no JS signed32bit OR ([viem pin](https://github.com/wevm/viem/blob/viem%402.58.10/src/actions/ens/getEnsAddress.ts)).
- [ ] Run `npm --prefix "$ENS" run test -- test/payment.test.ts test/accounts.test.ts test/context.test.ts test/model.test.ts test/schemas.test.ts`; `run typecheck`. Independently byte-count `python3 -I -c 'b=bytes.fromhex("00010000020128000001000003aa36a700"); assert len(b)==17; print(len(b))'`.


### Task 3 — Register root + ≥2 model entries; publish exact records

**Files:** `scripts/register.ts`, `publish.ts`, `verify.ts`, `test/publish.test.ts`; generated nonsecret registry/models/records evidence.

**Consumes:** ABI/client/preflight/codecs; owner-approved base/signers/budget; upstream verified deployment/fixtures/model inventory; actual hosted/schema URLs. **Produces:** dry-run-default root/UserRegistry/model registration, frozen schema artifacts/CIDs, exact per-name record writes and receipt/UR readback verification. No model Solidity/deploy in ENS slice.

- [ ] Tests: no supplied verified second artifact/deployment/conformance→blocked; two BNN twins/aliases do not count; bad hash/CID/chain/chunk rejects; dry-run no signs; wrong owner/chain/role/expired root blocks; commit secret not public; pending/replaced/reverted writes not called published; capped requote and Mirror Node current-key association checks.
- [ ] Pin vendor ABIs and inspect **actual CLI command help/source**. CLI may return transaction request/calldata rather than broadcast: treat output as unsigned plan, simulate with approved wallet, explicitly authorize/sign and verify receipt. Never infer execution from CLI exit0/JSON address. Use corrected named `--deployer`/`--admin` flags below, not old positional resolver owner syntax ([pinned resolver command](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/resolver.ts)).
- [ ] Deploy root resolver with verified owner admin/implementation. On available base, registrar makeCommitment→commit→live MIN/MAX timestamp wait→requoted nonpayable register with exact owner/resolver/subregistry/duration/referrer/secret; initial subregistry zero only until dedicated UserRegistry attachment. On authorized existing root skip fresh registrar receipt and verify authority. No fake registration or fixed60s sleep. Preserve secret privately outside repo; price increase above approved cap stops.
- [ ] Preferred topology: deploy/initialize UserRegistry with carefully reviewed root registrar/renew admin roles and approved owner, attach `setSubregistry(rootTokenId,userRegistry)`; retain root owner's registry/resolver control. Pinned `ens subregistry deploy/set` commands below provide plans; confirm role/implementation/salt/init fields and bytecode, successful receipts, actual parent registry entry ([pinned command](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/subregistry.ts), [registry tutorial](https://docs.ens.domains/ensv2/tutorial-contract-developers)). Do not grant model keys ROOT_RESOURCE registrar rights.
- [ ] Deploy one **distinct** PermissionedResolver per model with owner admin and unique explicit salt (not CLI default per-owner deterministic reuse). Record expected salt/factory/implementation/admin and actual receipt/code/roles. Same owner can use distinct salts; default resolver deploy can reuse same instance, so inequality is a mandatory check ([pinned resolver source](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/resolver.ts)).
- [ ] Register `risk-bnn.$BASE_NAME` and `$SECOND_MODEL_LABEL.$BASE_NAME` on parent UserRegistry with owner=directory owner, **explicit respective resolver**, no child subregistry, owner roleBitmap from exact pinned registry source, valid expiry bounded by root. `subname create --resolver` is required: default owner resolver would break isolation. Verify token entry/owner/resolver/expiry and UR full-name resolution, not just CLI output ([pinned subname source](https://github.com/ensdomains/ens-cli/blob/9aa8a8cc3d5804b0c094babce135fed3089646c2/src/commands/subname.ts), [subnames](https://docs.ens.domains/ensv2/subnames)).
- [ ] Generate owner-frozen node/I/O descriptors from model inventory; publish via user-approved IPFS pinning, verify actual CID bytes/retrieval/schema bounds first. Write each child's `class`, `schema`, `task`, `kind`, `version`, `model-hash`, `input-schema`, `output-schema`, `agent-context` and explicit address setters for **every actual deployed chain**. Risk BNN both0x80AA36A7/0x80000128; second≥1. Optional MCP only for supported model after working endpoint check. No empty/default bundle, parent BNN shortcut or sample success bytes.
- [ ] Generate supported wallet consents and independently verify before publishing root association/proofs; root ENSIP19 **payable** accounts/preferences/web/context directory index/task routes/adapters/fixtures. Model addresses never replace root payee. Rediscover resolver before each simulated DNS-byte setter/multicall, await successful receipt then UR readback at captured block.
- [ ] If dedicated-instance/UserRegistry path cannot be verified within budget: explicitly choose `owner_only_wildcard`, write full-name bundles to root resolver, **zero model agent grants**; record no-token/owner-maintained status and E7 incomplete. Still ≥2 actual model hashes/addresses/schema calls required. Never change material topology/security silently; material changes beyond reviewed fallback require Opus/Fable re-gate.
- [ ] Run dry-run `npm --prefix "$ENS" run publish -- --name "$BASE_NAME" --manifest "$MANIFEST" --fixtures "$FIXTURES" --models "$MODELS" --web-url "$LIVE_URL"`; add `--mcp-url "$MCP_URL"` only if actual working endpoint. Separately authorized `--execute`. `npm --prefix "$ENS" run verify -- --name "$BASE_NAME" --directory --require-explicit-record-evidence` confirms raw text/data/addresses, CIDs/model identity/consents, ≥2 unique models and each real call; save chain blocks+UR outputs+resolver+receipt hashes.

**Pinned CLI plans (future commands, no action authorized now):** all variables are verified owner input/generated evidence; salts are distinct32B nonsecret values stored in registration evidence. `ENS_OWNER_ROLE_BITMAP`/`SUBNAME_ROLE_BITMAP` are reviewed actual constants, not invented decimal defaults; verify current spelling with pinned help. These commands may only construct requests; wallet simulation/broadcast/receipt steps above remain mandatory.

```bash
ENS=[evm-risk-guard]/sentinel-ens
"$ENS/node_modules/.bin/ens" resolver deploy --deployer "$ENS_OWNER" --admin "$ENS_OWNER" --salt "$ROOT_RESOLVER_SALT" --chain sepolia --json
"$ENS/node_modules/.bin/ens" subregistry deploy "$BASE_NAME" --deployer "$ENS_OWNER" --root-account "$ENS_OWNER" --role-bitmap "$ENS_OWNER_ROLE_BITMAP" --chain sepolia --json
"$ENS/node_modules/.bin/ens" subregistry set "$BASE_NAME" --registry "$USER_REGISTRY" --chain sepolia
"$ENS/node_modules/.bin/ens" resolver deploy --deployer "$ENS_OWNER" --admin "$ENS_OWNER" --salt "$BNN_RESOLVER_SALT" --chain sepolia --json
"$ENS/node_modules/.bin/ens" resolver deploy --deployer "$ENS_OWNER" --admin "$ENS_OWNER" --salt "$SECOND_RESOLVER_SALT" --chain sepolia --json
"$ENS/node_modules/.bin/ens" subname create "risk-bnn.$BASE_NAME" --owner "$ENS_OWNER" --resolver "$BNN_RESOLVER" --expiry "$SUBNAME_EXPIRY" --roleBitmap "$SUBNAME_ROLE_BITMAP" --chain sepolia
"$ENS/node_modules/.bin/ens" subname create "$SECOND_MODEL_LABEL.$BASE_NAME" --owner "$ENS_OWNER" --resolver "$SECOND_RESOLVER" --expiry "$SUBNAME_EXPIRY" --roleBitmap "$SUBNAME_ROLE_BITMAP" --chain sepolia
```

**On-chain evidence:** registration/attachment/model-token/record receipts status1; root/subname owner/resolver/expiry/roles, distinct proxies and correct implementation. Fallback wildcard has write evidence, **not token-registration evidence**. Verify runtime/code/weight chunks against upstream manifest, actual BNN model/schema getters and second recipe. Root wallet association uses actual Mirror Node current key/alias; no native-account conversion guess. CLI artifact/proxy compatibility/registrar quote remain R-CLI/R-ENS-PAYMENT until verified.


### Task 4 — Universal Resolver discovery + schema-driven model routing

**Files:** `src/ens/resolve.ts`, `src/records/{model,schemas}.ts`, `src/actions/{model,proof}.ts`, `src/app.ts`, `styles.css`, `test/{resolve,model,actions}.test.ts`.

**Produces:** spec §9.5 `resolveDirectory`, `resolveModel`, `routeTask`, `callResolvedModel`; immutable snapshots include directory/child name/record block/resolver/raw text/data/address, verified CIDs/ABI/codec/model hashes, actual execution-chain code and call evidence. `runIdenticalInputProof` uses **one BNN subname**, both explicit coinTypes and the same resolved args.

- [ ] Tests prove viem text/address and manual `resolve(DNS,encode(data(node,key)))` use UR from chain metadata only; outer/inner decoding and CCIP handling; no custom getEnsData or literals. `getEnsAddress({name,coinType:BigInt(chainId)|0x80000000n,blockNumber})` explicitly chooses supported chain. Root multicoin payee is never an inference fallback ([UR](https://docs.ens.domains/resolvers/universal), [viem pinned action](https://github.com/wevm/viem/blob/viem%402.58.10/src/actions/ens/getEnsAddress.ts)).
- [ ] Tests root route list drives dropdown/task selection, no baked-in BNN/transformer map. Resolve exact child independently at captured Sepolia block; reject duplicate/foreign-root/inherited-wrong-name/route task-chain mismatch, empty/malformed address/code/CID/hash/ABI/codec, oversized descriptor, stale name-generation responses and schema-fetch races. Pending HCS identity does not block public inference; bad association only affects association display.
- [ ] Implement bounded integrity-checked schema fetch, ABI view-only encoding and supported generic codecs. The **selected schema plus child ENSIP19 address** drive actual readContract/eth_call. Runtime/weights/BNN getters must match frozen recipe first. BNN uint64x3 and candidate ByteChat uint16LE validation use reference fixtures from records, not constants; returned outputs decoded from matching output schema with units/advisory label. No script/WASM/HTML execution or schema-derived signing.
- [ ] Functional states `idle/resolving/blocked/ready/routing/evaluating/proving/confirming/pending/confirmed/failed`; render with safe text. Show root→task→model name→chain→resolved address→schema CID/hash→actual raw and decoded output. Before frontend build invoke required brainstorming/design skill; no chart/probability meter.
- [ ] Live BNN proof calls same subname's Sepolia/Hedera addresses with exact same resolved3 words; record each chain's own block/hash/raw margin/score and equality. Independently run second **distinct real model**, validated task/args/output/code/weights and advisory role; no fake SAFE/token. Contract/ML conformance evidence upstream, not invented by UI.
- [ ] Run `npm --prefix "$ENS" run test -- test/resolve.test.ts test/model.test.ts test/schemas.test.ts test/actions.test.ts`; `run typecheck`; `run build`. Production has no imports of owner inventory/manifest/results or per-model ABI/address/schema fallback.

**Live verification:** `npm --prefix "$ENS" run verify -- --name "$BASE_NAME" --directory --route-all --proof` retrieves actual UR records, validates schemas/identities, calls both models and BNN twins, persists raw returns/chain blocks/CIDs. Compare BNN to Python upstream corpus and second model to its actual conformance reference. No core gate modification. Root resolved adapters/topic IDs still drive authorized actions/HashScan links.


### Task 5 — Useful ENS-discovered MCP, read-only and independently removable

**Files:** `server/mcp.ts`, `server/index.ts`, `src/actions/mcp.ts`, `test/mcp.test.ts`.

**Produces (proposed):** `createSentinelMcpServer(config:ReadOnlyServerConfig):McpServer`; `callResolvedEvaluation(snapshot,contextId,chainId):Promise<RiskEvidence>`. Server resolves the **root directory**, its risk-classification route and BNN child ENSIP19 address+schemas/hash, and the admitted registry/policy from root context. Reads actual admitted words/local BNN, no signer/arbitrary calldata/custody/trading/LLM. §10.3 MCP remains BNN-specific; second model endpoint omitted unless separately implemented and verified, never blindly attach same BNN tool as a generic model endpoint.

- [ ] Write lifecycle/Origin/schema tests first: initialize→negotiated2025-11-25→initialized→tools/list→tools/call; invalid protocol/Origin rejected, unknown tool/context/chain returns error, malformed args rejected, JSON text and structured evidence match, timeouts fail not invented SAFE. Test server config has no private key and all tools read-only ([lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)).
- [ ] Implement SDK v1 `McpServer`/`StreamableHTTPServerTransport` package subpaths verified against installed pin; stateless transport `sessionIdGenerator:undefined`, optionally JSON response mode verified in pinned types. Use official [stateless example](https://github.com/modelcontextprotocol/typescript-sdk/blob/v1.x/src/examples/server/simpleStatelessStreamableHttp.ts), not v2 alpha imports. POST `/mcp`; Accept JSON+SSE, subsequent MCP-Protocol-Version; GET405 when no server-initiated stream; notifications202. Origin validation403, request/body/rate limits, CORS limited to actual approved live origin; localhost bind for local testing ([transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)).
- [ ] Expose only proposed `sentinel.evaluate`, strict input `{contextId:string32Bhex,chainId:296|11155111}`, no extra props. Response evidence matches spec §10.2: actual chain/bnn/context/model/schema/input/words/margin/score/status/policy/block/rawReturnData and `data_scope:"synthetic_only"`, both serialized text and structuredContent. This is a Sentinel tool schema, not an external standard tool.
- [ ] Run `npm --prefix "$ENS" run test -- test/mcp.test.ts`; start `npm --prefix "$ENS" run mcp`; actual SDK client negotiates/calls. After user-approved host publication, write actual HTTPS `$MCP_URL` only after health/lifecycle/tool success. Resolve the URL from `agent-endpoint[mcp]` in browser/verification client and call it; ensure returned chain/model/bnn matches resolved context.
- [ ] If hosting/SDK/server tests fail, omit MCP record/capability and explicitly mark this enhancement incomplete. Core ENS web/address/data/proof still ships; do not claim full requested MCP enhancement. x402 paid REST remains separate upstream bonus; no invented x402-over-MCP protocol.

**Remote command:** initialize-only check `curl -i --request POST "$MCP_URL" -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' --data-binary '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"protocol-check","version":"1.0.0"}}}'`. Full SDK-client verification additionally sends initialized notification, tools/list and real tools/call with negotiated header. No private/user information in payload.

### Task 6 — Per-model key/coinType EAC, isolated or honestly degraded

**Files:** `scripts/delegate.ts`, `test/delegation.test.ts`; consumes Task3 explicit dedicated model resolver addresses obtained through live name resolution. No custom Solidity resolver/HCA/session wallet.

**External APIs:** `grantSetterRoles(bytes,address)`, `revokeRoles(uint256,uint256,address)`, `hasRoles` ([pinned PermissionedResolver](https://github.com/ensdomains/contracts-v2/blob/5026725d2a927f84de3a3a34b5bfe6cb92ae7cbb/contracts/src/resolver/PermissionedResolver.sol)). Selector+key/coinType matter, **name/value ignored**. All names on instance affected; generic grantRoles disabled.

- [ ] Tests against pinned local/fork contracts with **two model resolvers + root**: deploying keyA edits modelA allowlisted records, keyB modelB; each denied other model/root, unrelated text/data/payment/proofs, frozen model-hash/class/schema/input-schema/output-schema, link/upgrade/admin/root/registry ownership. Also test another name sharing resolverA **is** editable for same granted key, proving no fictional name scope. Directory isolation depends on one model served per instance and exact routing/name validation.
- [ ] Implement `delegateModel({name,agentKey,mode,operation:"grant"|"revoke"})`; verify expected owner/proxy/subname resolver, distinct from root/other models, explicitly registered topology and user-approved signer. Fallback owner_only_wildcard refuses **every** model agent grant.
- [ ] For each model grant exact text keys `task`, `kind`, `version`, `agent-context` plus enabled `agent-endpoint[mcp]`/`[web]`; actual deployment coinTypes only. Use encoded `setText(DNS(name),key,"")`/`setAddress(DNS(name),coinType,"0x")` as grantSetterRoles payload; ignored name is not isolation. Text role1<<4, resource keccak256(bytes(key)); address role1<<0, resource keccak256(abi.encode(uint256(coinType))). Freeze identity/schema keys by withholding agent rights; owner/admin/migration remains trusted, no irreversible immutability claim ([resolver scope/resources](https://docs.ens.domains/ensv2/permissioned-resolver)).
- [ ] Run `npm --prefix "$ENS" run test -- test/delegation.test.ts`; `run typecheck`. Authorized dry-run `npm --prefix "$ENS" run delegate -- --name "$MODEL_NAME" --agent "$MODEL_AGENT" --operation grant`, then separately authorized `--execute`. Each ≥2 model deploying keys receives successful on-chain grant and performs allowed exact-key update with independent UR readback; prove forbidden scopes via fork/simulation, not paid failed tx.
- [ ] Revoke via inherited revokeRoles(resource,bitmap,agent), persist role reads/receipts; same previously permitted update now fails simulation. Regrant only with explicit authorization for actual self-maintaining demo. `model-hash`/schema/other-model/root must remain unchanged throughout. Delegate version changes cannot change frozen artifact release identity unnoticed: output verification still binds hash/descriptors.
- [ ] Preserve deployment-record updates only for already admitted frozen model code/weights; wrong replacement address fails verification/live routing. New weights/schema/chain descriptor require owner-reviewed newly frozen release/subname. Deploying agent maintains its admitted entry, does not permissionlessly create registry names.
- [ ] If pinned instance/roles/signer/grant test unavailable, stop EAC claim and choose reviewed owner-only fallback; two-model directory/live app still mandatory. No shared-resolver grantRootRoles, HCA or broad all-setter shortcut.

**Acceptance:** E7 only passes with ≥2 actual isolated per-model delegates, successful updates/forbidden-scope checks/revocation evidence. Official deployment/code proves primitive deployability, not our fleet's isolation. Degraded mode is visible and E7 incomplete, never called full self-maintenance.


### Task 7 — Hosted action demo, no-hardcode audit and final evidence

**Files:** `src/actions/guarded.ts`, `e2e/{live,failure}.spec.ts`, `scripts/check-no-hardcodes.ts`, `playwright.config.ts`, generated live-demo.json.

**Produces (proposed):** `prepareGuardedAction(snapshot,actor):Promise<ActionPreview>` validates current context actor/params/expiry/consumption/policy; `executeGuardedAction(preview,wallet):Promise<ActionReceipt>` re-resolves/rechecks and simulates before explicit signing; `verifyHostedDemo(url,name):Promise<LiveDemoEvidence>`.

- [ ] Write tests: preview uses resolved adapter+real context, owned-account listing cannot redirect payment/action, connected wrong actor/chain blocked, no wallet still allows live read-only proof; target/record/policy changed after preview invalidates approval; replay/expiry/current consumed context blocks; receipt status required. Rejection is an expected guarded result, not an ENS/RPC failure.
- [ ] Implement Sepolia authorized fixture action via reviewed project `swapExactInput(contextId,sqrtPriceLimitX96)`. Read actor/actual amount/minOut/direction/token/spender from admitted context/upstream reviewed ABI, not browser constants; any required ERC20 allowance is capped, confirmed by actor ([ERC-20](https://eips.ethereum.org/EIPS/eip-20)). Use `createWalletClient({chain:sepolia,transport:custom(provider)})`, `requestAddresses`, simulation→write→successful receipt ([wallet client](https://viem.sh/docs/clients/wallet), [write flow](https://viem.sh/docs/contract/writeContract)). Do not include an unrestricted trading service. For Hedera, preview resolved executor/observation/trade; broadcast only from an actually authorized connected agent signer. Otherwise display custody restriction; the upstream worker's real Hedera action is independently evidenced, not pretended browser signing.
- [ ] Add source/production dependency graph/bundle audit: no literal Registry/UR/model/adapter/wallet/topic/endpoint/schema URI/artifact hash/task→model map/price; no owner models/manifest/results/fixtures imports and no failed-resolution fallback. Protocol keys/ABIs, shared compiled action interfaces, generic bounded codecs, viem chain metadata, approved bootstrap/input name, test-only fixtures and RPC transport are allowed. Model ABI must come from integrity-checked resolved schema; never name/kind→hardcoded ABI/address routing.
- [ ] Run `npm --prefix "$ENS" run test`, `run typecheck`, `run check:no-hardcodes`, `run build`. Use `npm --prefix "$ENS" run preview -- --host 127.0.0.1 --port 4173` locally; preview is not production hosting ([Vite static deploy](https://vite.dev/guide/static-deploy)). Run fresh headless browser locally, then publish only through user-approved hosting account/project, output `sentinel-ens/dist` with HTTPS/static client/CORS-compatible RPC. No guessed domain, account project or live link.
- [ ] Hosting config reads only public RPC bootstrap/name, not secrets/manifest. MCP deploy is a separate service, not incorrectly embedded into static Vite hosting. Set actual web/MCP records with Task3 after URL checks.
- [ ] `npm --prefix "$ENS" exec -- playwright install chromium`; configure Playwright `use.baseURL` from `LIVE_DEMO_URL`, default headless. Run `LIVE_DEMO_URL="$LIVE_URL" ENS_DEMO_NAME="$BASE_NAME" npm --prefix "$ENS" run test:e2e -- --project=chromium --workers=1` ([Playwright CLI](https://playwright.dev/docs/test-cli)). Local mocked/fork failure tests are labeled; the **hosted live test must use real RPC/ENS**, no route mocks substituting records/proof. Read-only hosted CI never uses private keys; authorized interactive small action has actual receipt and is separately included.
- [ ] Live update challenge: authorized owner changes a route using already verified compatible task/model entries, or model agent changes a permitted `agent-context.demo.args`/actual endpoint. Refresh **re-resolves**, produces changed actual model target or raw inference result/parameters, no rebuild. With only two different tasks, do not force one task into incompatible model: demonstrate allowed fixture update with actual changed model output, or admit another compatible verified target first. Retain directory/UR/schema/function/args/return blocks+update receipt before/after. Restore authorized records; negative missing/corrupt-schema/chain/identity tests isolated and labeled.
- [ ] Hosted headless success test MUST derive task/model choices from root records, call **both distinct models live** with resolved schemas/addresses, run BNN twins and action preview. No real-RPC UR/model stubs. Own-account association redirection test proves it cannot target payment/swap/inference. E7 live grants/revoke documented separately; no headless signing or keys.
- [ ] Persist actual URL, base/fleet names, source/lockfile revision, blocks, raw record values, code/model equality, registration/write/delegation receipts, proof outputs, authorized swap receipt, live browser result and unresolved enhancement flags. Independent Sonnet review PASS + local verification PASS + hosted headless PASS required before marking implementation ticket done. Do not claim spec/plan review as live PASS.

## 6. Exactly what the live demonstration must DO

1. Open actual hosted HTTPS link in **fresh browser**, enter user-approved available root; real Sepolia UR/block/provenance. Display root identity status, exact directory names/task routes, root payable/preferences and literal verified associated accounts. No wallet needed for inference.
2. Choose BNN's task and a second task **from resolved routes**, not hardcoded guard/hedera names. Each selected full model subname resolves exact context/task/kind/version/frozen SHA256/I/O schema CIDs and actual execution-chain ENSIP19 address. Show routing decision and verification provenance, not a cosmetic badge.
3. Call both **different real models** with resolved valid args/ABI/codecs; show actual chain/block/function/address/raw return/decoded output/units. Second transformer/ML is advisory context, never a risk-allow override. BNN twins on Sepolia+Hedera additionally show same3 words and exactly equal signed margin/score with separate block identities; synthetic_only prominent.
4. Evaluate via ENS-discovered BNN MCP if enabled: real initialize→tools/list→sentinel.evaluate on admitted context, actual chain/BNN evidence matches selected BNN child. No mocked SAFE/second-model endpoint claim.
5. Prepare existing guarded Sepolia swap with **root resolved** adapter/admitted actor/input/minOut/context/policy; authorized signer confirms capped allowance and signs. Real safe receipt/risk-defer revert evidence from upstream; without correct signer/context display auth-required, not simulated success.
6. Hedera protective preview uses root resolved executor/admitted IDs and actual upstream action/HCS HashScan receipt; only authorized agent may execute. ENS discovery grants no custody and additional-model advice does not change immutable gate.
7. Model deploying agent edits permitted record on **its isolated resolver**; real update/readback changes actual inference args/result or verified endpoint behavior on refresh **without rebuild**. Show forbidden frozen/root/other-model writes and revocation evidence. Owner directory-route update can switch compatible actual targets; never redirect incompatible task to fake call. If EAC fallback, disclose owner-only update and E7 incomplete.
8. Payments if enabled: supported asset/chain from root ENSIP31, payee from root ENSIP19 with verified alias/native mapping and x402 payTo match. **No accounts-derived payee, adapter, BNN or any call target**; model subname contract not payee. Payment/revenue not required for ENS core.

## 7. Checkable acceptance criteria and stopping conditions

| Criterion | Passing evidence | Block/cut rule |
|---|---|---|
| E1 root/name/subtree | User-approved availability/authority closed; actual root registration/authority/resolver; ≥2 explicit model entries with dedicated resolvers/expiry/owner evidence or honest wildcard mode | Known sentinel.eth unavailable, no automatic alternate/name ownership claim |
| E2 no hardcodes | UR-only root/child text/data/address; integrity-checked schema/ABI; live task map, production graph audit | Missing UR/RPC/schema/record blocks, no inventory/constants fallback |
| E3 exact record schemas | Root v2, models v1, exact custom keys+ENSIP27 node schema, actual web; consent and endpoint protocol | Wrong schema/inherited context/hash/unsupported codec blocks inference; pending identity only association claim |
| E4 binary/target semantics | 8+9=17 bytes and full-record validation; address/chain word/proof tests; root payee vs child contract | ENSIP28 never payment/swap/inference/call target, model not payee |
| E5 directory/update | ≥2 unique real models from root index; exact child task/chain/name; update changes actual inference after refresh | BNN twins/aliases not two models; foreign root/default substitution rejected |
| E6 working live link | Fresh hosted real-RPC/headless two-model routing+BNN twin proof+resolved action preview and authorized upstream real receipt | Video/local/mocks alone do not qualify, real link absent until hosting |
| E7 isolated EAC | ≥2 dedicated resolvers, deploying-key exact key/coinType grants, live updates/forbidden-scope/revoke evidence | If unverified owner_only_wildcard with no agent grants, E7 incomplete; no shared-resolver name scope |
| E8 real schema-driven calls | Live task→child→ENSIP19 address+I/O descriptors→actual BNN and distinct second model inference/raw returns | Additional model missing/incorrect artifact/deployment/conformance blocks, never mock |
| E9 multichain frozen identity | BNN both explicit coinTypes, descriptor/artifact SHA and code/weights/getters; second every declared chain; no agent hash/schema rewrite | Explicit receipts required to distinguish ENSIP19 fallback; mismatched/missing record cannot call |
| E10 optional mainnet | Actual mainnet authority/registration/resolution receipts | No mainnet claim from testnet |

Prize rules are sourced from the brief's pasted requirements; confirm live sponsor page/Discord before submission. A testnet registration is not mainnet ownership; no mainnet bonus claim. No chart/designed dashboard required for the functional acceptance above.

### Build risks and open decisions

- **R-ENS-NAME (hard):** `sentinel.eth` false availability at block12276699. Need user-approved available base or verified authority; unknown whether current state is reserved/active/grace. No price or registration success established.
- **R-ENS-PAYMENT:** actual accepted token/price/allowance/min duration and available name must be re-read; open mint documented/ABI-confirmed but no mint/approve performed. Registrar payment changes require bounded re-quote, not copied mainnet token.
- **R-CLI:** pinned pkg.pr.new artifact, CLI signer configuration/factory/OwnedResolver compatibility and ABI pins must install/typecheck/simulate. No broad global package changes or guessed key flags.
- **R-CONFIG:** BNN/adapter manifests, generated ABIs, admitted fixture IDs/amounts/policy, real account/topic and service URLs not produced by ENS author. Coordinate precise input fields with siblings; incomplete manifest blocks publishing. Same fixture consumed twice needs fresh admission, not replay.
- **R-IDENTITY:** R-ID1/R-ID2 unresolved upstream; no HCS14 authenticity claim or invented UAID. EVM alias/current Hedera key/typed consent support need real signer preflight.
- **R-RESOLUTION:** pin UR metadata/data CCIP behavior; consistent record block reads, oversized context, resolver migration and browser RPC CORS/rate limits need tests. ENS record owner/RPC compromise can redirect values; model getter/code consistency is not independent owner trust proof.
- **R-EAC:** official Sepolia key/coinType primitive confirmed, **no per-name scope**. Actual unique-salt resolver deployments/UserRegistry explicit routing/role grants/supported agent signers unverified; test two model instances/root/frozen key negatives and revocation. Failure→owner_only_wildcard, zero agent grants, E7 incomplete; never upgrade/admin/session delegation.
- **R-MODEL2/SCHEMA:** second distinct model's actual artifact SHA canonicalization, tokenizer/valid input/output schema, concrete ABI/immutable chunk/code proof and deployment/conformance must arrive from model owner. Candidate ByteChat API exists in repo, not verified deployment for this directory. IPFS pinning/CID retrieval/16KiB ABI descriptor bounds need tests; absent second model or retrieval recipe blocks E5/E6/E8, never mock/BNN twin counted twice.
- **R-REVIEW (build hard gate):** this material directory/schema/EAC/routing revision supersedes prior Fable PASS; parent must obtain fresh independent Fable PASS before ENS implementation.
- **R-MCP/HOST:** real HTTP MCP and static hosting approval/CORS required; no actual working URL exists yet. MCP v1 pin supports2025-11-25; avoid v2 alpha API drift. Omit broken enhancement; core link still mandatory.
- **R-AUTH/BUDGET:** actual owner/delegate/agent signer, fee/cap budgets, registration duration and host project require user approval. Workflow/agent statements are not transaction or publication consent.
- **R-PRIZE:** live ENS prize wording and ENSv2 deployment updates mutable; recheck before entry. Official sources cited here establish interfaces, not prize eligibility/award guarantee.

## 8. Verification status of this plan

**Prior-plan historical evidence (not rerun by this revision):** read-only Sepolia preflight at block12276699/code/availability/commit ages and dependency inspections are preserved in §§1–2. **This revision:** read all six named inputs; rechecked official PermissionedResolver/subnames/ENSIP27/contract tutorial and pinned resolver/subregistry/subname CLI source; revised only architecture, spec and ENS plan. Documentation content/diff assertions and payment byte-count are the applicable verification; product/runtime/deployment/payment/hosting tests **N/A — docs only**. No model/registry/resolver deployment, grants, registration, record writes or live URL success is claimed. Revised E1–E10 map to tasks; fresh independent Fable gate remains required and ticket stays in review, not done.
