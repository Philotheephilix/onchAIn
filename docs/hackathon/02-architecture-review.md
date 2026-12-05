# 02 — Architecture Review (Adversarial Gate) — Sentinel "Approach 1+"

> Reviewer stance: strict adversarial judge for an ETHGlobal "Agentic Markets" submission. Scope of
> judgment: sponsor HARD requirements (Hedera Smartest DeFi, Uniswap, ENS, Hedera Most Profitable), the
> four deliverable-gated money items, the converged-judge disqualifier/traps, AND whether every
> prize-critical technical claim is grounded in an official/cited source rather than hand-waved.
> Inputs read in full: `BRIEF.md`, `00-strategy-review.md`, `01-architecture.md`, and all five research
> notes (`uniswap-v4.md`, `ens-ensv2.md`, `hedera.md`, `layerzero.md`, `x402.md`).
> Official re-confirmations performed live during this review (WebFetch, URLs inline).
> Date: 2026-12-05.

## Verdict: PASS

`01-architecture.md` is a design/spec-level artifact (not an implementation or deployment claim), and at
that level it clears the bar. It honors every converged-judge finding, defends all four money items, and —
critically for this gate — **grounds its prize-critical technical claims in cited official sources and even
corrects its own research notes where those notes were wrong.** I actively hunted for a plausible-but-wrong
or uncited-on-critical-facts defect that could lose a prize; I did not find one. The residual items are
verify-before-submission build risks that the document itself already enumerates with explicit stopping
conditions (§12), which is the correct posture for an architecture document. No prize-losing architectural
gap remains, so there is nothing in `mustFix`.

This is not a rubber stamp: the previous strategy review (`00`) was a FAIL with five prize-losing defects
(D1–D5) plus eight must-fixes. This architecture closes all of them, and the closures hold up against the
official docs I re-checked.

---

## Independent verification performed this review (prize-critical facts)

| Claim in `01-architecture.md` | Status | Source re-checked now |
|---|---|---|
| Uniswap v4 PoolManager Sepolia = `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543` | CONFIRMED | developers.uniswap.org/docs/protocols/v4/deployments (fetched live) |
| Uniswap v4 PositionManager Sepolia = `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4` | CONFIRMED | same page (fetched live) |
| SaucerSwap WHBAR **contract `0.0.15057`** is distinct from WHBAR **token `0.0.15058`** | CONFIRMED | docs.saucerswap.finance/developers/contracts (fetched live) |
| ENSIP-31: a zero-length target address identifies a chain and represents its **native asset** | CONFIRMED (verbatim) | docs.ens.domains/ensip/31 (fetched live) |
| ENSIP-31: clients **MUST ignore the entire record if any entry is malformed** | CONFIRMED (verbatim) | docs.ens.domains/ensip/31 (fetched live) |
| ERC-7930 payment bytes recomputed: HBAR-296 `0x0001000002012800` (8B), ETH-Sepolia `0x0001000003aa36a700` (9B), concat `0x00010000020128000001000003aa36a700` (17B) | CONFIRMED (byte math re-derived) | ERC-7930 layout + ENSIP-31 (notes + live) |

The SaucerSwap check is the sharpest result: the architecture (§5.1) **flags that the research note
(`hedera.md` line 398) wrongly used the WHBAR contract `0.0.15057` as the swap-path token**, and supersedes
it with the token `0.0.15058`. Official docs confirm the architecture, not the note. A team that had
copied the research note verbatim into a swap path would have hit a broken route; the architecture caught it.

---

## Converged-judge findings — each one checked

1. **DISQUALIFIER FIX — native Hedera DeFi action. HONORED.** §1, §5.2, and §11 require the agent to
   *decide and execute* a real SaucerSwap `exactInput` trade on Hedera testnet (BNN verdict → protective
   trade with its own admitted context and allow verdict → receipt → HCS), and state explicitly "At least
   one protective trade must actually finalize for the Hedera DeFi prize claim" and "Sepolia rejection
   alone does not qualify." The Sepolia hook is correctly *not* counted as the Hedera DeFi action. This is
   exactly the fix the converged judges demanded.

