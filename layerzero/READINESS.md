# LayerZero Cross-Chain Readiness Assessment

**Date:** 2026-12-06 (originally read-only assessment; updated with confirmed delivery evidence)
**Scope:** Bidirectional Hedera testnet <-> Sepolia policy/evidence relay via LayerZero V2
**Status:** FORWARD DELIVERY CONFIRMED (Hedera -> Sepolia). Reverse path wired, not yet exercised.

---

## 1. Endpoint Verification (Live RPC Queries)

Both EndpointV2 contracts are deployed, have code, and report correct EIDs.

| Property | Hedera Testnet | Sepolia |
|---|---|---|
| EndpointV2 | `0xbD672D1562Dd32C23B563C989d8140122483631d` | `0x6EDCE65403992e310A62460808c4b910D972f10f` |
| Native contract ID | `0.0.4339808` | N/A |
| `eid()` return | **40285** (0x9D5D) | **40161** (0x9CE1) |
| Code size | 24,005 bytes | 24,005 bytes |
| `isSupportedEid(remote)` | **true** (40161) | **true** (40285) |

**Source:** `eth_call` via `https://testnet.hashio.io/api` and `https://ethereum-sepolia-rpc.publicnode.com`, 2026-12-06. Selectors computed via pycryptodome keccak256.

---

## 2. Default Messaging Libraries (Live Observations)

Queried `defaultSendLibrary(remoteEid)` and `defaultReceiveLibrary(remoteEid)` on each endpoint.

| Side | Default Send Library | Default Receive Library | Code present |
|---|---|---|---|
| Hedera (for EID 40161) | `0x1707575F7cEcdC0Ad53fde9ba9bda3Ed5d4440f4` (22,995 B) | `0xc0c34919A04d69415EF2637A3Db5D637a7126cd0` (11,010 B) | Yes / Yes |
| Sepolia (for EID 40285) | `0xcc1ae8Cf5D3904Cef3360A9532B477529b177cCE` (22,995 B) | `0xdAf00F5eE2158dD58E0d3857851c432E34A3A851` (11,010 B) | Yes / Yes |

DVN and Executor addresses from the core-bnn-crosschain.md plan (observed via `getConfig` prior to this assessment):

| Side | Required DVN | Send Executor |
|---|---|---|
| Hedera | `0xEc7Ee1f9e9060e08dF969Dc08EE72674AfD5E14D` | `0xe514D331c54d7339108045bF4794F8d71cad110e` |
| Sepolia | `0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193` | `0x718B92b5CB0a5552039B593faF724D182A881eDA` |

**Observed config:** H->S confirmations=1; S->H confirmations=2; requiredDVNCount=1; optionalDVNs=0; ExecutorConfig maxMessageSize=10,000 bytes.

**UPDATE:** DVN service health and end-to-end packet delivery have since been confirmed by the actual forward policy send (see delivery evidence below in section 10a).

---

## 3. Existing Deployed Contracts

### Hedera Testnet (chain 296)
| Contract | Address | Status |
|---|---|---|
| ModelStore | `0x49FE68f54FDcdB4E55f982a85d069CdC4fb881ae` | Deployed, verified |
| SentinelBNN | `0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5` | Deployed, verified |
| **LocalDemoPolicy** | `0xa922e203db7174dd00DD574946BAc56913f3ccA9` | Deployed, publisher=`0xe09f...3448` (agent EOA) |
| ContextRegistry | `0xA69A6a6800850B6Ee84115cEA5E023b80E64E99a` | Deployed |
| HederaRiskExecutor | `0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd` | Deployed, paused |

