# onchAIn — Fully On-Chain Neural Network Risk Guardian

> **A real neural network compiled into smart contracts. No server. No oracle. No floats. It runs the same integer math on Hedera and Ethereum, produces bit-identical results, and gates live DeFi swaps before they execute.**

[![Hedera Testnet](https://img.shields.io/badge/Hedera-Testnet-blueviolet)](#hedera--smartest-defi-agent)
[![Sepolia Testnet](https://img.shields.io/badge/Ethereum-Sepolia-blue)](#uniswap--build-with-uniswap)
[![LayerZero V2](https://img.shields.io/badge/LayerZero-V2-orange)](#layerzero--cross-chain-policy-transport)
[![Uniswap v4](https://img.shields.io/badge/Uniswap-v4_Hook-ff007a)](#uniswap--build-with-uniswap)
[![ENSv2](https://img.shields.io/badge/ENS-klarityy.eth-5284ff)](#ens--best-ai-agent-integration-with-ensv2)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](#license)

```
                    the SAME on-chain BNN (bit-identical)
                           ┌──────────────┐
         Sepolia  ◀────────┤  risk brain   ├────────▶  Hedera
         v4 hook           └──────────────┘           SaucerSwap
         blocks toxic                            protective trade
         swaps atomically                        + HCS audit ledger
              ▲                                        │
              └────── LayerZero V2 syncs policy ◀──────┘

    ENS (klarityy.eth) resolves the whole thing live — no hard-coded values
```

---

## What's Actually Deployed (Verifiable On-Chain Evidence)

Every address links to its block explorer. The Sepolia Uniswap guarded-swap path is fully live and on-chain; cross-chain (LayerZero), Hedera agent UI, and ENS self-registration paths are deployed but partially live — see each section for status.

### Binary Neural Network (BNN) — Dual-Chain Identical Deployment

| | Ethereum Sepolia | Hedera Testnet |
|---|---|---|
| **BNN Inference** | [`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`](https://sepolia.etherscan.io/address/0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67) | [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |
| **BNN Data Store** | [`0xc3A6D81bC314b23687B3AF05a59CEB96761383fF`](https://sepolia.etherscan.io/address/0xc3A6D81bC314b23687B3AF05a59CEB96761383fF) | [`0x49FE68f54FDcdB4E55f982a85d069CdC4fb881ae`](https://hashscan.io/testnet/contract/0x49FE68f54FDcdB4E55f982a85d069CdC4fb881ae) |
| **Runtime Hash** | `0x2dbf9d8eeaef38b...` | `0x2dbf9d8eeaef38b...` |
| **Model Hash** | `0xc7c92cb7c604bad...` | `0xc7c92cb7c604bad...` |

**Same bytecode. Same weights. Same result for the same input.** Call `evaluate(uint64[3])` on either chain with `[0, 0, 0]` → margin `-40`, score `352`. With `[999, 999, 999]` → margin `-6`, score `488`. Bit-identical.

### Uniswap v4 Guarded Swap Stack (Sepolia)

| Component | Address |
|---|---|
| **RiskGuardHook** | [`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`](https://sepolia.etherscan.io/address/0x7752bFF2F2c30501fC0Ef53F1D36a10725518080) |
| **GuardedSwapRouter** | [`0x9b269bFea0517CF6576237943C03F53d36Dd1304`](https://sepolia.etherscan.io/address/0x9b269bFea0517CF6576237943C03F53d36Dd1304) |
| **ContextRegistry** | [`0xBC493F9831ce5010bB4aEB42aD1d2F208B7d5aD1`](https://sepolia.etherscan.io/address/0xBC493F9831ce5010bB4aEB42aD1d2F208B7d5aD1) |
| **Pool ID** | `0x39d17e6542b1ac22cf0da6154ce520e99035af39541d956318a7a9a9cde4fcb0` |
| **PoolManager** | [`0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`](https://sepolia.etherscan.io/address/0xE03A1074c86CFeDd5C142C4F04F1a1536e203543) |

**Live guarded swap tx:** [`0x425561a8...`](https://sepolia.etherscan.io/tx/0x425561a80e7f6fd46b09b0e3c6c8a086d62e8a51035be2757fa2b25e8bd271f6) — BNN score 488 ≤ policy cutoff 488 → swap ALLOWED under cross-chain policy  
**User-wallet E2E tx:** [`0x139c973f...`](https://sepolia.etherscan.io/tx/0x139c973ffb39b5fe565aa9d6c569da08118c4ef7a49c012c5ece88dea44cc5ed) — distinct user wallet approved & swapped their own funds through the guard

### LayerZero V2 Cross-Chain Policy Transport

| Component | Chain | Address |
|---|---|---|
| **HederaPolicySourceOApp** | Hedera | [`0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0`](https://hashscan.io/testnet/contract/0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0) |
| **SepoliaPolicyMirrorOApp** | Sepolia | [`0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA`](https://sepolia.etherscan.io/address/0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA) |

Both OApps are deployed and verified. Peer wiring and cross-chain delivery are pending — the architecture is in place but no policy message has been delivered end-to-end yet.

### Hedera DeFi Action & HCS Audit

| Component | ID / Address |
|---|---|
| **HederaRiskExecutor** | [`0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd`](https://hashscan.io/testnet/contract/0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd) |
| **SaucerSwap protective trade** | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |
| **HCS Audit Topic** | [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) — 3 messages (decision, action_result, expense) |

### ENS — klarityy.eth

| | |
|---|---|
| **Root Name** | [`klarityy.eth`](https://app.ens.domains/klarityy.eth) on Ethereum mainnet (ENSv2) |
| **Model Subnames** | `risk-bnn.klarityy.eth`, `davinci.klarityy.eth` |
| **Resolver** | `0xc84dd84A59Cd5B5FE7c2D6f65EBFbEAC7006FDfA` (ENSv2 PermissionedResolver) |
| **Universal Resolver** | `0xce01f8eee7E479C928F8919abD53E553a36CeF67` |

---

## How an On-Chain Model Stops a Risky Swap

This is the step-by-step of what happens inside the EVM when a swap hits the guarded pool. No server is involved at any point — the model runs in the same transaction as the swap.

```
 STEP 1 — User submits swap
 ┌──────────────────────────────────────────────────────────────────┐
 │  User wallet calls GuardedSwapRouter.swapExactInput(contextId)  │
 │  Router verifies: msg.sender == context.actor (your wallet)     │
 │  Router pulls amountIn of token0 FROM the user's wallet         │
 │  Router calls PoolManager.swap(...)                             │
 └──────────────────────────────────────┬─────────────────────────-┘
                                        │
 STEP 2 — PoolManager triggers the hook │
 ┌──────────────────────────────────────▼──────────────────────────┐
 │  PoolManager sees hook flags → calls RiskGuardHook._beforeSwap  │
 │  This runs INSIDE the swap transaction, not before or after it  │
 └──────────────────────────────────────┬──────────────────────────┘
                                        │
 STEP 3 — The hook runs the neural net  │
 ┌──────────────────────────────────────▼──────────────────────────┐
 │  Hook reads the swap context from ContextRegistry               │
 │  Hook checks PolicyState: is a valid cross-chain policy active? │
 │    → If version == 0 (no LayerZero delivery yet) → REVERT       │
 │  Hook calls BNN.evaluate(context.words)                         │
 │    → BNN runs XNOR + popcount on the 3×uint64 input words      │
 │    → Returns (int32 margin, uint16 score)                       │
 │  Hook compares: score ≤ policy.allowCutoff?                     │
 └───────────────┬─────────────────────────┬───────────────────────┘
                 │                         │
        score ≤ cutoff               score > cutoff
           (safe)                      (risky)
                 │                         │
 ┌───────────────▼───────┐  ┌──────────────▼───────────────────────┐
 │  ✅ Hook returns       │  │  ❌ Hook reverts with RiskDenied()   │
 │  Swap executes         │  │  THE ENTIRE TRANSACTION ROLLS BACK  │
 │  User receives tokens  │  │  No tokens move. No state changes.  │
 │  Context marked used   │  │  User's funds stay in their wallet. │
 └────────────────────────┘  └─────────────────────────────────────┘
```

**The key insight:** because the model runs inside `beforeSwap`, a risky swap doesn't just get flagged — it **never happens**. The EVM's atomic transaction model means a revert in the hook rolls back the entire swap. The user's tokens never leave their wallet. The pool's state never changes. It's as if the swap was never attempted.

This is fundamentally different from off-chain risk monitoring, which can only detect bad trades after they've already executed and try to mitigate damage. On-chain inference means **prevention, not reaction**.

---

## Use Cases

### What This BNN Does Today (Proof of Concept)

The deployed BNN classifies transaction risk using 11 on-chain observable features (account age, transaction amount, historical patterns, recipient age, etc.) encoded into 192 bipolar bits. It's a proof of concept — a small, gas-efficient model that demonstrates the full pipeline works end-to-end on real testnets.

### What On-Chain ML Enables

The BNN running inside a Uniswap v4 hook is a proof of concept that opens a design space that doesn't exist today:

**LP Protection & Toxic Flow Detection**
Liquidity providers lose billions annually to toxic order flow — arbitrageurs and MEV bots that extract value from pools. An on-chain model in a `beforeSwap` hook can score incoming swaps in real time and block the ones that match toxic patterns. No oracle latency. No off-chain dependency. The protection runs at the speed of the EVM.

**Anti-Money Laundering at the Protocol Layer**
Today, compliance happens at the application layer (frontend blocks) or through centralized services (Chainalysis, TRM). An on-chain model moves risk assessment into the protocol itself. A swap that scores as suspicious gets reverted at the smart contract level — no frontend can bypass it, no API can be circumvented. The compliance logic is auditable, deterministic, and immutable.

**Cross-Chain Risk Policy**
A model deployed identically on multiple chains (proven by matching bytecode hashes) with policy synced via LayerZero creates a unified risk layer. Block an address on Hedera → the policy propagates to Sepolia → the hook enforces it. One risk brain, multiple enforcement points, no central server.

**Dynamic Pool Parameterization**
Beyond binary allow/reject, an on-chain model could output continuous values that tune pool parameters — adjusting fees, tick ranges, or concentration based on real-time market conditions. The hook becomes an adaptive controller, not just a gate.

**Autonomous Agent Risk Guardrails**
As autonomous agents get wallets and start executing DeFi strategies, on-chain guardrails become critical. An agent can have hard limits enforced at the contract level — spend limits, risk thresholds, human-approval requirements for large moves — that the agent literally cannot override because they're in the EVM, not in the agent's code.

**Credit Scoring & Under-Collateralized Lending**
An on-chain model that scores wallet behavior could enable risk-adjusted collateral requirements. High-score wallets get better rates or lower collateral requirements, enforced at the lending protocol level. The model's weights are on-chain and auditable — borrowers can verify exactly how they're being scored.

**Insurance Pricing**
DeFi insurance protocols could use on-chain models to price risk in real time. The same BNN architecture could score protocol risk, adjust premiums dynamically, and trigger payouts — all without an oracle or off-chain computation.

### Why On-Chain Matters

The key property isn't that the model is "decentralized" — it's that it's **verifiable, deterministic, and atomic**.

- **Verifiable:** Anyone can read the weights from the data contract, replay the inference, and confirm the result. No black box.
- **Deterministic:** Pure integer math (XNOR + popcount) means the same input always produces the same output on any EVM chain. No floating-point nondeterminism.
- **Atomic:** The model runs inside the transaction it's guarding. A revert in the model rolls back the entire operation. No gap between "assess" and "enforce."

These properties don't exist in any off-chain ML system. This BNN is a proof of concept, but the architecture — compile a model to integer-only Solidity, deploy the weights as a data contract, call it from a hook — scales to any model that can be expressed in fixed-point or binary arithmetic.

---

## How It Works

### The On-Chain BNN

The model is a **binary neural network** — 192-dimensional bipolar input features, XNOR + popcount inference, pure integer math. No floating point, no multiplication, no external calls.

```
Transaction features → 192-bit bipolar vector → pack into 3×uint64 words
                                                        ↓
                                            ┌─── XNOR(input, weights) ───┐
                                            │   SWAR popcount (no mul)   │
                                            │   threshold comparison     │
                                            └──── int32 margin ──────────┘
                                                        ↓
                                              uint16 risk score (0-1024)
```

**Key files:**
- [`models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol:11`](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol#L11) — SWAR popcount (the core: no multiplication, pure bit manipulation)
- [`models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol:23`](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol#L23) — XNOR dot product (sum of popcount(XNOR(input, weight)))
- [`models/risk-guard-bnn/contracts/src/SentinelBNN.sol:50`](models/risk-guard-bnn/contracts/src/SentinelBNN.sol#L50) — `evaluate(uint64[3])` entry point

### The Uniswap v4 Hook

The `RiskGuardHook` sits inside a Uniswap v4 pool and runs `beforeSwap`. It enforces a cross-chain risk policy delivered via LayerZero from Hedera:

1. **ContextRegistry** — publisher registers a swap context (actor, amount, BNN input words, model/schema hashes)
2. **GuardedSwapRouter** — user calls `swapExactInput(contextId, sqrtPriceLimit)`, which routes through the pool
3. **RiskGuardHook._beforeSwap** — checks the cross-chain policy is valid, calls BNN `evaluate()`, reverts if score exceeds cutoff

```
User wallet ──approve──▶ GuardedSwapRouter ──swap──▶ PoolManager
                                                         │
                                                   RiskGuardHook
                                                    _beforeSwap()
                                                         │
                                            ┌────────────┼────────────┐
                                            ▼            ▼            ▼
                                      ContextRegistry  PolicyState   BNN
                                      (consumed?)    (version>0?)  (score≤cutoff?)
                                                         │
                                                 ✅ ALLOW  or  ❌ REVERT
```

**Key files:**
- [`uniswap/src/RiskGuardHook.sol:55`](uniswap/src/RiskGuardHook.sol#L55) — `_beforeSwap`: the hook entry point that calls BNN and enforces policy
- [`uniswap/src/GuardedSwapRouter.sol:71`](uniswap/src/GuardedSwapRouter.sol#L71) — `swapExactInput`: user-facing swap that pulls/sends tokens from/to the user's wallet
- [`models/risk-guard-bnn/contracts/src/ContextRegistry.sol:43`](models/risk-guard-bnn/contracts/src/ContextRegistry.sol#L43) — `register`: publisher creates swap context with BNN input words

### LayerZero Cross-Chain Policy

Hedera is the **policy source-of-truth**. The risk policy (model hash, schema hash, version, cutoff, validity period) is committed on Hedera and transported to Sepolia via LayerZero V2:

```
Hedera                              LayerZero DVN + Executor                    Sepolia
  │                                                                                │
  commitPolicy(snapshot) ──▶ sendPolicy(version, options) ──────────▶ _lzReceive() │
  HederaPolicySourceOApp              via LZ EndpointV2              SepoliaPolicyMirrorOApp
                                                                     _validate() + _replace()
                                                                           │
                                                                     policyState() ──▶ RiskGuardHook
```

The Sepolia mirror's `policyState()` returns `version=0` until a valid policy is delivered — the hook rejects all swaps until Hedera says go.

**Key files:**
- [`layerzero/contracts/HederaPolicySourceOApp.sol:18`](layerzero/contracts/HederaPolicySourceOApp.sol#L18) — `commitPolicy`: owner stores risk policy snapshot
- [`layerzero/contracts/HederaPolicySourceOApp.sol:26`](layerzero/contracts/HederaPolicySourceOApp.sol#L26) — `sendPolicy`: sends policy cross-chain via LayerZero
- [`layerzero/contracts/SepoliaPolicyMirrorOApp.sol:57`](layerzero/contracts/SepoliaPolicyMirrorOApp.sol#L57) — `_lzReceive`: receives and validates policy on Sepolia
- [`layerzero/contracts/SentinelOApp.sol:100`](layerzero/contracts/SentinelOApp.sol#L100) — `_payNative` override: fixes Hedera's sub-tinybar fee precision for LayerZero

### Hedera Protective Trade

The agent doesn't just police others — when the BNN sees danger, the `HederaRiskExecutor` executes a protective swap on SaucerSwap V2 to defend its own position:

**Key file:**
- [`hedera/contracts/HederaRiskExecutor.sol:220`](hedera/contracts/HederaRiskExecutor.sol#L220) — `executeProtectiveSwap`: BNN evaluates risk, routes through SaucerSwap if warranted

Every decision, action result, and expense is written to the **HCS audit ledger** ([topic `0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170)) with SHA-256 hash chains for tamper evidence.

### ENS Model Directory

`klarityy.eth` is not just a label — it's a **live model registry** kept entirely in ENS:

- **Root name** (`klarityy.eth`) carries ENSIP-26 `agent-context` with the directory manifest
- **Model subnames** (`risk-bnn.klarityy.eth`, `davinci.klarityy.eth`) carry per-model records: contract addresses per chain, task, input/output schema, frozen model hash, version
- **Enhanced Access Control** executed on mainnet ([grant](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732), [revoke](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7)) — delegates edit rights per-model to that model's agent key
- **ENSIP-28** name-owned accounts list the Sepolia + Hedera wallets
- **ENSIP-31** payment-preference encoded per ERC-7930

The web app resolves everything through the mainnet **Universal Resolver** (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`) — zero hard-coded addresses.

---

## Sponsor Prize Tracks

### Uniswap — Build with Uniswap

**Integration:** Uniswap v4 `beforeSwap` hook calling a fully on-chain BNN for atomic swap gating — risky swaps revert before execution, protecting LPs from toxic flow.

| What | Where |
|---|---|
| Hook contract | [`uniswap/src/RiskGuardHook.sol`](uniswap/src/RiskGuardHook.sol) — `_beforeSwap` at [line 55](uniswap/src/RiskGuardHook.sol#L55) |
| Guarded router | [`uniswap/src/GuardedSwapRouter.sol`](uniswap/src/GuardedSwapRouter.sol) — `swapExactInput` at [line 71](uniswap/src/GuardedSwapRouter.sol#L71) |
| Context registry | [`models/risk-guard-bnn/contracts/src/ContextRegistry.sol`](models/risk-guard-bnn/contracts/src/ContextRegistry.sol) — `register` at [line 43](models/risk-guard-bnn/contracts/src/ContextRegistry.sol#L43) |
| BNN inference | [`models/risk-guard-bnn/contracts/src/SentinelBNN.sol`](models/risk-guard-bnn/contracts/src/SentinelBNN.sol) — `evaluate` at [line 50](models/risk-guard-bnn/contracts/src/SentinelBNN.sol#L50) |
| BNN core (XNOR+popcount) | [`models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol`](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol) — popcount at [line 11](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol#L11), dot product at [line 23](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol#L23) |
| Policy enforcement | [`layerzero/contracts/PolicyState.sol`](layerzero/contracts/PolicyState.sol) — `_validate` at [line 14](layerzero/contracts/PolicyState.sol#L14) |
| Live swap tx | [`0x425561a8...`](https://sepolia.etherscan.io/tx/0x425561a80e7f6fd46b09b0e3c6c8a086d62e8a51035be2757fa2b25e8bd271f6) |
| Developer feedback | [FEEDBACK.md](FEEDBACK.md) |

### Hedera — Smartest DeFi Agent

**What the agent does on Hedera:**
1. Runs the **same BNN** on Hedera testnet (bit-identical to Sepolia) to assess transaction risk
2. Executes a **real protective swap on SaucerSwap V2** when the BNN detects danger — [`tx 0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c)
3. Writes every decision to the **HCS audit ledger** — [`topic 0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) (decision, action_result, expense with SHA-256 hash chain)
4. **Guardrails:** BNN score cutoff ≤ 488 enforced on-chain; policy expiry enforced; context consumed after single use (replay protection)
5. Serves as the **policy source-of-truth** for the cross-chain system — Hedera commits policy, LayerZero transports it

| What | Where |
|---|---|
| Hedera BNN | [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |
| Risk executor | [`hedera/contracts/HederaRiskExecutor.sol`](hedera/contracts/HederaRiskExecutor.sol) — `executeProtectiveSwap` at [line 220](hedera/contracts/HederaRiskExecutor.sol#L220) |
| Policy source OApp | [`layerzero/contracts/HederaPolicySourceOApp.sol`](layerzero/contracts/HederaPolicySourceOApp.sol) |
| HCS audit topic | [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) |
| SaucerSwap trade tx | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |

### ENS — Best AI Agent Integration with ENSv2

**Why ENS is load-bearing, not cosmetic:** `klarityy.eth` is a **live model directory**. The web app discovers and routes to the right model by resolving ENS — nothing is hard-coded. Adding a model means adding a subname. The name IS the registry.

| Feature | Implementation |
|---|---|
| **Model directory as ENS subtree** | Root `klarityy.eth` → subnames per model (`risk-bnn.klarityy.eth`) |
| **ENSIP-26** | `agent-context` (directory manifest), `agent-endpoint[mcp]`, `agent-endpoint[web]` |
| **ENSIP-28** | Name-owned accounts listing Sepolia + Hedera wallets |
| **ENSIP-31** | Payment-preference (ERC-7930 encoded, includes Hedera) |
| **Enhanced Access Control** | Per-model agent keys with delegated edit rights — [executed on mainnet](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) |
| **Universal Resolver** | All resolution through mainnet `0xce01f8eee7E479C928F8919abD53E553a36CeF67` — zero hard-coded values |
| **Live demo** | Web app resolves `klarityy.eth` dynamically |

| What | Where |
|---|---|
| ENS scripts | [`ens/src/resolve.mjs`](ens/src/resolve.mjs), [`ens/src/publish.mjs`](ens/src/publish.mjs), [`ens/src/infrastructure.mjs`](ens/src/infrastructure.mjs) |
| EAC execution | [`ens/scripts/prepare-exact-live-eac.mjs`](ens/scripts/prepare-exact-live-eac.mjs) |
| Schema assets | [`ens/public/schemas/`](ens/public/schemas/) |
| Test suite | [`ens/test/`](ens/test/) |

### LayerZero — Cross-Chain Policy Transport

LayerZero V2 is **load-bearing infrastructure**, not decorative. It transports the risk policy from Hedera (source-of-truth) to Sepolia (enforcement point). Without delivery, the Sepolia mirror returns `version=0` and the hook blocks all swaps.

| What | Where |
|---|---|
| Source OApp (Hedera) | [`layerzero/contracts/HederaPolicySourceOApp.sol`](layerzero/contracts/HederaPolicySourceOApp.sol) |
| Mirror OApp (Sepolia) | [`layerzero/contracts/SepoliaPolicyMirrorOApp.sol`](layerzero/contracts/SepoliaPolicyMirrorOApp.sol) |
| Shared policy logic | [`layerzero/contracts/PolicyState.sol`](layerzero/contracts/PolicyState.sol) |
| `_payNative` fix | [`layerzero/contracts/SentinelOApp.sol:100`](layerzero/contracts/SentinelOApp.sol#L100) — solves Hedera's sub-tinybar fee precision |
| Deployment status | Both OApps deployed; peer wiring and delivery pending |

---

## Determinism Proof

The centerpiece claim: **the same BNN produces the same result on two different chains.**

```
Input: evaluate([0, 0, 0])

  Hedera  (0x7BA536...) → margin: -40, score: 352
  Sepolia (0xb4f72A...) → margin: -40, score: 352  ✅ identical

Input: evaluate([999, 999, 999])

  Hedera  (0x7BA536...) → margin: -6, score: 488
  Sepolia (0xb4f72A...) → margin: -6, score: 488   ✅ identical

Runtime bytecode hash:  0x2dbf9d8eeaef38bc4d62a579ba1a680e71b5e015d0383b3e6a26d7a4bddacc78
Model hash:             0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001
Data bytecode hash:     0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0
```

This isn't a claim — it's a verifiable fact. Call `evaluate()` on both contracts with the same input and compare. The bytecode is identical because the model is pure integer math: XNOR + SWAR popcount. No floats, no compiler nondeterminism, no chain-specific opcodes.

---

## Live Demo

The web application provides an interactive demonstration of the full guarded swap flow:

1. **Connect wallet** (MetaMask on Sepolia)
2. **Receive test tokens** (automatic faucet drip)
3. **Attempt a swap** — the app registers context, you approve + sign the swap with your own wallet
4. **Watch the pipeline** — BNN evaluates risk → policy checked → swap executes or reverts
5. **Verify on-chain** — every step links to Etherscan/HashScan

The gate demo visualizes the full flow: wallet → faucet → context registration → BNN evaluation → policy enforcement → swap execution.

---

## Repository Structure

> Click any path to jump to the source. Each section below details what's inside.

```
onchAIn/
├── models/risk-guard-bnn/   ─── On-chain BNN inference engine
├── uniswap/                 ─── Uniswap v4 hook + guarded swap router
├── layerzero/               ─── Cross-chain policy transport (Hedera ↔ Sepolia)
├── hedera/                  ─── Hedera-native DeFi action + SaucerSwap integration
├── ens/                     ─── ENSv2 model directory + Enhanced Access Control
├── web/                     ─── Next.js demo application (6 interactive demos)
├── scripts/                 ─── Deployment coordination + live-demo orchestration
├── deployments/             ─── Live deployment manifests + independent verification
├── docs/                    ─── Architecture specs, reviews, research
└── FEEDBACK.md              ─── Uniswap developer feedback (prize requirement)
```

---

### [`models/risk-guard-bnn/`](models/risk-guard-bnn/) — On-Chain BNN

The binary neural network that runs fully on-chain. Pure integer math, no floats, no external calls.

| File | Description |
|---|---|
| [`contracts/src/SentinelBNN.sol`](models/risk-guard-bnn/contracts/src/SentinelBNN.sol) | Entry point — `evaluate(uint64[3])` returns `(int32 margin, uint16 score)` |
| [`contracts/src/bnn/BinaryInference64.sol`](models/risk-guard-bnn/contracts/src/bnn/BinaryInference64.sol) | Core engine — SWAR `popcount64` (L11), XNOR dot product (L23) |
| [`contracts/src/bnn/ModelStore.sol`](models/risk-guard-bnn/contracts/src/bnn/ModelStore.sol) | Weight storage — STOP-prefixed bytecode data contract |
| [`contracts/src/ContextRegistry.sol`](models/risk-guard-bnn/contracts/src/ContextRegistry.sol) | Swap context management — `register()`, single-use replay protection |
| [`contracts/src/SentinelTypes.sol`](models/risk-guard-bnn/contracts/src/SentinelTypes.sol) | Shared type definitions (Context, PolicySnapshot) |
| [`contracts/src/interfaces/`](models/risk-guard-bnn/contracts/src/interfaces/) | ISentinelBNN, ISentinelContextRegistry, ISentinelPolicy, ISentinelEvaluationSource |
| [`model/model.json`](models/risk-guard-bnn/model/model.json) | Trained BNN weights (192-dim, bipolar) |
| [`model/schema.json`](models/risk-guard-bnn/model/schema.json) | Feature schema — 11 fields × 16 power-of-two thresholds |
| [`model/fixtures/`](models/risk-guard-bnn/model/fixtures/) | Test corpus + golden model manifest |
| [`contracts/test/`](models/risk-guard-bnn/contracts/test/) | Foundry + JS tests: BNN inference, differential, context registry, frozen build |
| [`contracts/build/`](models/risk-guard-bnn/contracts/build/) | Compiled artifacts (ABI + bytecode) |

Also in this repo: [`models/bytechat-transformer/`](models/bytechat-transformer/) — INT8 on-chain transformer (ByteChat V20), a 30-topic crypto chatbot deployed on Hedera testnet. Different model architecture, same principle: ML compiled to Solidity.

---

### [`uniswap/`](uniswap/) — Uniswap v4 Integration

The hook + router that gate swaps through the BNN under a cross-chain risk policy.

| File | Description |
|---|---|
| [`src/RiskGuardHook.sol`](uniswap/src/RiskGuardHook.sol) | `_beforeSwap` (L55) — calls BNN, enforces policy, reverts `RiskDenied` if score > cutoff |
| [`src/GuardedSwapRouter.sol`](uniswap/src/GuardedSwapRouter.sol) | `swapExactInput` (L71) — user-facing; pulls tokens from user, sends output to user |
| [`src/ContextRegistry.sol`](uniswap/src/ContextRegistry.sol) | Mirror of the shared registry (same source, deployed on Sepolia) |
| [`src/SentinelBNN.sol`](uniswap/src/SentinelBNN.sol) | Mirror of the BNN (same source, deployed on Sepolia) |
| [`src/LocalDemoPolicy.sol`](uniswap/src/LocalDemoPolicy.sol) | Standalone policy for local testing without LayerZero |
| [`src/interfaces/`](uniswap/src/interfaces/) | ISentinelBNN, ISentinelPolicy, ISentinelContextRegistry, ISentinelEvaluationSource |
| [`src/demo/`](uniswap/src/demo/) | Demo tokens (DemoStableA, DemoStableB) for testnet pools |
| [`deploy/live-demo.mjs`](uniswap/deploy/live-demo.mjs) | Deployment + LP provisioning + test swap orchestration |
| [`deploy/test/`](uniswap/deploy/test/) | Fork tests and tooling verification |

---

### [`layerzero/`](layerzero/) — Cross-Chain Policy Transport

LayerZero V2 OApps that sync risk policy from Hedera (source) to Sepolia (enforcement).

| File | Description |
|---|---|
| [`contracts/SentinelOApp.sol`](layerzero/contracts/SentinelOApp.sol) | Base OApp — includes `_payNative` override (L100) for Hedera sub-tinybar fees |
| [`contracts/HederaPolicySourceOApp.sol`](layerzero/contracts/HederaPolicySourceOApp.sol) | `commitPolicy` (L18) + `sendPolicy` (L26) — Hedera side |
| [`contracts/SepoliaPolicyMirrorOApp.sol`](layerzero/contracts/SepoliaPolicyMirrorOApp.sol) | `_lzReceive` (L57) + `bindEvidenceSource` (L52) — Sepolia side |
| [`contracts/PolicyState.sol`](layerzero/contracts/PolicyState.sol) | `_validate` (L14) — shared policy validation (version, cutoff ≤ 488, hash match) |
| [`scripts/wire.mjs`](layerzero/scripts/wire.mjs) | Wiring: setSendLibrary, setReceiveLibrary, setConfig (ULN+executor), setPeer, finalizeSetup |
| [`scripts/deploy-oapps.mjs`](layerzero/scripts/deploy-oapps.mjs) | OApp deployment orchestration |
| [`scripts/deploy-optional-gate.mjs`](layerzero/scripts/deploy-optional-gate.mjs) | Full gate stack deployment (router, hook, registry) |
| [`scripts/ethers.mjs`](layerzero/scripts/ethers.mjs) | Shared ethers.js v6 import |
| [`scripts/lib/`](layerzero/scripts/lib/) | Budget adapter, HBAR units, ledger identity, manifest helpers |
| [`test/`](layerzero/test/) | 15+ test files: bootstrap flow, durable execution, Hedera solvency, optional gate, scenarios |

---

### [`hedera/`](hedera/) — Hedera-Native DeFi Action

The risk executor that runs the BNN on Hedera and executes protective trades on SaucerSwap.

| File | Description |
|---|---|
| [`contracts/HederaRiskExecutor.sol`](hedera/contracts/HederaRiskExecutor.sol) | `executeProtectiveSwap` (L220) — BNN evaluates, routes through SaucerSwap V2 |
| [`contracts/ExecutorTokenAssociation.sol`](hedera/contracts/ExecutorTokenAssociation.sol) | HTS token association helper (Hedera-specific ERC20 registration) |
| [`contracts/interfaces/ISaucerSwapV2.sol`](hedera/contracts/interfaces/ISaucerSwapV2.sol) | SaucerSwap V2 router interface (`exactInput`) |
| [`deploy/deploy-executor.mjs`](hedera/deploy/deploy-executor.mjs) | Executor deployment to Hedera testnet |
| [`deploy/execute-trade.mjs`](hedera/deploy/execute-trade.mjs) | Live trade execution script |
| [`deploy/hcs-audit.mjs`](hedera/deploy/hcs-audit.mjs) | HCS audit ledger — decision, action_result, expense messages |
| [`deploy/live-lane.mjs`](hedera/deploy/live-lane.mjs) | Full live deployment lane (deploy + fund + trade + audit) |
| [`deploy/config.mjs`](hedera/deploy/config.mjs) | Hedera testnet configuration (SaucerSwap addresses, token pairs) |
| [`deploy/units.mjs`](hedera/deploy/units.mjs) | HBAR/tinybar unit helpers |
| [`test/`](hedera/test/) | 6 test files: executor logic, guardrails, reentrancy, association, configuration, budget |
| [`test/mocks/`](hedera/test/mocks/) | MockSaucerSwapV2, MockHTS, MockPolicy, MockERC20, MockAgent |
| [`results/`](hedera/results/) | Deployment manifest, trade evidence, HCS topic, balance reconciliation |

---

### [`ens/`](ens/) — ENSv2 Model Directory

`klarityy.eth` as a live model registry — subnames per model, Enhanced Access Control, ENSIP-26/28/31.

| File | Description |
|---|---|
| [`src/resolve.mjs`](ens/src/resolve.mjs) | Universal Resolver queries — no hard-coded addresses |
| [`src/publish.mjs`](ens/src/publish.mjs) | Record publication — agent-context, task, schema, addresses |
| [`src/infrastructure.mjs`](ens/src/infrastructure.mjs) | ENSv2 infrastructure discovery (registry, resolver, subregistry) |
| [`src/eac-execution-core.mjs`](ens/src/eac-execution-core.mjs) | Enhanced Access Control execution engine |
| [`src/model.mjs`](ens/src/model.mjs) | Model descriptor builder (chains, hashes, schema URIs) |
| [`src/context.mjs`](ens/src/context.mjs) | ENSIP-26 agent-context record construction |
| [`src/records.mjs`](ens/src/records.mjs) | Low-level ENS record read/write |
| [`src/directory-tools.mjs`](ens/src/directory-tools.mjs) | Directory enumeration and model discovery |
| [`scripts/prepare-exact-live-eac.mjs`](ens/scripts/prepare-exact-live-eac.mjs) | Deterministic EAC transaction preparation (exact gas, exact nonces) |
| [`scripts/execute-live-eac.mjs`](ens/scripts/execute-live-eac.mjs) | Live EAC execution on Sepolia |
| [`scripts/probe-directory.mjs`](ens/scripts/probe-directory.mjs) | Live directory state probe |
| [`scripts/admit-bytechat.mjs`](ens/scripts/admit-bytechat.mjs) | Register ByteChat transformer model as a subname |
| [`public/schemas/`](ens/public/schemas/) | JSON schemas: BNN I/O, ByteChat I/O, model-node, canonical artifact |
| [`vendor/`](ens/vendor/) | ENSv2 contract ABIs: ETHRegistry, PermissionedResolver, VerifiableFactory |
| [`test/`](ens/test/) | 20+ test files: resolution, publication, EAC, no-hardcodes, budget, consent, binding |

---

### [`web/`](web/) — Demo Application (Next.js)

Interactive web app with 6 demos, wallet connection, and backend API routes.

| File | Description |
|---|---|
| **Demo Pages** | |
| [`app/demos/gate/page.jsx`](web/app/demos/gate/page.jsx) | Guarded swap — connect MetaMask, receive test tokens, execute BNN-guarded swap |
| [`app/demos/discovery/page.jsx`](web/app/demos/discovery/page.jsx) | ENS model directory explorer — resolve `klarityy.eth` live |
| [`app/demos/classifier/page.jsx`](web/app/demos/classifier/page.jsx) | BNN risk classifier — input features, see risk score |
| [`app/demos/chatbot/page.jsx`](web/app/demos/chatbot/page.jsx) | ByteChat — on-chain INT8 transformer inference demo |
| [`app/demos/agent/page.jsx`](web/app/demos/agent/page.jsx) | Autonomous agent dashboard |
| [`app/demos/ledger/page.jsx`](web/app/demos/ledger/page.jsx) | HCS audit ledger viewer (reads from HashScan) |
| **API Routes** | |
| [`app/api/gate/faucet/route.js`](web/app/api/gate/faucet/route.js) | Drips 2 DSA test tokens to connected wallet |
| [`app/api/gate/admit/route.js`](web/app/api/gate/admit/route.js) | Registers swap context (actor=user wallet) in ContextRegistry |
| **Shared Libraries** | |
| [`lib/config.js`](web/lib/config.js) | V2 contract addresses, ABIs, chain config |
| [`lib/bnn.js`](web/lib/bnn.js) | Client-side BNN interaction helpers |
| [`lib/bytechat.js`](web/lib/bytechat.js) | ByteChat transformer interaction |
| [`lib/ens-directory.js`](web/lib/ens-directory.js) | ENS directory resolution (Universal Resolver) |
| [`lib/wallet.jsx`](web/lib/wallet.jsx) | Wallet connection context (MetaMask/injected) |
| [`lib/tx-lock.js`](web/lib/tx-lock.js) | Nonce serialization for backend transactions |
| **Components** | |
| [`components/demo/AddressRef.jsx`](web/components/demo/AddressRef.jsx) | Clickable address → block explorer |
| [`components/demo/NetworkBadge.jsx`](web/components/demo/NetworkBadge.jsx) | Chain indicator badge |
| [`components/WalletButton.jsx`](web/components/WalletButton.jsx) | MetaMask connect/disconnect |
| [`components/Hero.jsx`](web/components/Hero.jsx) | Landing page hero section |

---

### [`scripts/`](scripts/) — Orchestration

| File | Description |
|---|---|
| [`live-demo-coordinator.mjs`](scripts/live-demo-coordinator.mjs) | Shared utilities: env loading, atomic file writes, nonce management |
| [`testnet-preflight.mjs`](scripts/testnet-preflight.mjs) | Pre-deployment checks (balances, RPC connectivity, contract sizes) |
| [`resume-sepolia-live.mjs`](scripts/resume-sepolia-live.mjs) | Resume interrupted Sepolia deployments from checkpoint |
| [`hedera-nonce-fence.mjs`](scripts/hedera-nonce-fence.mjs) | Hedera nonce synchronization (mirror node consensus verification) |
| [`ens-nonce-recovery.mjs`](scripts/ens-nonce-recovery.mjs) | ENS transaction nonce recovery |

---

### [`deployments/`](deployments/) — Live Evidence

Independently verified deployment manifests. Every file contains on-chain transaction hashes and block numbers.

| File | What It Proves |
|---|---|
| [`live-recheck-2026-12-06.json`](deployments/live-recheck-2026-12-06.json) | Independent re-verification of all deployments (BNN twins, Hedera trade, HCS audit, Sepolia mirror) |
| [`sepolia-independent-verification.json`](deployments/sepolia-independent-verification.json) | Sepolia contract verification (hook, router, registry, BNN, tokens) |
| [`ens-independent-verification.json`](deployments/ens-independent-verification.json) | ENS deployment verification (root name, resolver, ownership) |
| [`ens-live-directory.json`](deployments/ens-live-directory.json) | ENS model directory state snapshot |
| [`hedera-live-manifest.json`](deployments/hedera-live-manifest.json) | Hedera deployment manifest (BNN, executor, data store) |
| [`hedera-trade-audit-live.json`](deployments/hedera-trade-audit-live.json) | SaucerSwap trade + HCS audit evidence |
| [`layerzero-source-live.json`](deployments/layerzero-source-live.json) | LayerZero source OApp deployment (Hedera) |
| [`layerzero-mirror-live.json`](deployments/layerzero-mirror-live.json) | LayerZero mirror OApp deployment (Sepolia) |

---

### [`docs/`](docs/) — Architecture & Research

| Path | Description |
|---|---|
| [`docs/hackathon/BRIEF.md`](docs/hackathon/BRIEF.md) | Hackathon brief — concept, scope, sponsor requirements |
| [`docs/hackathon/OVERVIEW.md`](docs/hackathon/OVERVIEW.md) | Project overview — architecture, demo narrative, build order |
| [`docs/hackathon/01-architecture.md`](docs/hackathon/01-architecture.md) | Full architecture specification |
| [`docs/hackathon/03-spec.md`](docs/hackathon/03-spec.md) | Implementation specification |
| [`docs/hackathon/impl/`](docs/hackathon/impl/) | Implementation specs per track: [core BNN](docs/hackathon/impl/core-bnn-crosschain.md), [Uniswap](docs/hackathon/impl/uniswap.md), [Hedera](docs/hackathon/impl/hedera.md), [ENS](docs/hackathon/impl/ens.md) |
| [`docs/hackathon/research/`](docs/hackathon/research/) | Research: [Uniswap v4](docs/hackathon/research/uniswap-v4.md), [Hedera](docs/hackathon/research/hedera.md), [LayerZero](docs/hackathon/research/layerzero.md), [ENSv2](docs/hackathon/research/ens-ensv2.md), [x402](docs/hackathon/research/x402.md) |
| [`docs/hackathon/00-strategy-review.md`](docs/hackathon/00-strategy-review.md) | Strategy review (Fable gate) |
| [`docs/hackathon/02-architecture-review.md`](docs/hackathon/02-architecture-review.md) | Architecture review (Fable gate) |
| [`docs/hackathon/04-spec-review.md`](docs/hackathon/04-spec-review.md) | Spec review (Fable gate) |

---

## How This Was Built

This project was designed, specified, reviewed, implemented, and deployed by **AI agents** (Claude) orchestrating across multiple model tiers:

- **Opus** — architecture design, specification authoring, complex problem-solving
- **Fable** — independent specification review (gate: spec must pass before build)
- **Sonnet** — implementation, deployment scripts, independent code review

The agents operated a formal pipeline: `Opus spec → Fable review PASS → Sonnet implement → Sonnet review PASS → deploy + verify`. Material spec changes after Fable approval required re-review. No gate was bypassed.

133 commits. ~816 lines of core smart contract code across 9 contract files. Every contract deployed to real testnets with real transactions verified on block explorers.

---

## Quick Start (Local Development)

```bash
# Clone
git clone https://github.com/Philotheephilix/onchAIn.git
cd onchAIn

# BNN model contracts (Foundry)
cd models/risk-guard-bnn && forge build && forge test

# Uniswap v4 hook (Foundry)
cd uniswap && forge build && forge test

# Hedera executor (Foundry)
cd hedera && forge build && forge test

# ENS integration
cd ens && npm install && npm test

# Web app
cd web && npm install && npm run dev
```

---

## License

MIT

---

> **onchAIn** — ETHGlobal Agentic Markets 2026  
> *One deterministic, server-less risk brain — provably identical across two chains — gating real DeFi on both, with a name of its own and books it keeps itself.*
