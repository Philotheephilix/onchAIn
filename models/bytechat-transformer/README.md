# ByteChat V20 — on-chain INT8 transformer (advisory model)

A tiny **BPE-384 token transformer that runs full inference on-chain** (no server, integer-only),
part of the Sentinel model fleet. In the ENS model directory this is the **advisory /
transformer** model that sits alongside the deterministic risk-guard BNN (see
`../risk-guard-bnn/`), demonstrating that the directory holds more than one real on-chain model.

> Prior work, reused as-is. **Live on Hedera testnet** at `0x25AbC2998595DE6C465934fd315D57bD89077891`
> (bytecode verified on-chain). Not the prize-core contract — the risk-guard BNN is.

## Architecture
- D=40, L=2, 2 heads, FF=80, context 96, vocab 384 (BPE tokenizer: 4 special + 256 byte + 124 merges; INT8 weights, STOP-prefixed data contract).
- Deterministic integer arithmetic — no floats, reproducible across EVM chains.
- Research proof-of-concept: short outputs, limited capacity; not a general chatbot.

## Files
- `src/ByteChatV20.sol`, `src/ByteChatV20.json` — contract + ABI.
- `weights/bytechat-payload.bin`, `weights/bytechat-weights.json` — frozen model payload/weights.
- `fixtures/bytechat-golden.json`, `fixtures/bytechat-manifest.json` — single admitted V20 read-only call ("What is Bitcoin?" -> token 356) and manifest. Not exhaustive; one saved verification, not a claim of full coverage.
- `legacy-d32/` — quarantined miscopied D32 fixtures/weights; never publication inputs.
- `../../ens/public/schemas/` contains corrected V20 payload, tokenizer and descriptors. Artifact SHA256 `8a3630507ccd4cb5e2b34267bf81ba5fb122ecc446072049e63b3afb00646270`; 64,000 bytes. Schema hosting remains a later stage, not a publication claim.

## Call interface (both `view` — eth_call, no gas to the caller)
```solidity
function nextToken(bytes history) view returns (uint16 token, int32 winningLogit);
function chat(bytes history, uint256 maxNewTokens) view returns (bytes replyTokens, uint8 reason);
```
- `history`: little-endian `uint16` token pairs, grammar `[BOS] <prompt> [SEP] <answer-so-far>`.
  Must start with BOS(1), contain exactly one SEP(2), every token `< 384`, count `<= 96`.
- Token IDs: EOS=0, BOS=1, SEP=2, UNK=3, usable 4..383.
- `reason`: EOS=0, CONTEXT=1, MAX=2. `maxNewTokens <= 48`.
- Generation is effectively ~1 token per call (append the new token to `history`, call again);
  gas scales with context length (approximate from development runs, not formally benchmarked).