### Sepolia (chain 11155111)
| Contract | Address | Status |
|---|---|---|
| ModelStore | `0xc3A6D81bC314b23687B3AF05a59CEB96761383fF` | Deployed, verified |
| SentinelBNN | `0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67` | Deployed, verified |
| **RiskGuardHook** | `0xe9476a04C88bfEc1c14bf1d17d7Cbe858DC0c080` | **Immutable policy binding** (see below) |
| **LocalDemoPolicy** | `0x925601417709546c1DDA853da9cea5f20a4f0cc2` | publisher=`0x9236...f305` (Sepolia deployer) |
| ContextRegistry | `0x51DbdD52d336Ef6E83A43Cf9a047b885923868a5` | Deployed |
| GuardedSwapRouter | `0x81bE1368F3140Edfe87d3be1a735b84d6F8Db9AE` | Deployed |
| PoolManager | `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543` | Uniswap v4 infra |

---

## 4. ROOT BLOCKER: Immutable Policy Binding

**This is the critical architectural constraint.**

### How the existing hook works

`RiskGuardHook.sol` line 29:
```solidity
ISentinelPolicy public immutable policy;
```

The hook's constructor permanently binds a single `ISentinelPolicy` address. The deployed Sepolia hook at `0xe9476a...0c080` is bound to `LocalDemoPolicy` at `0x925601...0cc2`. There is **no setter**, no proxy, no delegate pattern. This is by design per the spec.

### What this means for LayerZero integration

A LayerZero-delivered policy (a `SepoliaPolicyOApp` that receives cross-chain snapshots and implements `ISentinelPolicy`) would live at a **different address** than the currently bound `LocalDemoPolicy`. The existing hook **cannot be redirected** to read from it.

### Options (explicitly assessed, not invented)

1. **New hook deployment required.** Deploy a new `RiskGuardHook` with its `policy` immutable pointing to the new `SepoliaPolicyOApp`. This requires:
   - New CREATE2 salt mining (hook address must have correct flag bits for `beforeSwap`)
   - New pool initialization with the new hook
   - New liquidity provision
   - New router binding
   - Full re-verification of the entire Sepolia Uniswap stack
   - **This is a material architecture change requiring spec revision and Fable re-PASS**

2. **LocalDemoPolicy as LZ-compatible shim.** The existing `LocalDemoPolicy` has an `installLocalPolicy(...)` function callable only by its `publisher` (an EOA). An LZ OApp could call this function **only if** the publisher were the OApp contract instead of an EOA. The Hedera publisher is `0xe09f...3448` (agent EOA); the Sepolia publisher is `0x9236...f305` (deployer EOA). Both are immutable. **An LZ OApp cannot call `installLocalPolicy` on either existing policy.**

3. **Separate demo without existing hook.** Deploy standalone OApp pair that proves bidirectional LZ packet delivery (policy snapshot H->S, evidence S->H) without integrating into the existing hook/pool. This is the **shortest bounded path** that demonstrates real LZ delivery without modifying existing contracts.

### Verdict

**Option 3 is the only path that avoids modifying existing contracts and does not require a spec change.** It proves LZ packet delivery and policy state synchronization independently. Connecting it to actual hook enforcement requires Option 1 (new hook deployment), which is a separate task requiring design approval.

The existing `LocalDemoPolicy.installLocalPolicy` is owner-only to an immutable EOA publisher. No OApp can call it without deploying a new policy contract with the OApp as publisher. This is not a bug -- it is the intended trust model for the local demo.

---

## 5. Policy Snapshot Envelope Sizing

Per `SentinelTypes.PolicySnapshot` and the core-bnn-crosschain.md plan:

- Max 64 `BlockedSubject` entries (3 words each = 192 bytes of struct data)
- Full ABI-encoded snapshot with 64 entries: approximately 6,528 bytes
- Outer LZ envelope `abi.encode(uint16(1),uint16(1),abi.encode(snapshot))`: approximately 6,600 bytes
- **Within observed 10,000 byte Executor maxMessageSize limit: YES**
- Within 16,384 byte defensive receive cap: YES

Evidence tuple `EvaluationEvidence` is 12 fields, single struct: approximately 500 bytes encoded. Well within limits.

---

## 6. HBAR Fee Handling

Per Hedera's decimal architecture ([HBAR decimals](https://docs.hedera.com/evm/differences/hbar-decimals)):

