# web -- getonchain.tech

The onchAIn product site, live at **[getonchain.tech](https://getonchain.tech)**. onchAIn lets developers run their own models on-chain: upload a model, compile it to integer-only contract code, register it under ENS, and serve inference any chain can verify, with every decision written to a Hedera audit log.

Self-serve upload is **coming soon**. The home page presents it that way and collects interest through a MongoDB-backed waitlist (see [`docs/waitlist-plan.md`](../docs/waitlist-plan.md)). Everything the upload flow builds on already runs in the live examples below.

onchAIn was announced as an ETHGlobal Agentic Markets 2026 finalist; the home page embeds the closing-ceremony moment. The wording lives in [`lib/site.js`](lib/site.js).

> Repo: [github.com/Philotheephilix/onchAIn](https://github.com/Philotheephilix/onchAIn) | ENS: `klarityy.eth` (Ethereum mainnet, ENSv2)

## Home page

Hero, developer flow (`components/BuildFlow.jsx`), ETHGlobal recognition video (`components/Recognition.jsx`), reference models live today, how inference works, guardrails and scope, waitlist (`components/Waitlist.jsx` + `app/api/waitlist/route.js`), FAQ.

## Live examples (`/demos`)

Reference models running on onchAIn today. Each page calls real contracts on-chain.

### Davinci AI (`/demos/chatbot`)

An on-chain INT8 transformer generates text entirely inside a Solidity contract on Hedera testnet -- one token per `eth_call`. The page sends a prompt to the ByteChat V15 contract (`0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c`), streams tokens back one at a time, and renders the reply as it arrives. Each token is the output of a full forward pass (attention + feedforward + argmax) running in pure integer math on the EVM. No server, no API, no GPU in the loop.

The webapp currently drives V15 with a BPE-268 tokenizer. V20 (`0x25AbC2998595DE6C465934fd315D57bD89077891`) is deployed and ENS-registered but awaits a BPE-384 tokenizer upgrade in the frontend.

### BNN Risk Classifier (`/demos/classifier`)

Determinism proof for the risk-guard Binary Neural Network. The page runs the same XNOR + popcount inference on the Hedera BNN (`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`) and the Sepolia BNN (`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`) with the same input bytes, then displays both raw returns side by side to show they are byte-identical. Three fixture inputs (safe / borderline / risky) are provided, plus a custom-input mode. This is the visual proof of the core thesis: one deterministic model, same verdict on every chain.

### Guarded Swap (`/demos/gate`)

A live Uniswap v4 `beforeSwap` hook demo on Sepolia. The page connects a wallet, runs a swap through the BNN-gated pool, and shows whether the hook allowed or reverted the transaction. Three real Sepolia swap outcomes are demonstrated: safe (score 304, executed), risk (score 888, RiskDenied revert), and defer (score 520, RiskDenied revert). The hook (`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`) calls the on-chain BNN at swap time and reverts with a structured `RiskDenied` error carrying the model-hash and score when the verdict exceeds the policy cutoff.

The page also demonstrates the Hedera side: the risk executor (`0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd`) runs the same on-chain BNN and routes a protective SaucerSwap v2 trade.

### ENS Discovery (`/demos/discovery`)

The ENS model directory, resolved live from Ethereum mainnet. The page calls the Universal Resolver (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`) to resolve `klarityy.eth`, reads the `agent-context` JSON (a v2 model-directory listing two models), then resolves each model subname (`risk-bnn.klarityy.eth`, `davinci.klarityy.eth`) to retrieve its task, schema, frozen model-hash, version, and per-chain contract addresses. The resolution flow is animated step by step so you can watch the ENS records being read from chain in real time.

This page proves the ENS integration is load-bearing: the app does not know the model addresses ahead of time -- it discovers them by resolving ENS, then uses those addresses to call inference. The [`resolveModel`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) function handles the full resolution pipeline.

### HCS Audit Ledger (`/demos/ledger`)

A live feed of the agent's Hedera Consensus Service audit trail. The page reads HCS topic `0.0.11760170` from the Hedera Mirror Node and displays every decision, action result, and cost entry as a scrolling ledger. Each record is SHA-256 hash-chained (`recordHash` / `prevRecordHash`), so tampering with any entry breaks the chain. Records include decision verdicts, protective-trade receipts, and x402 input-cost accounting entries.

### Agent Simulation (`/demos/agent`)

A step-by-step walkthrough of the agent's decide-then-act loop: observe a market signal, run the on-chain BNN risk check, enforce guardrails (spending caps, allowlisted routes, nonce checks), and execute a protective trade. The page visualizes each stage of the pipeline so you can follow the agent's reasoning from observation through execution.

## ENS Resolution (no hard-coded addresses)

The core design principle of the web app is that **model discovery happens entirely through ENS**. The app does not contain hard-coded model addresses or ABIs in its AI path. Instead:

1. Resolve `klarityy.eth` on Ethereum mainnet via the Universal Resolver.
2. Parse the `agent-context` text record to get the model directory (v2 JSON listing model subnames and task routes).
3. For each model subname, resolve its `task`, `model-hash`, `input-schema`, `output-schema`, and per-chain `addr` records.
4. Use the resolved addresses to call inference on the target chain.

This is implemented in [`web/lib/ens-directory.js`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206). The `resolveDirectory` function reads the root name; `resolveModel` reads a specific model's full record set; `callInference` routes an on-chain call to the resolved address. Chain infrastructure config (RPC URLs, explorer links) is the only static input.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Chain interaction:** viem (ENS resolution, contract calls, wallet integration)
- **ENS:** Ethereum mainnet Universal Resolver, ENSv2 PermissionedResolver, wildcard resolution
- **Chains called:** Ethereum mainnet (ENS), Ethereum Sepolia (BNN + Uniswap v4 hook), Hedera testnet (BNN + ByteChat + risk executor + HCS)
- **No backend AI server.** Every inference call goes directly to an on-chain contract via `eth_call`.
- **Waitlist:** MongoDB via the official Node driver, in a Next.js route handler.

## Running Locally

```bash
npm install
npm run dev
```

The app reads from public RPC endpoints (Hedera HashIO, Sepolia public node, Ethereum public node) and requires no API keys or environment variables for the read-only examples. The waitlist needs `MONGODB_URI` (see `.env.example`); without it the form shows "not open yet" and stores nothing.
