# bytechat-transformer -- On-Chain INT8 Transformer

A tiny INT8 transformer that runs **full neural-network inference entirely inside a Solidity smart contract** -- no server, no oracle, no floats. Each call to `nextToken()` executes a complete forward pass (attention, feedforward, softmax) in pure integer arithmetic and returns one generated token. The model lives on Hedera testnet, so it has the uptime and liveness guarantees of the chain itself: there is no inference endpoint to crash, no API key to expire, and the output is deterministic and reproducible by anyone with an `eth_call`.

This is part of the onchAIn model fleet. In the ENS model directory it is registered as `davinci.klarityy.eth`, the advisory/transformer model that sits alongside the deterministic risk-guard BNN (see [`../risk-guard-bnn/`](../risk-guard-bnn/)). Together they prove that the ENS directory holds more than one real, callable on-chain model.

> Live demo: [getonchain.tech](https://getonchain.tech) | Repo: [github.com/Philotheephilix/onchAIn](https://github.com/Philotheephilix/onchAIn) | ENS: `davinci.klarityy.eth`

## Deployed Instances

| Version | Chain | Address | Tokenizer | Status |
|---|---|---|---|---|
| **V15** (live in webapp) | Hedera testnet | `0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c` | BPE-268 | Live -- drives the [Davinci AI demo](https://getonchain.tech/demos/chatbot) |
| **V20** | Hedera testnet | `0x25AbC2998595DE6C465934fd315D57bD89077891` | BPE-384 | Deployed and ENS-registered; awaits a BPE-384 tokenizer in the frontend |

The web app currently drives **V15** with a BPE-268 tokenizer. V20 is deployed on-chain and registered at `davinci.klarityy.eth`, but the frontend tokenizer has not yet been upgraded to BPE-384, so V20 is not yet callable from the live demo.

## Why This Matters

Putting a transformer on-chain -- even a tiny one -- demonstrates that the "models on-chain" thesis extends beyond binary classifiers. The forward pass runs deterministic integer math in the EVM, so:

- **Interruption-free.** The model cannot go down independently of the chain. There is no server process, no GPU allocation, no cold-start latency.
- **Reproducible.** The same prompt tokens produce the same next token on every call, on every node, forever. Any agent can call the contract and independently verify the output.
- **Composable.** Because it is a contract, other contracts or agents can call it directly in the same transaction -- no HTTP, no API key, no trust assumption.

This is a research proof-of-concept with limited capacity (short outputs, 30-topic crypto domain), not a general chatbot. Its purpose is to prove that real transformer inference can run on-chain and to populate the ENS model directory with a second live model alongside the risk-guard BNN.

## Architecture

- **Dimensions:** D=40, L=2 layers, 2 attention heads, FF=80, context window 96 tokens.
- **Vocabulary:** 384 tokens (V20) / 268 tokens (V15). BPE tokenizer: 4 special tokens + 256 byte-level tokens + learned merges.
- **Weights:** INT8, packed into a STOP-prefixed data contract. No floats anywhere in the inference path.
- **Inference:** Full attention + feedforward + argmax, pure integer arithmetic. Each `nextToken()` call executes one complete forward pass and returns the winning token ID.

## Call Interface

Both functions are `view` -- they execute via `eth_call` with no gas cost to the caller.

```solidity
function nextToken(bytes history) view returns (uint16 token, int32 winningLogit);
function chat(bytes history, uint256 maxNewTokens) view returns (bytes replyTokens, uint8 reason);
```

- `history`: little-endian `uint16` token pairs. Grammar: `[BOS] <prompt> [SEP] <answer-so-far>`. Must start with BOS (1), contain exactly one SEP (2), every token < vocab size, total count <= 96.
- `reason` codes: EOS=0 (end of sequence), CONTEXT=1 (context full), MAX=2 (max tokens reached).
- Generation is effectively one token per call: append the returned token to history and call again. Gas scales with context length.

## ENS Registration

The transformer is registered as `davinci.klarityy.eth` in the on-chain ENS model directory on Ethereum mainnet. Resolving its records via the Universal Resolver (`0xce01f8eee7E479C928F8919abD53E553a36CeF67`) returns the task, schema, version, and per-chain contract address. The [live web app](https://getonchain.tech) discovers this model purely by resolving ENS -- the [`resolveModel`](https://github.com/Philotheephilix/onchAIn/blob/98818007f5cfc7b163c3a6a06b50d88ba5b553ed/web/lib/ens-directory.js#L124-L206) function reads all records from chain with zero hard-coded addresses.

## Files

- `src/ByteChatV20.sol`, `src/ByteChatV20.json` -- V20 contract source + ABI.
- `weights/bytechat-payload.bin`, `weights/bytechat-weights.json` -- frozen model payload and weight export.
- `fixtures/bytechat-golden.json`, `fixtures/bytechat-manifest.json` -- single admitted V20 verification call ("What is Bitcoin?" -> token 356) and manifest. This is one saved verification, not a claim of exhaustive test coverage.
- `legacy-d32/` -- quarantined miscopied D32 fixtures/weights; not publication inputs.

## Artifact Identity

```
V20 artifact SHA-256   8a3630507ccd4cb5e2b34267bf81ba5fb122ecc446072049e63b3afb00646270
V20 payload size       64,000 bytes
```

## Honest-Scope Notes

- **Research proof-of-concept.** Short outputs, limited capacity, 30-topic crypto domain. This is not a general-purpose language model.
- **V15 is live in the webapp; V20 awaits a tokenizer upgrade.** The frontend BPE-268 tokenizer works with V15. V20's BPE-384 vocabulary requires a tokenizer update in the web app before it can be driven from the live demo.
- **Not the prize-core contract.** The risk-guard BNN is the primary model for the hackathon prize tracks. ByteChat demonstrates that the on-chain model directory is real and holds multiple callable models.
