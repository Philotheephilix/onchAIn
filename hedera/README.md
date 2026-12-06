# Hedera: The Agent Decides and Acts On-Chain

> **Target prize: Smartest DeFi Agent ($7,000)**
> An AI agent that decides on and executes a real DeFi action on Hedera, with on-chain guardrails, an auditable decision trail, and no server in the inference path.

onchAIn's Hedera slice is the place where the agent's autonomy becomes concrete. The risk model is not an off-chain service returning a score over HTTP; it is a Binary Neural Network compiled directly into Solidity, deployed as a contract on Hedera testnet. When the agent sees danger, it runs the BNN on-chain, enforces a policy gate, and executes a real protective swap on SaucerSwap v2 through its own risk-executor contract. Every decision, action result, and cost entry is then written to a hash-chained Hedera Consensus Service (HCS) audit ledger that anyone can read on HashScan or the Mirror Node. The agent cannot be silenced, spoofed, or taken offline because its intelligence has the uptime of the chain it lives on.

## Architecture: Decide, Gate, Execute, Audit

The core loop is four steps, all on-chain:

1. **Decide.** The frozen BNN (`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`) runs XNOR + popcount integer inference on the observation context's feature words and returns a risk score. No floats, no nondeterminism, no oracle. The same model on Ethereum Sepolia (`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`) returns a byte-identical verdict from the same input, because the math is pure integer and both contracts carry identical 2,239-byte runtime bytecode.

2. **Gate.** The `HederaRiskExecutor` ([`executeProtectiveSwap`, L220-L326](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/hedera/contracts/HederaRiskExecutor.sol#L220-L326)) enforces guardrails before any tokens move:
   - The observation must score risky (>=552) or borderline (489-551); a safe observation (<=488) reverts `SafeObservation` and no trade happens.
   - The protective trade itself must score safe under the current policy cutoff, or it reverts `UnsafeTrade`.
   - Per-action and per-epoch spending caps are enforced on-chain. Exceeding either reverts.
   - The risk policy must be fresh, its version non-zero, and its model/schema hashes must match the deployed BNN, or the whole call reverts.
   - Actors and venues are checked against a blocklist.
   - Above-threshold trades require a one-time operator approval (digest-bound, single-use, expiring).

3. **Execute.** A bounded SaucerSwap v2 `exactInput` call routes the protective trade. The executor grants a scoped allowance, swaps, resets the allowance to zero, and verifies exact input/output deltas with custom errors. The swap recipient is hard-coded to `address(this)`, and there are no withdraw, multicall, or arbitrary-call entry points. Custody is bounded and auditable.

4. **Audit.** Every decision, action result, and cost entry is submitted to HCS topic `0.0.11760170` as a SHA-256 hash-chained record (`recordHash` / `prevRecordHash`). The chain is retrievable from the Hedera Mirror Node and has been independently verified well-formed. Cost entries use the x402 `input_cost` schema to record what the agent spent on external data, laying the foundation for a full revenue+cost ledger.

## Contracts

| Contract | Address (Hedera testnet) | Role |
|---|---|---|
| BNN (SentinelBNN) | `0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5` | On-chain risk model; `evaluate(words)` returns `(margin, score)` |
| HederaRiskExecutor | `0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd` | Policy-gated swap executor; the agent's "hands" |
| HCS audit topic | `0.0.11760170` | Hash-chained decision + cost ledger |

**Model identity (frozen, published on-chain and in ENS):**
- `modelHash`: `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`
- `schemaHash`: `0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693`

## Protective Trade Evidence

The agent executed a real protective SaucerSwap v2 trade on Hedera testnet:

**Transaction:** [`0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c`](https://hashscan.io/testnet/transaction/0x911971b669fdf8429fc7895019996d546bec28cb74ba606eefd3dce87adf350c)

This transaction demonstrates the full decide-gate-execute loop: the BNN scored the observation as risky, the policy gate passed, spending caps were within bounds, and the executor routed a bounded swap through SaucerSwap v2.

## HCS Audit Ledger

**Topic:** [`0.0.11760170`](https://hashscan.io/testnet/topic/0.0.11760170)

The ledger contains hash-chained records of three types:
- **Decision records** log the BNN verdict (score, margin, model hash, policy version) for each observation the agent evaluated.
- **Action records** log the protective trade result (amounts, route, tx hash).
- **Cost records** use the x402 `input_cost` schema to track what the agent paid for external data inputs.

Each record includes a `recordHash` and `prevRecordHash`, forming a tamper-evident chain. Pull the topic from the Mirror Node (`/api/v1/topics/0.0.11760170/messages`) to verify the chain independently.

## HTS Token Association

Hedera's HTS model requires an EVM contract to explicitly associate each token before it can hold or swap it. The executor handles this in a dedicated `associateRouteTokens` step (operator-only, paused-only, pre-execution-only) that calls the HTS precompile for each token on the route. Once the first trade executes, association is locked and cannot be re-run. This is a Hedera-specific requirement that EVM-native builders should be aware of.

## On-Chain Guardrails (Why "Smart," Not "Lucky")

The Smartest DeFi Agent prize asks for intelligence and usefulness, not profitability. onchAIn's guardrails are designed to make the agent's behavior bounded, auditable, and safe:

- **Policy-bound inference.** The executor will not act unless the policy is fresh, non-expired, and its model/schema hashes match the deployed BNN. A stale or mismatched policy reverts the entire call.
- **Spending caps.** Per-action and per-epoch caps are frozen at deployment and enforced on-chain. No setter can change them after construction.
- **Operator approval.** Trades above a configured threshold require a one-time, digest-bound, expiring approval from the operator. The digest binds the full action context (chain, observation, trade, amounts, policy version), so an approval cannot be replayed across actions or policy versions.
- **No escape hatches.** Route table, role addresses, and router are all immutable. The contract has no withdraw, no multicall, no arbitrary-call, and no upgrade path. The only mutable external entry points are `executeProtectiveSwap` (agent-only), `approveAction` (operator-only), `setPaused` (operator-only), and `associateRouteTokens` (operator-only, pre-execution-only).

## Honest Scope: What We Did Not Build

**We are not claiming the "Most Profitable Agent" prize.** The HCS audit ledger contains x402 `input_cost` entries that record what the agent spent on data, but the earn side of the economic loop (agent-to-agent verdict pricing) is designed and not yet wired. There is no external-counterparty revenue on HashScan. The cost ledger is the honest foundation for that loop, and we would rather judges trust the rest of this document than catch us inflating one line.

## Code Reference

The core integration point is `executeProtectiveSwap` in `HederaRiskExecutor.sol`:

[`hedera/contracts/HederaRiskExecutor.sol#L220-L326`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/hedera/contracts/HederaRiskExecutor.sol#L220-L326)

This single function encapsulates the full agent loop: load and validate both contexts, check the risk policy, run the BNN twice (observation must be risky, trade must be safe), enforce spending caps and operator approval, execute the bounded SaucerSwap v2 swap, verify exact token deltas, and emit the audit event. Every revert path is a named custom error, so failures are auditable, not silent.

**Repo:** [github.com/Philotheephilix/onchAIn](https://github.com/Philotheephilix/onchAIn) | **Live demo:** [getonchain.tech](https://getonchain.tech) | **ENS:** `klarityy.eth` (Ethereum mainnet)
