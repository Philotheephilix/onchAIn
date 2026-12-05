# 04 — Adversarial spec review of `03-spec.md`

> Reviewer: Fable (independent spec-review gate). Date: 2026-12-05. Scope: judge `03-spec.md` strictly against the sponsor HARD bars, the four money items, and the converged judge findings in `BRIEF.md` §5, AND verify that every prize-load-bearing technical claim (addresses, EIDs, record keys, encodings, signatures) is grounded in a cited official source — not hand-waved. Method: read the brief and all five research notes; re-fetched/confirmed critical facts live against official docs and on-chain Mirror Node; recomputed the artifact hash and ENSIP-31 byte lengths locally.
>
> **Verdict: PASS.** No prize-losing gap found in the spec. Acceptance criteria (§11) are concrete and sufficient to qualify for each targeted prize, and every critical interface/address/record-key is cited; the load-bearing ones were independently re-verified. Residual items are build-time verifications that the spec already enumerates honestly as risks (R-ROUTE, R-LZ, R-ENS, R-ID1/R-ID2, R-X402, R-HTS). This PASS covers the spec document only; it does not waive any downstream gate in §13.

---

## 1. Independent verification of critical facts (all confirmed)

| Claim in spec | Spec location | Independent check this review ran | Result |
|---|---|---|---|
| Uniswap v4 Sepolia PoolManager `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`; PositionManager `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4` | §3 | Fetched official Uniswap deployments page (`developers.uniswap.org/.../v4/deployments`) | CONFIRMED both addresses |
| LayerZero Hedera testnet EndpointV2 `0xbD672D1562Dd32C23B563C989d8140122483631d` = `0.0.4339808`, not deleted | §3 | Live Hedera Mirror Node `GET /contracts/0xbD672D…` | CONFIRMED: `contract_id=0.0.4339808`, `deleted=false` |
| SaucerSwap V2 Router `0.0.1414040` live | §3 | Live Mirror Node `GET /contracts/0.0.1414040` | CONFIRMED: evm `0x…159398`, `deleted=false` |
| WHBAR contract `0.0.15057`, HTS token `0.0.15058` (spec §2 supersedes research's token/contract conflation) | §2, §6 | Official SaucerSwap contracts doc | CONFIRMED token ≠ contract; spec correction is right |
| ERC-7930 layout `Version(2)·ChainType(2)·RefLen(1)·Ref·AddrLen(1)·Addr`; EVM ChainType `0x0000`; native = AddrLen `0x00` | §9.3 | Official EIP-7930 | CONFIRMED field order, ChainType, native encoding |
| ENSIP-31 payment-preference `0x00010000020128000001000003aa36a700` (HBAR 8B + ETH 9B = 17B) | §9.3 | Byte-counted from confirmed ERC-7930 layout (296=`0x0128`, 11155111=`0xAA36A7`) | CONFIRMED byte-exact |
| Frozen artifact SHA-256 `c7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001` | §4.1 | Recomputed from sorted compact JSON (digest excluded) over `artifacts/model.json` | CONFIRMED identical |
| `BEFORE_SWAP_FLAG = 1<<7`; only-beforeSwap check `(uint160(hook)&0x3fff)==0x80` | §5.3 | v4-core `Hooks.sol` (research-cited, source-verified) | CONFIRMED |

The EID `40285` / `40161` values are grounded in `@layerzerolabs/lz-definitions` v4.0.18 and the official deployment reference; the endpoint *contract identity* is confirmed above. The spec correctly mandates re-reading `eid()` and bytecode at preflight (§3, R-LZ), which is the right disposition for the one value I could not independently re-pull from a rendered docs page.

**Citation discipline is a strength, not a weakness.** The spec does not merely cite — it actively corrects wrong facts carried in the research notes (WHBAR token id, malformed ENSIP-31 hex, COINBASE `0.0.98` vs 0, SELFDESTRUCT behavior, 15M vs 10M gas, the hardcoded Universal-Resolver address in the research's viem snippet, the Solidity-vs-TS `.toBytes()` options discrepancy, HCS-14 key-ordering). Each correction is sourced. This is exactly what the adversarial mandate asks for.

---

## 2. Per-prize acceptance judgment (are the §11 bars concrete and sufficient?)

### Hedera — Smartest DeFi Agent (core, HARD) — SUFFICIENT
- The disqualifier fix is honored unambiguously: G3 and H-S2 require an **actual SaucerSwap trade on Hedera with positive output and verified balance deltas**, and explicitly reject "Sepolia rejection, simple transfer, failed trade, quote or simulated receipt." This directly answers judge finding #1.
- Guardrails (H-S3), HCS audit trail (H-S4), and dual-chain determinism (H-S5) are concrete and testable.
- Identity (H-S6) is correctly labeled **enhancement, not hard bar**; blockers R-ID1/R-ID2 gate any conformance *claim*, not the $7k HARD bar. Honest and correct.
- **Residual (already flagged as R-ROUTE):** the spec names no confirmed-liquid testnet SaucerSwap pair. This is the single highest threat to the HARD bar, and the spec handles it correctly by requiring a preflight quote + small successful trade and declaring the milestone BLOCKED absent a liquid route. A spec cannot fabricate a route; this is a build-time gate, not a spec defect.

### Uniswap — Build with Uniswap (core, 3× HARD admin) — SUFFICIENT
- All three DQ-trap administratives are captured as HARD: U4 (public repo + license + root `FEEDBACK.md`), U5 (Developer Feedback Form linking FEEDBACK.md, with user authorization of personal fields), U6 (README with **exact final source-line links** verified by an automated line-link check post-edit). This fully answers judge finding #4.
- Technical bar (U1–U3): mined beforeSwap-only hook, on-chain BNN call in the synchronous hook, atomic revert of risk/defer swaps, honest framing as LP/toxic-flow protection (not censorship). Concrete.

### ENS — Best Integration with ENSv2 (core, HARD) — SUFFICIENT
- "No hard-coded values" (judge finding #3) is honored hard: §9.5 forbids hardcoding Registry/Resolver/BNN/adapter/account/topic/endpoint/price; Universal Resolver comes from `client.chain.contracts.ensUniversalResolver.address`; identity is read from chain. E2/E6 make this a pass/fail live-demo criterion.
- Record inventory (§9.2) and the byte-exact ENSIP-31 preference (§9.3, verified above), ENSIP-28 consent domain (§9.4), and ENSIP-19 coin types are all cited and specified. E4 round-trip bar is concrete.
- Working hosted live demo (E6) is required with a fresh-headless-browser flow; video-only is explicitly insufficient.

### Hedera — Most Profitable Agent (bonus) — CORRECTLY SCOPED
- Self-payment trap (judge finding #2) is honored: H-P1/H-P2/H-P3 require a non-builder counterparty proven from the economic debit on HashScan, with self-payments/funding/refunds excluded and idempotency against double-counting. G6/H-P4 permit revenue `0` with the HARD bar simply incomplete and the core demo unaffected. Honest.

### Cross-cutting — LayerZero load-bearing (judge finding #6)
- Correctly scoped as a "load-bearing cross-chain milestone" tier: an honest core-only release may omit it but then "cannot claim to fulfill the brief's load-bearing LZ feature." R-LZ flags DVN/library/Executor pathway availability as unverified. No sponsor HARD bar depends on LZ, so this is not prize-losing; the honest-labeling rule is the right call.

---

## 3. Items to not let slide (build-time; already in the spec's own risk register)

These are NOT spec defects — each is already enumerated — but they are the residual facts most capable of costing a prize if ignored at build time:

1. **R-ROUTE** — Confirm a liquid SaucerSwap V2 testnet pair with a fresh positive quote and one real small trade *before* claiming H-S2. Absent this, the Smartest DeFi HARD bar is unmet.
2. **R-ENS** — Confirm `sentinel.eth` (or an agreed alternative) is actually available/registrable on Sepolia and that a Hedera secp256k1 alias can produce the ENSIP-28 EIP-712 consent; E1/E3 depend on it.
3. **R-LZ** — Query the real deployed send/receive libraries, DVNs, and Executor for the 40285⇄40161 pair; re-read `eid()`. Confirm before any "load-bearing LZ" claim.
4. **R-ID1 / R-ID2** — Resolve the HCS-14 canonical-key-order and HCS-11 `uaid:did` vs `uaid:aid` conflicts (with golden vectors and a fresh architecture/Fable pass) before minting/publishing any "HCS-14 conformant" identity. Do not claim H-S6 until closed.
5. **Administrative (Uniswap)** — The repo currently has no root `README.md`, `FEEDBACK.md`, or `LICENSE`. These are HARD bars (U4–U6); they must exist and the README line-links must be re-verified at the final commit.

---

## 4. Conclusion

The spec is research-grounded, densely and correctly cited, self-correcting against its own research notes, and honest about every unverified fact. The per-prize acceptance blocks are concrete, map 1:1 to the brief's HARD bars and the four money items, and honor all converged judge findings (DeFi-on-Hedera disqualifier, self-payment trap, ENS no-hardcoding, Uniswap admin traps, explicit identity, load-bearing LZ). Every load-bearing address/EID/record-key/encoding I could reach was independently re-verified and holds.

No prize-losing gap exists in the specification. **PASS.**
