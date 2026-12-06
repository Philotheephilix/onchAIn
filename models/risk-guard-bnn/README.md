# risk-guard-bnn -- On-Chain Binary Neural Network

A real neural network compiled into a Solidity smart contract. The risk-guard BNN is a 192->256->96->1 Binary Neural Network that runs **entirely on-chain** using XNOR + popcount integer math -- no server, no API key, no oracle, no floats. Because every operation is exact integer arithmetic, the model returns a **bit-identical verdict on any EVM chain it is deployed to**. That determinism is not a side effect; it is the core design property that makes the whole onchAIn system possible.

The model classifies a transaction-risk vector as **Allow / Defer / Risk** and is the enforcement brain behind a Uniswap v4 `beforeSwap` hook on Sepolia and a protective-trade executor on Hedera. Both deployments carry identical 2,239-byte runtime bytecode, so anyone can independently verify that the two chains run the exact same model.

> Live demo: [getonchain.tech](https://getonchain.tech) | Repo: [github.com/Philotheephilix/onchAIn](https://github.com/Philotheephilix/onchAIn) | ENS: `klarityy.eth` (Ethereum mainnet, ENSv2)

## Deployed Instances (identical bytecode)

| Chain | Address | Explorer |
|---|---|---|
| Hedera testnet | `0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5` | [HashScan](https://hashscan.io/testnet/contract/0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5) |
| Ethereum Sepolia | `0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67` | [Etherscan](https://sepolia.etherscan.io/address/0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67) |

Both carry identical 2,239-byte runtime bytecode. The frozen model weights are packed into integer words at deploy time; the evaluator has no setters, no owner, and no upgrade path.

## Frozen Identities

```
modelHash    0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001
schemaHash   0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693
```

The `modelHash` is published on-chain, in the ENS model directory (resolvable at `risk-bnn.klarityy.eth`), and in the Uniswap hook's `RiskDenied` revert error -- so every component of the system points at the same frozen brain, and anyone can verify the binding.

## Why This Matters

Most "on-chain AI" is a server with a wallet: the model runs off-chain and you are asked to trust the output. This BNN inverts that. Because the intelligence itself lives in a contract:

- **Interruption-free.** There is no server to crash, no API key to expire, no inference endpoint to rate-limit. The model has the uptime of the chain it runs on.
- **Deterministic and reproducible.** The same 192-bit input produces the same score on Hedera, on Sepolia, on a local Anvil fork, forever. Any agent or human can call it and independently verify the verdict.
- **Bit-identical across chains.** The twin deployments prove this: feed the same bytes to both, get byte-identical raw returns. This is what makes it safe to gate DeFi on two different chains with one brain.

## Architecture

The network is a three-layer binary neural network:

- **Input:** 192 features packed into three `uint64` words (11 numeric fields quantized to binary bits).
- **Hidden 1:** 256 neurons. XNOR the input against 256 binary weight vectors, popcount each result.
- **Hidden 2:** 96 neurons. Same XNOR + popcount against the hidden-1 activations.
- **Output:** 1 neuron. Final popcount yields a raw score (0--1024); policy cutoffs map it to Allow / Defer / Risk.

All weights are hand-packed into integer words at construction time and stored in a STOP-prefixed data contract. Inference is `evaluate(uint64[3]) view returns (int32 margin, uint16 score)` -- a pure `eth_call`, zero gas cost to the caller.

## On-Chain Integrations

### Uniswap v4 Hook (Sepolia)

The [`RiskGuardHook._beforeSwap`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L55-L80) calls `bnn.evaluate()` at [L76](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L76) inside the swap path. If the score exceeds the policy cutoff, the hook reverts with `RiskDenied(contextId, inputHash, modelHash, score, policyVersion)` at [L78](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/uniswap/src/RiskGuardHook.sol#L78) -- so the rejection itself is an auditable, model-bound artifact. Three real Sepolia swap outcomes prove the gate works:

| Outcome | Score | Tx | Status |
|---|---|---|---|
| **Safe** | 304 | [`0x82d34b56...`](https://sepolia.etherscan.io/tx/0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096) | 1 (executed) |
| **Risk** | 888 | [`0x8c2ec9da...`](https://sepolia.etherscan.io/tx/0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42) | 0 (RiskDenied) |
| **Defer** | 520 | [`0x039d818e...`](https://sepolia.etherscan.io/tx/0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0) | 0 (RiskDenied) |

Hook: `0x7752bFF2F2c30501fC0Ef53F1D36a10725518080` | Router: `0x9b269bFea0517CF6576237943C03F53d36Dd1304` | PoolManager: `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`

### Hedera Risk Executor

The [`HederaRiskExecutor.executeProtectiveSwap`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/hedera/contracts/HederaRiskExecutor.sol#L220-L326) runs the same on-chain BNN, enforces the risk policy and spending caps, then routes a real protective trade through the SaucerSwap v2 router. Every decision, action result, and cost entry is written to HCS topic `0.0.11760170` as a SHA-256 hash-chained audit trail.

Executor: `0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd` | Protective trade tx: [`0x911971b6...`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c)

### ENS Model Directory

The BNN is registered as `risk-bnn.klarityy.eth` in the on-chain ENS model directory on Ethereum mainnet. Resolving its records returns the task, schema, frozen `modelHash`, and per-chain contract addresses -- so other agents and the [live web app](https://getonchain.tech) discover and route to this model purely by resolving ENS, with zero hard-coded addresses. The [`resolveModel`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) function in the web app reads all records from the mainnet Universal Resolver (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`).

### Cross-Chain Policy Sync (LayerZero)

Risk policy v1 was committed on Hedera and delivered to Sepolia over LayerZero V2 (forward delivery confirmed). Send tx: [`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b), GUID `0x9321cb0a059a18ff2496091258716de2645df0c5c11444d86daa8c30b4543d3d`. The Sepolia mirror received the policy (receive tx: [`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4)) and its `policyState()` returns `version=1` with matching model/schema hashes. Reverse delivery (Sepolia -> Hedera) is wired but not yet exercised.

## What's Here

- `contracts/` -- Solidity workspace (solc 0.8.30, viaIR, `bytecode_hash=none`):
  - `src/SentinelBNN.sol` -- frozen evaluator; constructor-set storage, no setters/owner/upgrade. `evaluate(uint64[3]) view returns (int32 margin, uint16 score)`.
  - `src/ContextRegistry.sol` -- admitted-context registry (paired adapter/venue bindings frozen in the constructor).
  - `src/bnn/{BinaryInference64,ModelStore}.sol` -- inference math + STOP-prefixed data contract.
  - `test/`, `scripts/`, `build/`, `results/` (proof evidence), `SPINE-REVIEW.md` (independent review: PASS).
- `model/` -- Python reference + exporter, frozen `model.json`, canonical `schema.json`, and fixtures.

## Verification

- **Exhaustive differential: 1,542 / 1,542 vectors PASS, 0 mismatches** (1,004 math + 538 semantic) -- Python against Solidity margin/score plus every hidden-layer trace. No sampling. `local-proof.json` (`complete:true`).
- **Two independent deployments produce byte-identical runtime** (different data-store pointers, same evaluator bytes/hash) -- the cross-chain determinism guarantee, proven locally and on testnet.
- 7/7 behavioral/registry/integrity tests; Python export 4/4; independent review PASS.
- Local gas: approximately 3.16M per `evaluate`; evaluator runtime 2,239 bytes, STOP data runtime 9,939 bytes.

## Honest-Scope Notes

- **Synthetic inputs only.** The model classifies quantized feature vectors from synthetic fixtures, not real-world transaction data. This is a verifiable-inference model, not a claim of real-world toxicity prediction.
- **Cost accounting, not revenue.** The HCS audit ledger records x402 input-cost entries, but the agent-to-agent earn loop (verdict pricing) is designed and not yet wired. There is no external-counterparty revenue.
- **LayerZero reverse path.** Sepolia -> Hedera evidence delivery is wired but not yet exercised; only forward (Hedera -> Sepolia) is confirmed.
