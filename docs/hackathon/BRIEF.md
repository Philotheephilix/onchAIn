# BRIEF — Agentic Markets Hackathon ("Sentinel" risk-guardian agent)

> Single source of truth for all workflow agents. Read this fully before producing your artifact.
> Event: ETHGlobal "Agentic Markets" (judged ~Dec 2026). Targeted sponsors: Hedera, Uniswap, ENS.

## 0. One-paragraph concept

An autonomous DeFi **risk-guardian agent ("Sentinel")** built on a **deterministic, integer-only binary neural net (BNN)** that runs FULLY ON-CHAIN (no server, no floats, no oracle) and classifies transaction risk, vetting swaps BEFORE execution. Because the BNN is pure integer XNOR + popcount, it produces **bit-identical output on Hedera and any EVM chain** — the same verified model lives on both, synced by LayerZero. The agent gates a Uniswap v4 swap on Ethereum Sepolia AND executes its own protective DeFi action on Hedera, carries a verifiable decision + cost/revenue ledger on Hedera HCS, and has an ENS identity (`sentinel.eth`) that a live dapp resolves entirely from chain.

## 1. The base we already have (repo: evm-risk-guard)

- `riskguard/features.py` — encodes a transaction into a **192-dim bipolar feature vector**: 11 numeric fields × 16 power-of-two thresholds (176 bits) + 16 one-hot token-pair bits. Fields: account_age_days, tx_amount_usd, historical_avg_usd, tx_count_24h, tx_count_30d, historical_total_usd_24h, balance_usd_before, unique_recipients_30d, recipient_age_days, prior_pair_count_30d, minutes_since_last_tx. Thresholds = 2^k, k=0..15.
- `riskguard/inference.py` — **integer-only BNN inference**: packs bipolar features into 64-bit words, XNOR against bipolar weight rows, SWAR popcount, shifts/masks/adds/compares. No float, no multiply. This is the model to port to Solidity.
- `smollm-onchain/contracts/` — existing **INT8 transformer Solidity contracts** (ByteChat V19–V21, Int8TokenTransformer) that already do genuine on-chain integer inference, including **data-contract chunking** for large weight payloads and Yul dot-products. These are the PROVEN PATTERN for porting integer ML to Solidity; the BNN (XNOR+popcount) is simpler and cheaper than these.
- `smollm-onchain/hedera-deploy/` and `hedera-testnet/` — existing ethers/Hashio deploy + tx helper scripts (reference for Hedera deployment).

## 2. Scope decision (user-chosen, 2026-12-05) — "Core 3 + wire Most Profitable on testnet"

Make **Hedera Smartest DeFi + Uniswap + ENS** rock-solid; **wire Hedera Most Profitable on testnet as a bonus**. The demo must NEVER depend on real revenue. Testnet throughout (mainnet only as stretch bonus for ENS/Most-Profitable).

## 3. Architecture to design against — "Approach 1+"