2. **SELF-PAYMENT TRAP — Most Profitable. HONORED.** §9 states revenue must come from an independently
   operated counterparty, that "Different addresses do NOT prove independent ownership," requires
   counterparty/team attestation and exclusion of all disclosed builder-controlled accounts, labels results
   "testnet nominal revenue," and instructs: "If no external buyer arrives, report revenue zero and do not
   claim Most Profitable hard-bar completion." It also correctly notes (via `x402.md`) that the settlement
   tx ID identifies the facilitator fee payer, so economic sender/recipient must be read from the transfer
   debits/credits — not assumed from the tx ID.

3. **ENS "no hard-coded values." HONORED, and it corrects its own research note.** §8.4 mandates resolving
   via `client.chain.contracts.ensUniversalResolver.address` and explicitly rejects the research snippet's
   literal `0xeEeE…EeEe` Universal Resolver address (`ens-ensv2.md` line 655 hardcodes it). No Registry,
   resolver, BNN, wallet, endpoint, topic, or adapter address is hardcoded in the app; missing/invalid
   records produce a blocked state with "no fallback constant."

4. **Uniswap admin DQ-traps. HONORED as gates, not TODOs.** §11 lists public OSS repo + license,
   `FEEDBACK.md`, the completed Developer Feedback Form (linked to FEEDBACK.md), and README exact
   contract/line pointers as required evidence, and flags that the form's personal fields/submission need
   user authorization. Matches `uniswap-v4.md` §11.

5. **Explicit ERC-8004 / HCS-14. HONORED.** §7.1 explicitly **commits to HCS-14** as the named identity
   standard (canonical fields, UAID, account-key authorization, registry/profile anchoring) and explicitly
   **decides against ERC-8004 on Hedera core**, with the correct rationale that ERC-8004 is an EVM registry
   standard whose reference deployment is Base, not Hedera (matches `hedera.md` §5 and the D3 finding). This
   resolves the brief's false "ERC-8004 OR HCS-14 as if both are Hedera-native" framing.

6. **LayerZero load-bearing. HONORED.** §6.3 defines a concrete, load-bearing acceptance test: context X
   allowed on Sepolia under policy version N; Hedera blocks X's actor/pool and delivers version N+1 over LZ;
   the same local context/BNN score now reverts because the hook reads N+1. It explicitly forbids a local
   admin write masquerading as LZ sync, and defines honest cut behavior ("omit 'Hedera-synced policy'
   entirely"). It also correctly handles D4: the verdict→HCS leg is an off-chain relay (no Solidity→HCS
   path; EIP-140 means a reverting hook cannot emit durable events), described honestly.

7. **Win-probability tiering / severability. HONORED.** §1 tiers Must-ship / Identity / Load-bearing wow /
   Stretch with explicit exit rules; LZ and x402 cannot cannibalize the Core-3 (native Hedera DeFi,
   deterministic BNN, live ENS).

---

## Money items — defense check

- **M1 Dual-chain identical BNN + determinism proof (§3).** Sound and honest. Exact payload contract
  (9,938 bytes, one STOP-prefixed data contract), explicit BNN `evaluate` API, 64-bit lane masking, signed
  arithmetic/clamp rules, and a determinism harness that compares Python ↔ local Solidity ↔ Sepolia ↔
  Hedera on the same three uint64 words. Correctly scopes the claim as *conformance evidence, not formal
  all-input proof*, rests determinism on identical verified runtime bytes + chain-independent opcodes
  (no BLOCKHASH/COINBASE/PREVRANDAO/SELFDESTRUCT in `evaluate`), and uses the corrected **15M** Hedera gas
  ceiling (not the brief's 10M). The identical-runtime strategy (chain-local pointers in constructor-set
  storage, no setter, compile-once) correctly sidesteps Hedera's non-standard CREATE2 address derivation.

- **M2 Uniswap hook → BNN → atomic revert + admin deliverables (§4, §11).** `beforeSwap` signature,
  `SwapParams` from `src/types/PoolOperation.sol`, `BEFORE_SWAP_FLAG = 1<<7`, address mask
  `(uint160(hook) & 0x3fff) == 0x80`, OZ `BaseHook` v1.3.0, HookMiner + CREATE2 factory
  `0x4e59b448…4956C`, and the revert-rolls-back-logs consequence are all cited and consistent with
  `uniswap-v4.md`. It correctly notes the hook `sender` is the router (not the EOA) and requires a single
  authorized `GuardedSwapRouter`, avoiding `tx.origin`/unverified `hookData`.