- Native HBAR: 8 decimal places (tinybars)
- Hedera JSON-RPC relay: 18 decimal places (weibars), where 1 tinybar = 10^10 weibars
- LZ `_quote()` returns `nativeFee` in the chain's native msg.value denomination
- On Hedera RPC: nativeFee is in **weibars** (18 decimals)
- In Solidity `msg.value`: also **weibars** on Hedera
- **Do NOT multiply/divide the ABI-returned fee; pass it directly as msg.value**
- On Sepolia: nativeFee is in wei as usual

Budget: 60 HBAR shared cap. Hedera deployment already spent ~20.4 HBAR (committed). Remaining ~39.6 HBAR available for LZ OApp deployments + wiring + message fees. Sepolia budget: 0.04 ETH.

---

## 7. Required New Deployments (Separate OApps)

These are **new contracts**, not modifications to existing ones.

### Hedera Side
| Contract | Purpose |
|---|---|
| `HederaPolicySourceOApp` | Commits policy snapshot, sends to Sepolia via LZ; receives evidence from Sepolia |
| Inherits: `OApp(endpoint, owner)`, `Ownable(owner)` | OZ5 + LZ V2 OApp |

### Sepolia Side
| Contract | Purpose |
|---|---|
| `SepoliaPolicyMirrorOApp` | Receives policy from Hedera via LZ; sends evidence to Hedera |
| Implements: `ISentinelPolicy` | So a future new hook could bind to it |
| Inherits: `OApp(endpoint, owner)`, `Ownable(owner)` | OZ5 + LZ V2 OApp |

### Constructor Parameters
- **Hedera OApp:** `(endpoint=0xbD672D1562Dd32C23B563C989d8140122483631d, owner=agentEOA, bnn=0x7BA5..., schemaHash=0xe87e...)`
- **Sepolia OApp:** `(endpoint=0x6EDCE65403992e310A62460808c4b910D972f10f, owner=deployerEOA, bnn=0xb4f7..., schemaHash=0xe87e...)`

### Wiring Sequence
1. Deploy both OApps
2. `H.setPeer(40161, bytes32(uint256(uint160(sepoliaOApp))))` on Hedera
3. `S.setPeer(40285, bytes32(uint256(uint160(hederaOApp))))` on Sepolia
4. Optionally pin send/receive libraries and DVN/Executor config (defaults may suffice for testnet)
5. `H.commitPolicy(snapshot)` -> `H.sendPolicy(version, options)` -> LZ delivery -> `S._lzReceive(...)` applies policy
6. Evidence: `S.sendEvidence(evidenceId, options)` -> LZ delivery -> `H._lzReceive(...)` stores evidence

---

## 8. Dependency Pins (From core-bnn-crosschain.md, Not Installed)

| Package | Version | Status |
|---|---|---|
| `@layerzerolabs/oapp-evm` | 0.4.1 | Candidate pin, not installed |
| `@layerzerolabs/lz-evm-protocol-v2` | 3.0.168 | Candidate pin, not installed |
| `@openzeppelin/contracts` | 5.0.2 | Candidate pin |
| `@hiero-ledger/sdk` | 2.90.1 | Candidate pin (HCS relay) |
| solc | 0.8.30 | Matches existing |
| ethers | 6.13.5 | Matches existing |

**NOT verified:** successful `npm ci` / compile of OApp workspace with these pins.

---

## 9. Implementation Tasks (For Opus Spec + Fable Gate)

Ordered by dependency. Each requires separate review.

| # | Task | Blocked By | Estimated Gas Budget |
|---|---|---|---|
| T1 | Create `sentinel-crosschain/` workspace, install+compile OApp deps | Nothing | 0 (local) |
| T2 | Implement `PolicyState.sol` (shared snapshot state, tested locally with Ganache stubs) | T1 | 0 (local) |
| T3 | Implement `HederaPolicySourceOApp.sol` + `SepoliaPolicyMirrorOApp.sol` with `EndpointStub` tests | T1, T2 | 0 (local) |
| T4 | Deploy both OApps to testnet (dry-run first) | T3, budget approval | ~5 HBAR + ~0.005 ETH |
| T5 | Wire peers + optional config pinning | T4 | ~1 HBAR + ~0.002 ETH |
| T6 | Live policy send H->S, verify delivery receipt + LZ Scan GUID | T5 | ~2 HBAR + ~0.001 ETH |
| T7 | Live evidence send S->H (requires evidence source or mock) | T5, T6 | ~0.002 ETH + ~1 HBAR recv |
| T8 | HCS relay of received evidence | T7, HCS topic | ~0.5 HBAR |

