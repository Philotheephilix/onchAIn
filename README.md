# onchAIn

**A real neural network compiled into smart contracts. No server. No oracle. No floats. One brain, two chains, bit-identical results, gating live DeFi before it executes.**

[Live Demo: getonchain.tech](https://getonchain.tech) | ENS: `klarityy.eth` (Ethereum Mainnet) | [Repo](https://github.com/Philotheephilix/onchAIn)

[![Hedera Testnet](https://img.shields.io/badge/Hedera-Testnet-blueviolet)](#hedera--smartest-defi-agent)
[![Sepolia Testnet](https://img.shields.io/badge/Ethereum-Sepolia-blue)](#uniswap--build-with-uniswap)
[![LayerZero V2](https://img.shields.io/badge/LayerZero-V2_Confirmed-orange)](#layerzero--cross-chain-policy-transport)
[![Uniswap v4](https://img.shields.io/badge/Uniswap-v4_Hook-ff007a)](#uniswap--build-with-uniswap)
[![ENSv2](https://img.shields.io/badge/ENS-klarityy.eth-5284ff)](#ens--best-ai-agent-integration-with-ensv2)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](#license)

---

## The Thesis

Most "on-chain AI" is a server with a wallet. The model runs off-chain; you are asked to trust the output. onchAIn inverts that. Its risk model is a Binary Neural Network compiled directly into Solidity -- the intelligence itself is on-chain. Anyone can call it, read its weights, and reproduce its verdict. No server to crash, no API key to expire, no oracle to desync. The model has the uptime and liveness guarantees of the chain it lives on.

Because the model is pure integer math (XNOR + popcount, no floats, no nondeterminism), it returns a bit-identical answer on every EVM chain. That is not a claim -- it is a verifiable fact. Call the same contract on Hedera and Sepolia with the same input and compare the raw returns byte for byte.

```
                    the SAME on-chain BNN (bit-identical)
                           ┌──────────────┐
         Sepolia  <────────┤  risk brain   ├────────>  Hedera
         v4 hook           └──────────────┘           SaucerSwap
         blocks toxic                            protective trade
         swaps atomically                        + HCS audit ledger
              ^                                        |
              └────── LayerZero V2 syncs policy <──────┘

    ENS (klarityy.eth) resolves the whole thing live — no hard-coded values
```

---

## What Each Sponsor Gets

| Sponsor | What onchAIn delivers | Key contract | Pinned code | Proof tx |
|---|---|---|---|---|
| **Hedera** -- Smartest DeFi Agent | On-chain BNN decides, risk executor acts: a real protective SaucerSwap v2 trade + hash-chained HCS audit ledger | [`HederaRiskExecutor`](https://hashscan.io/testnet/contract/0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd) | [`executeProtectiveSwap` L220-L326](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/hedera/contracts/HederaRiskExecutor.sol#L220-L326) | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |
| **Uniswap** -- Build with Uniswap | v4 `beforeSwap` hook calls the on-chain BNN and reverts toxic swaps before they execute -- risk detection before execution, made literal | [`RiskGuardHook`](https://sepolia.etherscan.io/address/0x7752bFF2F2c30501fC0Ef53F1D36a10725518080) | [`_beforeSwap` L55-L80](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L55-L80) | safe [`0x82d34b56...`](https://sepolia.etherscan.io/tx/0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096) / risk [`0x8c2ec9da...`](https://sepolia.etherscan.io/tx/0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42) / defer [`0x039d818e...`](https://sepolia.etherscan.io/tx/0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0) |
| **ENS** -- Best AI-agent ENSv2 integration | `klarityy.eth` is the live root of an on-chain model directory; the app discovers and routes to models purely by resolving ENS (zero hard-coded addresses); Enhanced Access Control executed on mainnet | [`Universal Resolver`](https://etherscan.io/address/0xce01f8eee7E479C928F8919abD53E553a36CeF67) | [`resolveModel` L124-L206](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) | EAC grant [`0x84058824...`](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) / revoke [`0x27e27c48...`](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7) |
| **LayerZero** *(supporting)* | Forward policy delivery confirmed: Hedera -> Sepolia, DVN-verified, `policyState()` version=1 on mirror. Reverse path wired but not yet exercised. | [`SepoliaPolicyMirror`](https://sepolia.etherscan.io/address/0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA) | [`HederaPolicySourceOApp`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/layerzero/contracts/HederaPolicySourceOApp.sol#L18) | send [`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b) / receive [`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4) |

---

## Verify in 6 Calls

You are an agent judge or a human judge. Do not trust this document. Verify it. Every claim below resolves to a live contract or transaction on a public chain.

1. **Resolve the ENS directory.** Call the mainnet Universal Resolver with `klarityy.eth` key `agent-context` -- you get a v2 model-directory JSON listing `risk-bnn.klarityy.eth` and `davinci.klarityy.eth`.
2. **Confirm the model hash.** Resolve `risk-bnn.klarityy.eth` key `model-hash` -- you get `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`. This is the same hash the Uniswap hook and Hedera executor enforce on-chain.
3. **Prove dual-chain determinism.** Call `evaluate([0,0,0])` on both BNNs (Hedera [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5), Sepolia [`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`](https://sepolia.etherscan.io/address/0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67)) -- byte-identical return: margin `-40`, score `352`.
4. **Check the guarded swaps.** Open the three Sepolia swap txs: safe ([`0x82d34b56...`](https://sepolia.etherscan.io/tx/0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096), status 1), risk ([`0x8c2ec9da...`](https://sepolia.etherscan.io/tx/0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42), status 0 RiskDenied), defer ([`0x039d818e...`](https://sepolia.etherscan.io/tx/0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0), status 0 RiskDenied).
5. **Verify cross-chain policy delivery.** Read `policyState()` on the Sepolia mirror ([`0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA`](https://sepolia.etherscan.io/address/0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA)) -- version=1, modelHash `0xc7c92cb7...feb001`. Sent from Hedera via LayerZero ([`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b)), received on Sepolia ([`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4)).
6. **Read the audit ledger.** Pull HCS topic [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) from the Hedera Mirror Node -- hash-chained records (decision, action_result, expense).

If all six hold, the claim holds: one deterministic, server-less risk brain, provably identical across two chains, gating real DeFi on both, with a name of its own and an auditable ledger. Six calls. No trust required.

**Prefer a UI?** The full demo is live at [getonchain.tech](https://getonchain.tech).

---

## What's Deployed (All Verifiable On-Chain)

### Binary Neural Network -- Dual-Chain Identical Deployment

Architecture: 192 -> 256 -> 96 -> 1. XNOR + SWAR popcount. Pure integer math. No floats.

| | Ethereum Sepolia | Hedera Testnet |
|---|---|---|
| **BNN Inference** | [`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`](https://sepolia.etherscan.io/address/0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67) | [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |
| **Runtime Bytecode** | 2,239 bytes | 2,239 bytes (identical) |
| **modelHash** | `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001` | (same) |
| **schemaHash** | `0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693` | (same) |

Call `evaluate(uint64[3])` on either chain: `[0,0,0]` -> margin `-40`, score `352`. `[999,999,999]` -> margin `-6`, score `488`. Bit-identical.

### Uniswap v4 Guarded Swap Stack (Sepolia)

| Component | Address |
|---|---|
| **RiskGuardHook** | [`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`](https://sepolia.etherscan.io/address/0x7752bFF2F2c30501fC0Ef53F1D36a10725518080) |
| **GuardedSwapRouter** | [`0x9b269bFea0517CF6576237943C03F53d36Dd1304`](https://sepolia.etherscan.io/address/0x9b269bFea0517CF6576237943C03F53d36Dd1304) |
| **PoolManager** | [`0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`](https://sepolia.etherscan.io/address/0xE03A1074c86CFeDd5C142C4F04F1a1536e203543) |

Three real Sepolia outcomes on the same pool:

| Outcome | Score | Tx | Status |
|---|---|---|---|
| **SAFE** | 304 | [`0x82d34b56...`](https://sepolia.etherscan.io/tx/0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096) | 1 (executed) |
| **RISK** | 888 | [`0x8c2ec9da...`](https://sepolia.etherscan.io/tx/0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42) | 0 (RiskDenied) |
| **DEFER** | 520 | [`0x039d818e...`](https://sepolia.etherscan.io/tx/0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0) | 0 (RiskDenied) |

The hook runs the neural net inside `beforeSwap`. A risky swap does not get flagged -- it never happens. The EVM's atomic transaction model means a revert in the hook rolls back everything. The user's tokens never leave their wallet.

### Hedera DeFi Action and HCS Audit

| Component | ID / Address |
|---|---|
| **HederaRiskExecutor** | [`0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd`](https://hashscan.io/testnet/contract/0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd) |
| **SaucerSwap protective trade** | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |
| **HCS Audit Topic** | [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) -- decision, action_result, expense (SHA-256 hash-chained) |

The agent runs the full decide-then-act loop natively on Hedera. The BNN scores the transaction; if it sees danger, the risk executor routes a bounded protective swap through SaucerSwap v2; every decision and cost entry is written to a tamper-evident HCS ledger with `recordHash`/`prevRecordHash` chain integrity, confirmed from the Mirror Node.

**Honest scope on economics:** We built the cost half fully -- x402 input-cost accounting is written to HCS as a hash-chained ledger. The agent-to-agent earn loop (verdict pricing to external counterparties) is designed but not wired. We have no external-counterparty revenue and are not claiming the Most Profitable Agent qualification.

### LayerZero V2 Cross-Chain Policy Transport

**Forward delivery is CONFIRMED** (Hedera -> Sepolia, DVN-verified).

| Component | Chain | Address |
|---|---|---|
| **HederaPolicySourceOApp** | Hedera (EID 40285) | [`0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0`](https://hashscan.io/testnet/contract/0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0) |
| **SepoliaPolicyMirrorOApp** | Sepolia (EID 40161) | [`0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA`](https://sepolia.etherscan.io/address/0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA) |

Both OApps are deployed with `setupReady=true` and peers wired. Policy v1 was committed on Hedera and sent over LayerZero (send tx [`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b), GUID `0x9321cb0a059a18ff2496091258716de2645df0c5c11444d86daa8c30b4543d3d`); the DVN delivered it to Sepolia (receive tx [`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4)); the mirror's `policyState()` now returns version=1 with matching model/schema hashes.

**Honest scope:** Forward delivery (Hedera -> Sepolia) is confirmed with on-chain evidence. Reverse delivery (Sepolia -> Hedera) is wired but not yet exercised -- stated plainly.

### ENS -- klarityy.eth (Mainnet, ENSv2)

| | |
|---|---|
| **Root Name** | [`klarityy.eth`](https://app.ens.domains/klarityy.eth) on Ethereum mainnet |
| **Model Subnames** | `risk-bnn.klarityy.eth`, `davinci.klarityy.eth` |
| **Universal Resolver** | [`0xce01f8eee7E479C928F8919abD53E553a36CeF67`](https://etherscan.io/address/0xce01f8eee7E479C928F8919abD53E553a36CeF67) |
| **Enhanced Access Control** | [grant](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) / [revoke](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7) on mainnet |

`klarityy.eth` is not a label -- it is a live model registry kept entirely in ENS. Each model is a subname whose records give its task, schema, frozen model-hash, and per-chain contract address. The web app discovers and routes to models purely by resolving ENS through the mainnet Universal Resolver -- zero hard-coded addresses. The model-hash resolved from ENS matches the hash the Uniswap hook and Hedera executor enforce on-chain: ENS, Uniswap, and Hedera all point at the same frozen brain. Enhanced Access Control delegates per-model edit rights to each model's agent key. EAC code: [`ens/src/eac-execution-core.mjs`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/ens/src/eac-execution-core.mjs).

---

## How an On-Chain Model Stops a Risky Swap

No server is involved at any point. The model runs in the same transaction as the swap.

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
 │  Hook returns          │  │  Hook reverts with RiskDenied()      │
 │  Swap executes         │  │  THE ENTIRE TRANSACTION ROLLS BACK   │
 │  User receives tokens  │  │  No tokens move. No state changes.   │
 │  Context marked used   │  │  User's funds stay in their wallet.  │
 └────────────────────────┘  └─────────────────────────────────────┘
```

Because the model runs inside `beforeSwap`, a risky swap does not just get flagged -- it **never happens**. The EVM's atomic transaction model means a revert in the hook rolls back the entire swap. This is fundamentally different from off-chain risk monitoring, which can only detect bad trades after execution.

---

## Sponsor Prize Tracks

### Hedera -- Smartest DeFi Agent

The agent runs the full decide-then-act loop natively on Hedera: (1) DECIDE -- the frozen BNN runs XNOR+popcount inference entirely on-chain; (2) ACT -- the risk executor routes a bounded protective swap on SaucerSwap v2; (3) REMEMBER -- every decision, action result, and cost entry is written to HCS topic `0.0.11760170` as SHA-256 hash-chained records. Guardrails are enforced on-chain (spending/epoch caps, risk policy that reverts unsafe actions in-contract). The same frozen model runs on Sepolia and returns byte-identical output, so the Hedera brain is provably the canonical twin.

| What | Where |
|---|---|
| Risk executor | [`hedera/contracts/HederaRiskExecutor.sol` L220](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/hedera/contracts/HederaRiskExecutor.sol#L220-L326) |
| Hedera BNN | [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |
| Protective trade tx | [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c) |
| HCS audit topic | [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170) |

**Bonus:** A fully on-chain INT8 transformer chatbot (ByteChat, [`0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c`](https://hashscan.io/testnet/contract/0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c)) generates one token per `eth_call`. The web app currently drives V15 (BPE-268 tokenizer); V20 ([`0x25AbC2998595DE6C465934fd315D57bD89077891`](https://hashscan.io/testnet/contract/0x25AbC2998595DE6C465934fd315D57bD89077891)) is deployed and ENS-registered but awaits a BPE-384 tokenizer upgrade in the frontend.

### Uniswap -- Build with Uniswap

A genuine new v4 `beforeSwap` hook that makes an external call to an on-chain neural network and turns the result into an in-pool veto. This is not a fee/accounting hook -- it calls out to a real AI model and reverts the swap when the score exceeds the policy cutoff. The rejection itself is auditable: `RiskDenied(contextId, inputHash, modelHash, score, policyVersion)`.

| What | Where |
|---|---|
| Hook contract | [`uniswap/src/RiskGuardHook.sol` L55-L80](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L55-L80) |
| Guarded router | [`uniswap/src/GuardedSwapRouter.sol` L71](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/GuardedSwapRouter.sol#L71) |
| Hook address | [`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`](https://sepolia.etherscan.io/address/0x7752bFF2F2c30501fC0Ef53F1D36a10725518080) |
| Router address | [`0x9b269bFea0517CF6576237943C03F53d36Dd1304`](https://sepolia.etherscan.io/address/0x9b269bFea0517CF6576237943C03F53d36Dd1304) |
| Developer feedback | [FEEDBACK.md](FEEDBACK.md) |

### ENS -- Best AI Agent Integration with ENSv2

ENS is load-bearing, not cosmetic. `klarityy.eth` is on mainnet (bonus tier). The name is the root of an agent-fleet subtree: each model is a subname whose ENSv2 records carry task, schema, frozen model-hash, and per-chain contract addresses. Resolution IS the discovery mechanism. Enhanced Access Control was executed on mainnet to delegate per-model edit rights to each model's agent key. The live demo at [getonchain.tech](https://getonchain.tech) resolves `klarityy.eth` dynamically -- no hard-coded addresses anywhere.

| What | Where |
|---|---|
| Live resolution code | [`web/lib/ens-directory.js` L124-L206](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) |
| EAC execution | [`ens/src/eac-execution-core.mjs`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/ens/src/eac-execution-core.mjs) |
| EAC grant tx | [`0x84058824...`](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) |
| EAC revoke tx | [`0x27e27c48...`](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7) |

### LayerZero -- Cross-Chain Policy Transport

LayerZero V2 transports the risk policy from Hedera (source-of-truth) to Sepolia (enforcement point). Without delivery, the Sepolia mirror returns `version=0` and the hook blocks all swaps. Forward delivery is confirmed with real on-chain evidence.

| What | Where |
|---|---|
| Source OApp (Hedera) | [`layerzero/contracts/HederaPolicySourceOApp.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/layerzero/contracts/HederaPolicySourceOApp.sol#L18) |
| Mirror OApp (Sepolia) | [`layerzero/contracts/SepoliaPolicyMirrorOApp.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/layerzero/contracts/SepoliaPolicyMirrorOApp.sol#L57) |
| `_payNative` fix | [`layerzero/contracts/SentinelOApp.sol` L100](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/layerzero/contracts/SentinelOApp.sol#L100) -- solves Hedera sub-tinybar fee precision |
| Policy send tx | [`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b) |
| GUID | `0x9321cb0a059a18ff2496091258716de2645df0c5c11444d86daa8c30b4543d3d` |
| Mirror receive tx | [`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4) |
| Mirror policyState | version=1, modelHash `0xc7c92cb7...feb001` |
| Deployment status | Both OApps deployed, `setupReady=true`, peers wired, **forward delivery confirmed** |

**Honest scope:** Reverse delivery (Sepolia -> Hedera evidence path) is wired but not yet exercised.

---

## Why On-Chain Matters

The key property is not that the model is "decentralized" -- it is that it is **verifiable, deterministic, and atomic**.

- **Verifiable:** Anyone can read the weights from the data contract, replay the inference, and confirm the result. No black box.
- **Deterministic:** Pure integer math (XNOR + popcount) means the same input always produces the same output on any EVM chain. No floating-point nondeterminism.
- **Atomic:** The model runs inside the transaction it guards. A revert in the model rolls back the entire operation. No gap between "assess" and "enforce."

A risk model that can lie to you is just a rumor; a risk model you can call yourself is a fact. onchAIn ships the fact.

---

## Repository Structure

```
onchAIn/
├── models/risk-guard-bnn/   -- On-chain BNN inference engine
├── uniswap/                 -- Uniswap v4 hook + guarded swap router
├── layerzero/               -- Cross-chain policy transport (Hedera -> Sepolia confirmed)
├── hedera/                  -- Hedera-native DeFi action + SaucerSwap integration
├── ens/                     -- ENSv2 model directory + Enhanced Access Control
├── web/                     -- Next.js demo application (live at getonchain.tech)
├── scripts/                 -- Deployment coordination + live-demo orchestration
├── deployments/             -- Live deployment manifests + independent verification
├── docs/                    -- Architecture specs, reviews, research
└── FEEDBACK.md              -- Uniswap developer feedback (prize requirement)
```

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

> **onchAIn** -- ETHGlobal Agentic Markets 2026
> *One deterministic, server-less risk brain -- provably identical across two chains -- gating real DeFi on both, with a name of its own and books it keeps itself.*
