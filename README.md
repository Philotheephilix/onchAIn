# onchAIn — Fully On-Chain Neural Network Risk Guardian

> **A real neural network compiled into smart contracts. No server. No oracle. No floats. It runs the same integer math on Hedera and Ethereum, produces bit-identical results, and gates live DeFi swaps before they execute.**

[![Hedera Testnet](https://img.shields.io/badge/Hedera-Testnet-blueviolet)](#hedera--smartest-defi-agent)
[![Sepolia Testnet](https://img.shields.io/badge/Ethereum-Sepolia-blue)](#uniswap--build-with-uniswap)
[![LayerZero V2](https://img.shields.io/badge/LayerZero-V2-orange)](#layerzero--cross-chain-policy-transport)
[![Uniswap v4](https://img.shields.io/badge/Uniswap-v4_Hook-ff007a)](#uniswap--build-with-uniswap)
[![ENSv2](https://img.shields.io/badge/ENS-onchainai.eth-5284ff)](#ens--best-ai-agent-integration-with-ensv2)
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

    ENS (onchainai.eth) resolves the whole thing live — no hard-coded values
```

---

## What's Actually Deployed (Verifiable On-Chain Evidence)

Every address links to its block explorer. Every transaction hash is clickable. Nothing here is simulated.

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
| **HederaPolicySourceOApp** | Hedera | [`0x98140e0a689d0Ba067c132D6583BA4350dC69ff4`](https://hashscan.io/testnet/contract/0x98140e0a689d0Ba067c132D6583BA4350dC69ff4) |
| **SepoliaPolicyMirrorOApp** | Sepolia | [`0xB90bC95C7BD6AcaA54b7958F6b3485759901D6Ab`](https://sepolia.etherscan.io/address/0xB90bC95C7BD6AcaA54b7958F6b3485759901D6Ab) |

**Policy sent over LayerZero:** Hedera tx [`0x4af9e060...`](https://hashscan.io/testnet/transaction/0x4af9e060072deaf01a62812e0f0791c15d4a3b625d9a74479019a9960513a2f8) block 44004609  
**LayerZero GUID:** `0x2d8b34089131c6db15eb0664505182fcfb763041c9ab509b72b47a9c5af2ccff` — [Track on LayerZero Scan](https://testnet.layerzeroscan.com/tx/0x2d8b34089131c6db15eb0664505182fcfb763041c9ab509b72b47a9c5af2ccff)

### Hedera DeFi Action & HCS Audit

| Component | ID / Address |
|---|---|
| **HederaRiskExecutor** | [`0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd`](https://hashscan.io/testnet/contract/0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd) |
| **SaucerSwap protective trade** | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |
| **HCS Audit Topic** | [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) — 3 messages (decision, action_result, expense) |

### ENS — onchainai.eth

| | |
|---|---|
| **Root Name** | [`onchainai.eth`](https://app.ens.domains/onchainai.eth) on Sepolia |
| **Model Subname** | `risk-bnn.onchainai.eth` |
| **Root Resolver** | `0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD` |
| **Universal Resolver** | `0xeeeeeeee14d718c2b47d9923deab1335e144eeee` |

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

`onchainai.eth` is not just a label — it's a **live model registry** kept entirely in ENS:

- **Root name** (`onchainai.eth`) carries ENSIP-26 `agent-context` with the directory manifest
- **Model subnames** (`risk-bnn.onchainai.eth`) carry per-model records: contract addresses per chain, task, input/output schema, frozen model hash, version
- **Enhanced Access Control** delegates edit rights per-model to that model's agent key — the fleet self-registers
- **ENSIP-28** name-owned accounts list the Sepolia + Hedera wallets
- **ENSIP-31** payment-preference encoded per ERC-7930

The web app resolves everything through the **Universal Resolver** (`0xeeeeeeee14d718c2b47d9923deab1335e144eeee`) — zero hard-coded addresses.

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

**Why ENS is load-bearing, not cosmetic:** `onchainai.eth` is a **live model directory**. The web app discovers and routes to the right model by resolving ENS — nothing is hard-coded. Adding a model means adding a subname. The name IS the registry.

| Feature | Implementation |
|---|---|
| **Model directory as ENS subtree** | Root `onchainai.eth` → subnames per model (`risk-bnn.onchainai.eth`) |
| **ENSIP-26** | `agent-context` (directory manifest), `agent-endpoint[mcp]`, `agent-endpoint[web]` |
| **ENSIP-28** | Name-owned accounts listing Sepolia + Hedera wallets |
| **ENSIP-31** | Payment-preference (ERC-7930 encoded, includes Hedera) |
| **Enhanced Access Control** | Per-model agent keys with delegated edit rights |
| **Universal Resolver** | All resolution through `0xeeeeeeee14d718c2b47d9923deab1335e144eeee` — zero hard-coded values |
| **Live demo** | Web app resolves `onchainai.eth` dynamically |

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
| Delivery proof (GUID) | [`0x2d8b3408...`](https://testnet.layerzeroscan.com/tx/0x2d8b34089131c6db15eb0664505182fcfb763041c9ab509b72b47a9c5af2ccff) |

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

```
onchAIn/
├── models/risk-guard-bnn/     # On-chain BNN: inference engine + data store contracts
│   └── contracts/src/
│       ├── SentinelBNN.sol        # evaluate(uint64[3]) entry point
│       ├── bnn/                   # XNOR + SWAR popcount core (BinaryInference64.sol)
│       └── ContextRegistry.sol    # Swap context management with replay protection
├── uniswap/                   # Uniswap v4 integration
│   └── src/
│       ├── RiskGuardHook.sol      # beforeSwap hook — BNN + policy enforcement
│       ├── GuardedSwapRouter.sol  # User-facing swap router (pulls/sends user funds)
│       └── LocalDemoPolicy.sol    # Standalone demo policy (no LayerZero needed)
├── layerzero/                 # Cross-chain policy transport
│   └── contracts/
│       ├── HederaPolicySourceOApp.sol   # Hedera → commits & sends policy
│       ├── SepoliaPolicyMirrorOApp.sol  # Sepolia → receives & validates policy
│       ├── PolicyState.sol              # Shared policy validation logic
│       └── SentinelOApp.sol             # Base OApp with _payNative fix for Hedera
├── hedera/                    # Hedera-native DeFi action
│   └── contracts/
│       ├── HederaRiskExecutor.sol       # BNN-driven protective SaucerSwap trades
│       └── interfaces/ISaucerSwapV2.sol # SaucerSwap V2 router interface
├── ens/                       # ENSv2 model directory + Enhanced Access Control
│   ├── src/                       # Resolution, publication, infrastructure scripts
│   ├── scripts/                   # EAC execution scripts
│   ├── public/schemas/            # Model descriptor schemas (hosted on GitHub)
│   └── test/                      # Integration test suite
├── web/                       # Next.js demo application
│   └── app/
│       ├── demos/gate/            # Guarded swap demo (wallet connect → swap)
│       ├── demos/discovery/       # ENS model directory explorer
│       ├── demos/classifier/      # BNN risk classifier demo
│       ├── demos/chatbot/         # ByteChat on-chain transformer demo
│       ├── demos/agent/           # Autonomous agent demo
│       ├── demos/ledger/          # HCS audit ledger viewer
│       └── api/gate/              # Backend routes (faucet, context admission)
├── deployments/               # Live deployment manifests + verification evidence
├── scripts/                   # Deployment coordination + live-demo orchestration
└── docs/hackathon/            # Architecture specs, reviews, research
```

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
