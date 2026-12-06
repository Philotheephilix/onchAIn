# onchAIn -- Uniswap v4 Risk Guard Hook

A genuine Uniswap v4 `beforeSwap` hook that calls an on-chain neural network and **reverts toxic swaps before they execute**. The model is not on a server -- it is a Binary Neural Network (BNN) compiled directly into Solidity, so the gate never goes down and its verdict is reproducible by anyone.

> Repo: <https://github.com/Philotheephilix/onchAIn>
> Live demo: <https://getonchain.tech>
> ENS: `klarityy.eth` (Ethereum mainnet, ENSv2)
> Developer feedback: see [`FEEDBACK.md`](../FEEDBACK.md) in the repo root.

---

## What It Does

RiskGuardHook sits inside a live Uniswap v4 pool on Ethereum Sepolia. When a swap arrives, the hook:

1. Verifies the swap context (router identity, pool binding, direction, amounts, expiry, model/schema match).
2. Checks the live cross-chain risk policy (version, validity window, cutoff threshold, blocklist).
3. Calls `bnn.evaluate()` on the on-chain BNN -- a 192->256->96->1 network using XNOR + popcount integer math, no floats, fully deterministic.
4. If the risk score exceeds the policy cutoff, **reverts the entire swap** with a structured `RiskDenied(contextId, inputHash, modelHash, score, policyVersion)` error -- so even the rejection is an auditable, model-bound artifact.

Safe swaps pass through normally. The hook writes evaluation evidence on-chain for every allowed swap; denied swaps leave no durable log (the revert rolls back all state).

This is LP and toxic-flow protection made literal: an on-chain AI model vetoes dangerous swaps *inside the pool*, before any execution.

## Why the Model Being On-Chain Matters

The BNN that powers this hook is not an off-chain oracle or a server endpoint. It is a smart contract deployed at a known address whose weights anyone can read and whose inference anyone can reproduce. Because it uses only integer math (XNOR + SWAR popcount), it returns a **bit-identical answer on every EVM chain**. The same frozen model runs on Hedera (for the agent's own protective trades) and on Sepolia (for this hook), and identical input yields byte-identical output on both. There is no server to crash, no API key to expire, no oracle to desync, no inference endpoint to rate-limit.

## The Contract

**Start here** -- the core integration logic is in [`_beforeSwap`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L55-L80):

```
uniswap/src/RiskGuardHook.sol  lines 55-80
```

The function performs context checks, validates the risk policy, calls the on-chain BNN at L76 (`bnn.evaluate(c.words)`), and reverts with `RiskDenied` at L78 if the score exceeds the policy cutoff. Evidence is recorded at L79 only for allowed swaps.

### Key Source Files

| File | Role |
|---|---|
| [`RiskGuardHook.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol) | The v4 `beforeSwap` hook -- context verification, policy check, BNN inference, RiskDenied revert |
| [`GuardedSwapRouter.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/GuardedSwapRouter.sol) | Swap router that handles token transfers, context binding, and reentrancy protection |
| [`SentinelBNN.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/SentinelBNN.sol) | The on-chain BNN model (192->256->96->1, XNOR+popcount) |
| [`LocalDemoPolicy.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/LocalDemoPolicy.sol) | Risk policy contract (cutoff threshold, blocklist, version management) |
| [`ContextRegistry.sol`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/ContextRegistry.sol) | Swap context registration and consumption |

## Deployed Contracts (Ethereum Sepolia)

| Contract | Address |
|---|---|
| **RiskGuardHook** | [`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`](https://sepolia.etherscan.io/address/0x7752bFF2F2c30501fC0Ef53F1D36a10725518080) |
| **GuardedSwapRouter** | [`0x9b269bFea0517CF6576237943C03F53d36Dd1304`](https://sepolia.etherscan.io/address/0x9b269bFea0517CF6576237943C03F53d36Dd1304) |
| **PoolManager** | [`0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`](https://sepolia.etherscan.io/address/0xE03A1074c86CFeDd5C142C4F04F1a1536e203543) |
| **BNN (Sepolia)** | [`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`](https://sepolia.etherscan.io/address/0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67) |
| **BNN (Hedera, identical bytecode)** | [`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |

Frozen model hashes (identical on both chains, also published in ENS under `risk-bnn.klarityy.eth`):

- **modelHash**: `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`
- **schemaHash**: `0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693`
- **Runtime bytecode**: 2,239 bytes, identical on Sepolia and Hedera.

## Live Proof: Three Sepolia Swap Transactions

All three transactions hit the same pool, the same hook, and the same on-chain BNN. The only difference is the input context (simulating safe, risky, and borderline swaps).

| Outcome | Score | Tx Hash | Status |
|---|---|---|---|
| **Safe** (pass) | 304 | [`0x82d34b56...a7a096`](https://sepolia.etherscan.io/tx/0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096) | 1 (executed, tokens moved) |
| **Risk** (revert) | 888 | [`0x8c2ec9da...e982f42`](https://sepolia.etherscan.io/tx/0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42) | 0 (reverted `RiskDenied`) |
| **Defer** (revert) | 520 | [`0x039d818e...894ea0`](https://sepolia.etherscan.io/tx/0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0) | 0 (reverted `RiskDenied`) |

The `RiskDenied` error carries the contextId, input hash, model hash, score, and policy version -- so each rejection is itself a verifiable, model-bound artifact.

## How It Works (Step by Step)

```
Swapper -> GuardedSwapRouter -> PoolManager.unlock -> RiskGuardHook._beforeSwap
                                                        |
                                                        +-> verify context (router, pool, direction, amounts, expiry)
                                                        +-> check risk policy (version, validity, cutoff, blocklist)
                                                        +-> bnn.evaluate(words)  [on-chain BNN inference at L76]
                                                        |
                                                   score > cutoff?
                                                    /          \
                                                  YES           NO
                                                   |             |
                                            revert RiskDenied   record evidence,
                                            (L78, swap blocked) return ZERO_DELTA
                                                                (swap proceeds)
```

The GuardedSwapRouter binds a pre-registered context (containing the swap parameters and actor identity) before calling `PoolManager.unlock`. Inside the unlock callback, the PoolManager invokes the hook's `_beforeSwap`, which performs all checks and the BNN inference synchronously. If the swap is denied, the revert propagates back through the PoolManager and rolls back all state, including the context consumption -- so a denied swap leaves no trace.

## Architecture Context

This hook is one component of onchAIn, an autonomous DeFi risk-guardian agent. The same frozen BNN model that gates this Uniswap v4 pool on Sepolia also runs on Hedera, where the agent executes its own protective SaucerSwap trades. The model is discoverable via ENS (`risk-bnn.klarityy.eth` resolves to its contract address and frozen model hash on mainnet) and cross-chain risk policy is synchronized from Hedera to Sepolia over LayerZero. Every decision and cost is recorded on a hash-chained Hedera Consensus Service (HCS) audit ledger.

For the full system overview, see [`docs/hackathon/OVERVIEW.md`](../docs/hackathon/OVERVIEW.md).

## Verify It Yourself

1. Open the three Sepolia swap transactions above on Etherscan. Confirm: 1 success (status 1), 2 reverts (status 0).
2. Call the Sepolia BNN at `0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67` with any of the fixture inputs. Record the output.
3. Call the Hedera BNN at `0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5` with the same input. The output is byte-identical.
4. Resolve `risk-bnn.klarityy.eth` on mainnet. The `model-hash` record matches `0xc7c92cb7...feb001` -- the same hash the hook and the Hedera executor enforce on-chain. ENS, Uniswap, and Hedera all point at the same frozen brain.
