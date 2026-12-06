# Sentinel — Project Overview

> ENS name: `klarityy.eth` (registered on Ethereum mainnet via ENSv2).
> ETHGlobal "Agentic Markets". One coherent system, four prize tracks.

## What it is (one line)

An autonomous DeFi **risk-guardian agent** whose "brain" is a tiny neural network that runs **entirely on-chain** — no server, no API, no oracle — and vets trades **before** they execute.

## What it does (plain language)

Most on-chain "AI" lives on a server and you're asked to trust its output. Sentinel's risk model is a real binary neural network compiled into a smart contract, so **the intelligence itself is on-chain and anyone can verify it.** Because it's pure integer math, it gives a **bit-identical answer on any chain.**

Sentinel uses that one verifiable brain two ways:
1. **It protects a liquidity pool** — sitting inside a Uniswap v4 pool, it inspects each incoming swap and **blocks the toxic ones before they execute**.
2. **It protects its own book** — when it sees danger, it **makes its own defensive trade on Hedera**.

It has a public **name** (ENS), a tamper-evident **audit ledger** (Hedera), and a cost-accounting schema that tracks what the agent spends on inputs — laying the groundwork for a self-funding loop.

## Who does what (sponsor by sponsor)

| Sponsor | Its role in Sentinel | Prize targeted |
|---|---|---|
| **Uniswap** | The **enforcement point**. A Uniswap **v4 `beforeSwap` hook** (on Ethereum Sepolia) calls the on-chain model and **reverts** any swap flagged risky — "risk detection before execution," made literal. Framed as LP / toxic-flow protection. | Build with Uniswap |
| **Hedera** | The agent's **home and brain**. The *same* model runs here as the canonical twin; the agent **executes a real protective trade on SaucerSwap** (its own DeFi action); every decision and cost entry is written to an **HCS ledger** you can open on HashScan; the agent holds its Hedera account + identity. | Smartest DeFi Agent · Most Profitable Agent |
| **ENS** | The agent's **identity + a live model directory**. The `.eth` name is the **root of a subtree of on-chain models** — the risk BNN plus the decisioning transformers you deploy, each a **subname** whose records give its contract address on every chain, its task, schema and frozen model-hash. The app and other agents **discover and route to the right model purely by resolving ENS** (nothing hard-coded); **Enhanced Access Control** lets each model's own agent maintain its entry. | Best AI-agent ENSv2 integration |
| **LayerZero** *(supporting)* | Keeps the model's **risk policy in sync across chains** (Hedera → Sepolia) and mirrors verdicts back to the Hedera ledger. | (ties the story together) |
| **x402** *(supporting)* | The HCS audit schema includes `x402_input` entries that **record costs the agent incurs** for external data it consumes. The charge/earn loop (agent-to-agent verdict pricing) is designed but not yet wired. | (supports cost accounting) |

## ENS as a live model directory (the creative core)

`<name>.eth` isn't just a label — it's the **root of a model registry kept entirely in ENS**:

- **Each model is a subname** — `risk-bnn.<name>.eth`, plus the decisioning transformers you deploy (`<task>.<name>.eth`). The subtree *is* the directory; adding a model = adding a subname.
- **Each entry's records (resolved live)** give: the model's **contract address on each chain it's deployed to** (call it anywhere), its **task**, **input/output schema**, **frozen model-hash** (binds the name to the exact verified weights), and **version**.
- **Enhanced Access Control** delegates edit rights for *each model's own records* to that model's agent key — so the fleet self-registers and self-updates, with the root name never a bottleneck.
- **It's load-bearing, not cosmetic:** a decisioning request resolves ENS → finds the right model and where it lives on-chain → calls it. Upgrade or swap a model by editing its records; discover new ones by walking the subtree.

This hits the ENS prize's headline asks directly — *"manage your agent fleet as a subtree,"* Enhanced Access Control, and discoverability that obviously improves identity rather than decorating it.

## The one thing to understand about the architecture

- **Uniswap v4 is deployed on Sepolia as the chosen deployment target**, and a hook must decide *instantly, inside the swap* — it can't wait for another chain.
- So the model runs **on Sepolia (for the hook)** *and* **on Hedera (for the native action + as the canonical copy)**.
- Because the model is deterministic integer math, **both copies return the exact same verdict** — and proving that side-by-side is the centerpiece.

```
        the SAME on-chain model (bit-identical)
                 ┌───────────────┐
   Sepolia  ◀────┤  risk brain   ├────▶  Hedera
   v4 hook       └───────────────┘       native action
   blocks toxic swaps          makes protective SaucerSwap trade
        ▲                                    │
        └──── LayerZero syncs policy ◀────────┘
   ENS name resolves the whole thing live · HCS logs every decision
```

## How the demo goes (what the judges watch)

1. **The brain is real and on-chain.** Feed a transaction to the model; it returns a risk score — no server in the loop. Then run the *same* input through the copy on Hedera and the copy on Sepolia and show the **identical verdict**. *(This is the "wow": verifiable AI, provably the same across two chains.)*
2. **The gate (Uniswap).** A **malicious swap** hits the v4 pool on Sepolia → the `beforeSwap` hook calls the model → the swap **reverts**. A safe swap then **passes**. Same pool, real model, three outcomes (safe / defer / block) from real fixtures.
3. **The action (Hedera).** The agent **executes a protective trade on SaucerSwap** on Hedera — triggered by the deploy script, which calls the on-chain model and routes through the risk executor contract. The trade is real, the risk check is on-chain, but the trigger is script-driven (not an autonomous event loop).
4. **The memory (Hedera / HCS).** Open **HashScan**: every verdict and cost entry is on a tamper-evident HCS ledger.
5. **The directory (ENS).** Open the live app: it resolves the `.eth` **model directory** from chain — listing the deployed models, finding the risk model by its `task` record, and reading its Hedera + Sepolia addresses and schema. *Everything the demo just called was discovered through ENS — no hard-coded addresses anywhere.*
6. **Cross-chain policy sync.** Push a risk-policy update **Hedera → Sepolia over LayerZero** — policy v1 sent via LZ endpoint (tx [`0x77fc412b`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b)), DVN-verified delivery to Sepolia mirror.

**Punchline:** *one deterministic, server-less risk brain — provably identical across two chains — gating real DeFi on both, with a name of its own and an auditable on-chain ledger.*

## Build order (completed)

1. **The brain** — on-chain BNN + two-chain identical-verdict proof. Deployed on Sepolia and Hedera with matching bytecode hashes.
2. **The Uniswap hook** — pool + hook + guarded swap. Live on Sepolia with verified swap transactions.
3. **The Hedera action** — protective SaucerSwap trade + HCS audit ledger. Live on Hedera testnet.
4. **ENS** — `klarityy.eth` live-resolving model directory on mainnet ENSv2. Enhanced Access Control executed on mainnet: grant tx [`0x84058824`](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) → revoke tx [`0x27e27c48`](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7). *Note:* the `ens/src/` EAC library targets Sepolia (chainId 11155111); the web app's live resolution (`web/lib/ens-directory.js`) reads mainnet. These are separate code paths.
5. **LayerZero policy sync** — Hedera→Sepolia policy transport. Both OApps deployed and finalized (`setupReady=true`). Baseline policy v1 sent via LayerZero (tx `0x77fc412b`, GUID `0x9321cb0a`).
