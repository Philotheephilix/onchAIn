# ENS: On-Chain Model Directory for onchAIn

> **Prize target:** Best Integration of AI Agents with ENSv2 ($5,000)
> **ENS name:** [`klarityy.eth`](https://app.ens.domains/klarityy.eth) on Ethereum **MAINNET** (bonus tier)
> **Live demo:** [getonchain.tech](https://getonchain.tech) (functional — not a video)

## What this is

`klarityy.eth` is not a vanity label. It is the **root of a live, on-chain model directory** that the onchAIn risk-guardian agent uses to discover and route to its AI models at runtime. Every model is a subname whose ENSv2 text and address records publish its task, input/output schema, frozen model-hash, version, and per-chain contract address. The live web app at [getonchain.tech](https://getonchain.tech) discovers and routes to models **purely by resolving ENS** — there are zero hard-coded model addresses anywhere in the resolution path.

This is the "manage your agent fleet as a subtree" pattern the ENS prize asks for, built for real and running on mainnet right now.

## Why ENS is load-bearing (not cosmetic)

The app calls [`resolveModel()`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) in the live frontend. That function:

1. Takes a model subname (e.g. `risk-bnn.klarityy.eth`) and resolves all its ENSv2 text records — `class`, `task`, `kind`, `version`, `model-hash`, `input-schema`, `output-schema`, `agent-context` — via the mainnet Universal Resolver (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`).
2. Validates that every record comes from the same child resolver (consistency check).
3. Reads the `agent-context` JSON to find which chains the model is deployed on.
4. Resolves the ENS `addr` record for the requested chain to get the model's contract address.
5. Returns a fully-resolved model object the app uses to call on-chain inference — discovery IS the routing mechanism.

Swap or upgrade a model by editing its ENS records. Discover new models by walking the subtree. No redeployment, no config file, no server.

## Directory structure

| Subname | Task | Kind | Deployed chains | Contract (Hedera) | Contract (Sepolia) |
|---|---|---|---|---|---|
| `risk-bnn.klarityy.eth` | risk-scoring | BNN | Hedera, Sepolia | `0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5` | `0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67` |
| `davinci.klarityy.eth` | text-generation | transformer | Hedera | `0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c` | — |

Both models share the same frozen model-hash published on-chain:
- **modelHash:** `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`
- **schemaHash:** `0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693`

The model-hash resolved FROM ENS is the exact same hash the Uniswap v4 hook enforces in its `RiskDenied` revert and the Hedera risk executor checks before acting. ENS, Uniswap, and Hedera all point at the same frozen brain — verifiable in one `eth_call`.

## Enhanced Access Control (EAC) — executed on mainnet

Enhanced Access Control delegates per-model record-editing rights to each model's own agent key, so the fleet self-registers and self-updates without the root name owner being a bottleneck.

We executed a full EAC grant-write-revoke cycle on Ethereum mainnet:

| Step | Transaction |
|---|---|
| **Grant** setter roles to model agent | [`0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732`](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) |
| **Revoke** roles after write | [`0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7`](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7) |

The EAC execution code is at [`ens/src/eac-execution-core.mjs`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/ens/src/eac-execution-core.mjs). It implements a sealed runtime that validates every operation against the reviewed candidate (12 transactions, 30 state checks), enforces exact actors/resolvers/gas envelopes, and pins source hashes to prevent drift. The grant uses `grantSetterRoles` scoped to a single text key (`version`) with bitmap 16, and the revoke removes that permission immediately after the write completes.

## Key code

| What | File | Permalink |
|---|---|---|
| **resolveModel** — live ENS-based model discovery and routing (web app) | `web/lib/ens-directory.js` | [L124–L206](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) |
| **resolve.mjs** — full ENS resolution with validation (test/CI path) | `ens/src/resolve.mjs` | [Full file](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/ens/src/resolve.mjs) |
| **eac-execution-core.mjs** — Enhanced Access Control runtime | `ens/src/eac-execution-core.mjs` | [Full file](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/ens/src/eac-execution-core.mjs) |

## How to verify (for judges)

No trust required. Run these checks yourself:

1. **Resolve the directory.** Call `resolve(packetToBytes("klarityy.eth"), encode("text", [namehash("klarityy.eth"), "agent-context"]))` on the mainnet Universal Resolver (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`). You get back a v2 model-directory JSON listing `risk-bnn.klarityy.eth` and `davinci.klarityy.eth`.

2. **Resolve the model-hash.** Same pattern for `risk-bnn.klarityy.eth` with key `model-hash`. Returns `0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001`.

3. **Confirm the hash matches what the contracts enforce.** The Uniswap hook's `RiskDenied` revert carries this hash; the Hedera executor checks it before acting. One brain, one hash, resolved from ENS.

4. **Open the live demo.** Go to [getonchain.tech](https://getonchain.tech), watch it resolve `klarityy.eth` from chain, list the models, and route an inference call — all from ENS, nothing hard-coded.

5. **Check EAC transactions.** Open the [grant tx](https://etherscan.io/tx/0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732) and [revoke tx](https://etherscan.io/tx/0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7) on Etherscan. Both are confirmed mainnet transactions.

## Why this matters for AI agents

The model lives on-chain, so the agent is interruption-free: there is no server to crash, no API key to expire, no oracle to desync. Its verdict is reproducible and identical across every chain the model is deployed to, because the inference is pure deterministic integer math (XNOR + popcount, no floats). ENS makes this discoverable: any agent or app that knows `klarityy.eth` can resolve the model directory, find the right model for a task, read its schema, and call it on-chain — without trusting a registry server or hard-coding anything.

The subtree pattern means the fleet scales by adding subnames. Enhanced Access Control means each model's agent key can maintain its own records. The root name is infrastructure, not a bottleneck.

## Honest scope

- The web app currently drives ByteChat **V15** (BPE-268 tokenizer); V20 is deployed and ENS-registered but awaits a BPE-384 tokenizer upgrade in the frontend.
- The `ens/src/` EAC library targets Sepolia (chainId 11155111) for the full automated grant/write/revoke cycle; the web app's live resolution (`web/lib/ens-directory.js`) reads **mainnet**. These are separate code paths serving different purposes.
- Cost accounting (x402 input-cost entries) is built on HCS; the agent-to-agent earn loop is designed but not wired — no external revenue is claimed.