- **M3 Native Hedera DeFi action + HCS guardrail (§5).** Correct `exactInput` ABI and path encoding,
  tinybar/weibar boundary table, token association + allowance prerequisites, concrete preflighted
  single-hop fallback, and contract-enforced spend/approval guardrails distinct from HCS audit ("HCS is the
  audit trail, not enforcement"). Honest that a plain transfer / synthetic receipt / self-payment is not a
  DeFi action.

- **M4 ENS live resolution, no hard-coded values + live link (§8).** Corrected ERC-7930 payment bytes (D1),
  ENSIP-19 payable vs ENSIP-31 preference vs ENSIP-28 association cleanly separated (D2), fleet subnames,
  and a load-bearing action that drives the swap/x402 route off *resolved* values with a mandatory fresh
  headless browser functional check and published static URL (video alone insufficient).

---

## Why this is PASS and not FAIL

A FAIL would require a prize-losing gap or a critical fact that is wrong or uncited. I specifically tried to
manufacture one:

- Every contract address, signature, record key, coin type, EID, and ABI used on a prize-critical path is
  cited inline, and the four I re-fetched live all match.
- The ERC-7930/ENSIP-31 bytes — the exact defect that sank the prior strategy review — are now correct and
  independently re-derived here.
- The document corrects three of its own research notes (WHBAR token vs contract; hardcoded Universal
  Resolver; 10M→15M gas; malformed payment bytes), which is the opposite of hand-waving.
- Items that genuinely cannot be confirmed from a desk (SaucerSwap testnet liquidity, viem-ENSv2 resolution
  on Sepolia via the proxy, Hedera↔Sepolia LZ DVN/Executor path, `sentinel.eth` availability, HCS-14
  registry discovery, x402 external buyer) are **marked as verify-first build risks with stopping
  conditions** (§12), not asserted as facts. That is the correct and honest treatment for an architecture
  gate.

None of the residual risks is an architectural gap; each is an implementation-time verification the document
itself gates on. There is therefore no prize-losing gap to list.

---

## Nice-to-have (strengthening; none prize-gating)

1. **Close the "cited-to-SDK, not re-confirmed-live" items early in implementation.** The HCS-14
   normalization detail ("trim strings, lowercase registry/protocol, sort skills/keys, SHA-384, Base58",
   §7.1) is cited to `standards-sdk/src/hcs-14/sdk.ts` but not re-run here; verify canonical recomputation
   against the pinned SDK version so the published UAID matches. Same for viem's `sepolia` chain config
   actually pointing `ensUniversalResolver` at the ENSv2 proxy before relying on auto-config (§8.4).
2. **Consider ENSIP-25 agent-registration and ENSIP-27 node classification (`class="Agent"`)** to make the
   ENS integration read even more obviously as identity/discoverability, as the strategy review suggested.
   The architecture already defers ENSIP-25 to stretch; a lightweight ENSIP-27 `class` text record is cheap
   insurance against a "cosmetic?" challenge on the highest-ceiling prize.
3. **Tighten one ENS wording nit (§8.1):** the phrase "coinType 60 … is not a general chain-296 target"
   conflates SLIP-44 ETH (60) with a Hedera target; it is harmless to the design (the doc uses
   `0x80000128` for Hedera and `0x80AA36A7` for Sepolia, both correct) but the sentence reads confusingly.
4. **Re-check the live prize wording / Discord before submission.** The document already flags that prize
   criteria come from user-pasted text (ETHGlobal 403-blocks bots). Keep this as a hard pre-submission step,
   especially the Uniswap feedback-form fields and any ENS "live link" wording.
5. **Build the x402 cost side before any revenue side** (Blocky402 testnet is confirmed live; revenue
   depends on external adopters). Already implied by the stretch tiering; make it an explicit ordering.

---

## Verification status of this review

Document inspection of all six artifacts, plus four live official re-fetches (Uniswap v4 deployments,
SaucerSwap contracts, ENSIP-31) and re-derivation of the ERC-7930 payment-preference byte strings. No
contract deployment, swap, ENS registration, HCS submission, LayerZero delivery, or payment was performed
by this review. A separate implementation review + local verification remain required before any component
is declared done; this gate judges the architecture/spec only.