**Total estimated LZ-specific budget:** ~9.5 HBAR + ~0.01 ETH (well within remaining caps)

---

## 10. Blockers Summary (Updated)

### Hard Blockers -- Original Assessment

The following blockers were identified before OApp deployment and delivery. Their current resolution status is noted.

| ID | Blocker | Original Resolution Path | Current Status |
|---|---|---|---|
| **B1** | Existing hook immutably bound to LocalDemoPolicy; cannot point to LZ OApp | Deploy standalone OApp pair for LZ demo (Option 3) | **RESOLVED** -- standalone OApp pair deployed and operational |
| **B2** | LocalDemoPolicy publisher is immutable EOA; LZ OApp cannot call `installLocalPolicy` | Same as B1 | **RESOLVED** -- standalone approach bypasses this constraint |
| **B3** | OApp workspace not created; candidate deps not installed/compiled | T1 | **RESOLVED** -- both OApps compiled, deployed, and finalized |
| **B4** | DVN operator liveness not confirmed | Only verifiable by sending actual packet | **RESOLVED** -- DVN delivered policy v1 successfully |
| **B5** | No successful LZ packet ever sent on this pathway | T6 is the first real test | **RESOLVED** -- policy v1 sent and received (see 10a) |

### Soft Blockers

| ID | Item | Note | Current Status |
|---|---|---|---|
| S1 | HCS topic not yet created (dry-run only) | Independent of LZ; can create separately | **RESOLVED** -- HCS topic 0.0.11760170 live |
| S2 | Hedera executor paused, HTS associations incomplete | Hedera DeFi lane separate from LZ | **RESOLVED** -- protective trade executed |
| S3 | Constructor-cycle choreography for new hook+OApp | Only needed for Option 1 (full integration), not Option 3 (standalone demo) | Deferred (Option 3 path taken) |

---

## 10a. Confirmed Forward Delivery Evidence

Policy v1 was committed on Hedera and delivered to Sepolia over LayerZero V2.

| Item | Value |
|---|---|
| **Source OApp** | `0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0` (Hedera EID 40285) |
| **Mirror OApp** | `0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA` (Sepolia EID 40161) |
| **setupReady** | `true` on both OApps |
| **Peers wired** | Yes (bidirectional) |
| **Policy send tx** | `0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b` |
| **GUID** | `0x9321cb0a059a18ff2496091258716de2645df0c5c11444d86daa8c30b4543d3d` |
| **Mirror receive tx** | `0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4` |
| **Mirror policyState()** | version=1, matching modelHash and schemaHash |

**Honest scope:** Forward delivery (Hedera -> Sepolia) is confirmed. Reverse delivery (Sepolia -> Hedera evidence return) is wired but not yet exercised.

---

## 11. What This Assessment Does NOT Claim

*Updated to reflect confirmed delivery:*

- ~~No LZ packet has been sent or received~~ **RESOLVED: forward policy delivery confirmed**
- ~~No OApp contracts have been deployed~~ **RESOLVED: both deployed, setupReady=true**
- ~~DVN/Executor service health is unverified~~ **RESOLVED: DVN delivered policy v1**
- ~~No actual quote/fee has been obtained~~ **RESOLVED: actual send executed**
- No spec review gate has been passed (for the remaining optional-gate integration plan)
- The existing hook/pool/swap pipeline is NOT affected by this assessment
- Budget estimates are approximations, not approved spending
- Reverse delivery (Sepolia -> Hedera) has not been exercised
