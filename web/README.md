# web -- getonchain.tech

The onchAIn product site, live at **[getonchain.tech](https://getonchain.tech)**. onchAIn lets developers run their own models on-chain: upload a model, compile it to integer-only contract code, and serve inference any chain can verify.

Self-serve upload is **coming soon**. The home page presents it that way and collects interest through a MongoDB-backed waitlist (see [`docs/waitlist-plan.md`](../docs/waitlist-plan.md)). Everything the upload flow builds on already runs in the live examples below.

onchAIn was announced as an ETHGlobal Agentic Markets 2026 finalist; the home page embeds the closing-ceremony moment. The wording lives in [`lib/site.js`](lib/site.js).

> Repo: [github.com/Philotheephilix/onchAIn](https://github.com/Philotheephilix/onchAIn)

## Home page

Kept short on purpose: hero (`components/Hero.jsx`), a Solidity example of calling a model (`components/CodeSample.jsx`), three reasons to use it (`components/ValueProps.jsx`), the three-step developer flow (`components/BuildFlow.jsx`), the ETHGlobal video (`components/Recognition.jsx`), the waitlist (`components/Waitlist.jsx` + `app/api/waitlist/route.js`) and an FAQ. Technical depth lives in the live examples and the root README.

## Live examples (`/demos`)

Reference models running on onchAIn today. Each page calls real contracts on-chain.

### Davinci AI (`/demos/chatbot`)

An on-chain INT8 transformer generates text entirely inside a Solidity contract on Hedera testnet -- one token per `eth_call`. The page sends a prompt to the ByteChat V15 contract (`0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c`), streams tokens back one at a time, and renders the reply as it arrives. Each token is the output of a full forward pass (attention + feedforward + argmax) running in pure integer math on the EVM. No server, no API, no GPU in the loop.

**Inactive for now:** the demo is listed last on the live examples page, and typing a custom prompt is turned off; only the preset example prompts can be sent. Set its `status` back to `"live"` in `lib/config.js` to turn typing on again.

The webapp currently drives V15 with a BPE-268 tokenizer. V20 (`0x25AbC2998595DE6C465934fd315D57bD89077891`) is deployed but awaits a BPE-384 tokenizer upgrade in the frontend.

### BNN Risk Classifier (`/demos/classifier`)

Determinism proof for the risk-guard Binary Neural Network. The page runs the same XNOR + popcount inference on the Hedera BNN (`0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5`) and the Sepolia BNN (`0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`) with the same input bytes, then displays both raw returns side by side to show they are byte-identical. Three fixture inputs (safe / borderline / risky) are provided, plus a custom-input mode. This is the visual proof of the core thesis: one deterministic model, same verdict on every chain.

### Guarded Swap (`/demos/gate`)

A live Uniswap v4 `beforeSwap` hook demo on Sepolia. The page connects a wallet, runs a swap through the BNN-gated pool, and shows whether the hook allowed or reverted the transaction. Three real Sepolia swap outcomes are demonstrated: safe (score 304, executed), risk (score 888, RiskDenied revert), and defer (score 520, RiskDenied revert). The hook (`0x7752bFF2F2c30501fC0Ef53F1D36a10725518080`) calls the on-chain BNN at swap time and reverts with a structured `RiskDenied` error carrying the model-hash and score when the verdict exceeds the policy cutoff.

The page also demonstrates the Hedera side: the risk executor (`0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd`) runs the same on-chain BNN and routes a protective SaucerSwap v2 trade.

### Spam filter (`/demos/spam`)

A Hugging Face model, [`mrm8488/bert-tiny-finetuned-sms-spam-detection`](https://huggingface.co/mrm8488/bert-tiny-finetuned-sms-spam-detection), running on Sepolia. Its 4.4M parameters were quantized to int8 and stored in 190 data contracts. The OnchainBert contract (`0xd7AEDdd4bD0A583E0f3b85ffCD6340232FEc728e`) runs the full BERT forward pass (embeddings, 2 attention layers, pooler, classifier) inside one `eth_call` and returns the ham and spam logits.

The page tokenizes the message in the browser with the model's own WordPiece vocab, loaded from Hugging Face at a pinned revision, then calls `classify(uint16[])`. One query costs about 58M gas at 16 tokens and 538M at 92 tokens. That needs a Sepolia RPC that allows large `eth_call`s: set `NEXT_PUBLIC_SEPOLIA_RPC_URL` (the site uses Alchemy, which caps `eth_call` at 550M gas). The page limits input to 92 tokens to stay under that cap.

### Agent Simulation (`/demos/agent`)

A step-by-step walkthrough of the agent's decide-then-act loop: observe a market signal, run the on-chain BNN risk check, enforce guardrails (spending caps, allowlisted routes, nonce checks), and execute a protective trade. The page visualizes each stage of the pipeline so you can follow the agent's reasoning from observation through execution.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Chain interaction:** viem (contract calls, wallet integration)
- **Chains called:** Ethereum Sepolia (BNN + Uniswap v4 hook), Hedera testnet (BNN + ByteChat + risk executor + HCS)
- **No backend AI server.** Every inference call goes directly to an on-chain contract via `eth_call`.
- **Waitlist:** MongoDB via the official Node driver, in a Next.js route handler.

## Running Locally

```bash
npm install
npm run dev
```

The app reads from public RPC endpoints (Hedera HashIO, Sepolia public node, Ethereum public node) and requires no API keys or environment variables for the read-only examples. The waitlist needs `MONGODB_URI` (see `.env.example`); without it the form shows "not open yet" and stores nothing.