- **Uniswap v4 `beforeSwap` hook on Ethereum Sepolia** calls the BNN (ported to Solidity) → atomically ALLOW or REVERT the swap. Frame as **LP/toxic-flow protection, NOT censorship.**
- **The SAME BNN deployed on Hedera testnet**, and the agent **executes a native risk-gated swap on SaucerSwap (Hedera testnet)** driven by the BNN verdict — "guardian sees danger → guardian protects the book." THIS IS REQUIRED (see §5 disqualifier).
- **Centerpiece "wow":** feed the same input to the same BNN contract on both chains → show the **bit-identical verdict side-by-side** (determinism proof). Server-less, float-free, no oracle.
- **LayerZero V2 (load-bearing):** Hedera is policy source-of-truth; LZ syncs risk policy/blocklist Hedera→Sepolia and mirrors verdicts to Hedera HCS.
- **Hedera:** HCS-10/11 agent identity + HCS audit/cost ledger (viewable on HashScan). Add **ERC-8004 or HCS-14 explicitly** (named criterion; HCS-11 does NOT substitute).
- **ENS `sentinel.eth`:** live dapp resolving ENTIRELY from chain, **NO hard-coded values**, with a working live link (video alone won't qualify). ENSIP-26 (agent-context + agent-endpoint[mcp]), ENSIP-28 (name-owned-accounts listing the Sepolia + Hedera wallets with signed consent), ENSIP-31 (payment-preference incl. Hedera). Fleet subnames. Enhanced Access Control optional (verify deployable first; if not, drop it).
- **x402 / Blocky402** earn+spend ledger (bonus only). Revenue MUST come from non-builder counterparties — self-payment = DQ. Never present simulated revenue as real.

### The four deliverable-gated "money items" (protect above all)
1. Dual-chain identical BNN + determinism proof harness.
2. Uniswap v4 hook → BNN → atomic revert, + FEEDBACK.md + Uniswap Developer Feedback Form + README pointing to exact contracts/lines.
3. Native Hedera DeFi action (SaucerSwap swap via the BNN) + HCS spend-limit/human-approval guardrail.
4. ENS live resolution with no hard-coded values + working live link.

## 4. Sponsor requirements (criteria from user's pasted prize text)

### Hedera "Smartest DeFi Agent" $7k
HARD: an AI agent that **decides on and executes ≥1 DeFi action on Hedera testnet/mainnet** (trade, order, deposit, repayment, vote). Judged on smart & useful (NOT profit).
BONUS: reacts to live data (oracle/news/onchain events); guardrails (spend limits / human approval for large moves); decision audit trail on HCS; multiple agents coordinating/competing; pays for own data via x402; on-chain identity via ERC-8004 or HCS-14.

### Hedera "Most Profitable Agent" $7k (BONUS target)
HARD: agent with its OWN Hedera account that both earns AND spends; ≥1 payment received for work done AND ≥1 of its own inputs paid; revenue+cost ledger viewable on HashScan; **revenue must come from counterparties OTHER than the builder (payments from your own wallets do not count).**
BONUS: mainnet real revenue; earning from other teams' agents; ledger on HCS; discoverable via UCP or a directory; identity via ERC-8004/HCS-14.

### Uniswap "Build with Uniswap" $3k (3× $1k)
HARD: public GitHub repo, open-source; a **FEEDBACK.md** file; completed **Uniswap Developer Feedback Form** (developers.uniswap.org/hackathon-feedback) linking the FEEDBACK.md; **README clearly pointing to the relevant contracts and lines of code**. Integrate any Uniswap stack component (a v4 hook qualifies).

### ENS "Best Integration of AI Agents with ENSv2" $5k (1st $2k / 2nd $1.5k / 3rd $1k / 4th $500)
HARD: ENS must OBVIOUSLY improve the agent's identity/discoverability (not cosmetic); names registered on Sepolia or Mainnet and RESOLVE (bonus Mainnet); demo FUNCTIONAL with **NO hard-coded values**; submit a **working LIVE DEMO link** (video alone will NOT qualify). ENSIPs 25/26/28/31; ENSv2 Enhanced Access Control; fleet subnames.

## 5. Judge findings that MUST be honored (3 independent Fable judges, converged)

- **DISQUALIFIER FIX (Smartest DeFi):** gating a Sepolia swap is NOT a DeFi action on Hedera. The agent MUST execute a real DeFi action ON Hedera (SaucerSwap swap via BNN). Non-negotiable.
- **SELF-PAYMENT TRAP (Most Profitable):** payer addresses on HashScan must provably NOT be the builder's. Target other teams' agents paying via x402. Never fake revenue.
- **ENS "no hard-coded values":** the live dapp must resolve `sentinel.eth` dynamically via the Universal Resolver and act on a resolved value. Never hardcode resolver/registry addresses.
- **Uniswap admin DQ-traps:** FEEDBACK.md + feedback form + README line-pointers are mandatory, not optional.
- **Identity:** add ERC-8004 OR HCS-14 explicitly (named criterion).
- **LayerZero must be load-bearing**, not decorative (policy/blocklist sync + verdict mirror).
- **Win-probability ranking:** ENS ≥ Hedera Smartest DeFi > Uniswap (highest ceiling) > Hedera Most Profitable (bonus).

## 6. Verified infrastructure (use these exact values)

- **LayerZero V2 on Hedera testnet:** EID `40285`, EndpointV2 `0xbD672D1562Dd32C23B563C989d8140122483631d`. Mainnet EID `30316`.
- **SaucerSwap (Hedera testnet):** V2 SwapRouter `0.0.1414040`, V1 router `0.0.19264`.
- **Uniswap v4 PoolManager:** Ethereum Sepolia `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`; Unichain Sepolia `0x00b036b58a818b1bc34d502d3fe730db729e62ac`. BaseHook from `@openzeppelin/uniswap-hooks`; `BEFORE_SWAP_FLAG = 1<<7`; use HookMiner + `uniswapfoundation/v4-template`. A hook CAN revert to block a swap; hooks run SYNCHRONOUSLY (no cross-chain round-trip mid-swap).
- **Hedera EVM testnet:** chain id `296`, RPC `https://testnet.hashio.io/api`, 10M gas/tx, 24KB contract-bytecode limit, **HBAR = 8 decimals** (not 18), broken opcodes (BLOCKHASH/COINBASE/PREVRANDAO return 0; SELFDESTRUCT reverts). Explorer `https://hashscan.io/testnet`. Faucet `portal.hedera.com`.
- **HCS:** `@hashgraph/sdk` (or `@hiero-ledger/sdk`); TopicCreateTransaction / TopicMessageSubmitTransaction; view at `https://hashscan.io/testnet/topic/<id>`. `hedera-agent-kit-js` wraps agent ops.
- **ENSv2 on Sepolia:** use Universal Resolver (viem does this by default) — never hardcode resolver addresses. `ens-cli` is experimental. ENSIP-26 keys: `agent-context`, `agent-endpoint[mcp]`, `agent-endpoint[a2a]`, `agent-endpoint[web]`. ENSIP-31 key: `payment-preference` (ERC-7930 encoded). ENSIP-28: `accounts[<chain-id>]` + signed EIP-712 consent.
- **x402 Hedera:** Blocky402 facilitator testnet `https://api.testnet.blocky402.com` (no API key); `@x402/hedera`; network id `hedera:testnet`; HBAR asset id `0.0.0`.

**Verification gap:** ETHGlobal 403-blocks bots, so prize criteria come from the user's pasted text. Flag that the live prize page / Discord should be re-checked before submission. Flag any infra you still cannot confirm live on testnet (x402/Blocky402 maturity, ERC-8004/HCS-14 deployment) as build risk.

## 7. Demo narrative (the target the docs build toward)

Open `sentinel.eth` (live, resolves identity + payment prefs dynamically, no hard-coded values) → a malicious swap hits the Uniswap v4 pool on Sepolia; the hook calls the on-chain BNN and atomically REVERTS it; a safe swap passes → flip to Hedera, feed the same input to the same BNN, show the bit-identical verdict, then the agent executes a protective SaucerSwap trade on Hedera → push a blocklist update Hedera→Sepolia over LayerZero and mirror the verdict to HCS → open HashScan for the audit + cost/revenue ledger. Punchline: one deterministic, server-less risk brain, provably identical across two chains, gating real DeFi on both.
