# 00 — Strategy Review (Adversarial, Research-Informed) — "Approach 1+" / Sentinel

> Reviewer stance: adversarial judge. Grounded in `docs/hackathon/BRIEF.md`, the five cited research
> notes in `docs/hackathon/research/` (uniswap-v4.md, ens-ensv2.md, hedera.md, layerzero.md, x402.md),
> verified repo state (`riskguard/`, `smollm-onchain/`), and official docs re-confirmed live during this
> review with WebFetch (URLs inline). Goal: FAIL any strategy that would lose a sponsor prize or rests a
> prize-critical claim on a fact that is wrong, uncited, or unverifiable.
> Date: 2026-12-05.

## Verdict: FAIL (revise + pin the research-surfaced defects below before formalizing the spec)

Approach 1+ is the right shape and, at the level of the HARD bars, touches every targeted sponsor
requirement. It is NOT the wrong approach. But now that the research notes exist and official docs were
re-confirmed, the review surfaces **concrete, prize-losing defects that were not visible from the BRIEF
alone** — two of them in the highest-ceiling track (ENS). These are not "tighten the wording" nits; each
is a landmine that a strict judge, or a copy-paste from the research note, converts into a dead or
spec-violating integration. They are all fixable. Until they are fixed in the spec, FAIL.

The single most important new finding: **the ERC-7930 payment-preference encodings in the ENS research
note are arithmetically malformed, and ENSIP-31 says a client MUST ignore the entire record if any entry
is malformed.** Ship that byte string verbatim and the ENS "payment-preference" feature is silently dead
on a live judge's machine — exactly the kind of "live demo doesn't actually work" failure the ENS prize
screens for.

---

## Repo reality check (unchanged, re-confirmed)

- **BNN classifier: Python only.** `riskguard/features.py` (192-dim bipolar: 11 numeric × 16 power-of-two
  thresholds = 176 bits + 16 one-hot pair bits) and `riskguard/inference.py` (packed XNOR + SWAR
  popcount, integer-only, 3-layer MLP). Determinism claim rests on this and is defensible.
- **Solidity BNN port: does NOT exist.** `smollm-onchain/contracts/` holds only chatbot transformers
  (ByteChat V19–V21, Int8TokenTransformer, etc.). The BRIEF's "proven pattern" claim is true (those do
  genuine on-chain integer inference with data-contract weight chunking + Yul dot-products), but the
  risk-guard contract is 100% greenfield.
- **Every sponsor integration is greenfield.** No Uniswap hook, no ENS resolution, no LayerZero OApp, no
  SaucerSwap call, no HCS topic code, no x402, no ERC-8004/HCS-14 in the repo today.

Implication (unchanged): this is 4 sponsor tracks + LayerZero + x402 + on-chain identity from zero, on
testnets with known quirks. Build ordering and severability must be explicit or the team ships nothing
rock-solid.

---

## Facts re-confirmed live (prize-critical, now cited)

| Claim | Status | Source |
|---|---|---|
| Uniswap v4 PoolManager on Sepolia = `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543` | CONFIRMED | https://developers.uniswap.org/docs/protocols/v4/deployments |
| `BEFORE_SWAP_FLAG = 1<<7` (=128); a hook that reverts blocks the swap; hooks run synchronously | CONFIRMED | Uniswap/v4-core `src/libraries/Hooks.sol` (uniswap-v4.md §4–5) |
| ENSv2 is live on Sepolia; Universal Resolver proxy = `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe` (same vanity on all nets, proxy upgraded to v2) | CONFIRMED | https://docs.ens.domains/learn/deployments |
| ERC-7930 layout: Version(2) ChainType(2) ChainRefLen(1) ChainRef(var) AddrLen(1) Addr(var); EVM ChainType = `0x0000` | CONFIRMED | https://eips.ethereum.org/EIPS/eip-7930 |
| ENSIP-28 owned accounts are NOT payment addresses | CONFIRMED | https://docs.ens.domains/ensip/28 |
| LayerZero Hedera testnet EndpointV2 `0xbD672D…631d` / EID 40285; Sepolia EndpointV2 `0x6EDCE…f10f` / EID 40161 | CONFIRMED (on-chain in layerzero.md) | LayerZero deployed-contracts + Mirror Node |
| Blocky402 testnet facilitator live, Hedera testnet fee payer `0.0.7162784`, no API key | CONFIRMED (live query in x402.md) | https://api.testnet.blocky402.com/supported |

These are solid. The strategy's core address/signature facts for Uniswap, ENS resolution, and LayerZero
endpoints hold up. The problems below are elsewhere.

---

## Research-surfaced defects that BREAK the plan as written

### D1 — ERC-7930 payment-preference bytes are malformed → ENSIP-31 record silently dies (PRIZE-LOSING)

`research/ens-ensv2.md` §4 and §11 give these payment-preference encodings:

- Native HBAR on Hedera testnet: written as `0x000100000201280` ("8 bytes") and `0x00010000020128 00`.
- Combined HBAR-testnet || ETH-Sepolia: `0x000100000201280000010000030AA36A700`.

Both are **wrong**. Using the ERC-7930 layout confirmed at https://eips.ethereum.org/EIPS/eip-7930
(Version `0001`, ChainType `0000`, ChainRefLen, ChainRef, AddrLen, Address; native = AddrLen `00`):

- Hedera testnet (chain 296 = `0x0128`, 2-byte ref), native: `0001 0000 02 0128 00`
  = **`0x0001000002012800`** (8 bytes / 16 hex digits). The note's `0x000100000201280` is 15 hex digits —
  an odd-length, truncated string.
- Sepolia (chain 11155111 = `0xAA36A7`, 3-byte ref), native: `0001 0000 03 AA36A7 00`
  = **`0x0001000003AA36A700`** (9 bytes).
- Concatenated (ENSIP-31 entries are directly concatenated, no delimiter):
  **`0x00010000020128000001000003AA36A700`** (17 bytes / 34 hex digits). The note's
  `0x000100000201280000010000030AA36A700` is 35 hex digits (odd length) and inserts a stray `0` before
  `AA36A7` — malformed.

ENSIP-31 (https://docs.ens.domains/ensip/31) states clients **MUST ignore the entire record if any entry
is malformed.** So a single bad byte string makes the whole `payment-preference` disappear — the demo
would resolve nothing, and ENS judges would see a non-functional feature. The spec MUST carry the
corrected, byte-counted values above and a unit test that round-trips them. (The native-ETH-on-mainnet
example in the note, `0x00010000010100`, happens to be correct — which is why the bug is easy to miss.)

Sub-risk: ERC-7930 (per the spec text, re-read live) says AddrLen = 0 means the value is a *Chain
Identifier* "and MUST NOT include an address" — the spec does **not** itself define "native asset." That
AddrLen=0 denotes "pay in the native coin" is an **ENSIP-31 convention**, not an ERC-7930 guarantee. The
spec must cite the exact ENSIP-31 language that assigns native-asset meaning to a zero-length address, or
treat it as a build risk to verify against a working resolver, before claiming HBAR/ETH payment
preference works.

### D2 — ENSIP-28 accounts are NOT payment targets; the proposed load-bearing ENS action is spec-violating (PRIZE-LOSING)

Confirmed live at https://docs.ens.domains/ensip/28: "**An owned account is not a payment address**,"
"clients **MUST NOT** display the ENS name in place of the account address, and clients **SHOULD NOT**
send funds to an owned account," and "**the name's address records remain its payment addresses**."

BRIEF §3 frames ENSIP-28 as "listing the Sepolia + Hedera wallets," and the prior review's Must-Fix 1
proposed the dapp "targets the resolved Hedera wallet from ENSIP-28 `accounts[...]` for the SaucerSwap
action / routes an x402 payment to the resolved preference." Routing a payment or swap **to** an ENSIP-28
owned account directly contradicts the spec — a strict ENS judge reads that as misusing the standard, and
"not cosmetic / obviously improves identity" flips to "used the record wrong."

Correct design: the **payable** Hedera/Sepolia address the dapp acts on must come from **ENSIP-19 address
records** (coinType `0x80000128` Hedera testnet, `60`/`0x80AA36A7` Sepolia — ens-ensv2.md §11, cited to
https://docs.ens.domains/ensip/19), and the asset/chain **preference** from **ENSIP-31
payment-preference**. ENSIP-28 owned-accounts + EIP-712 consent are for *identity association/verification*
(prove the Hedera agent wallet is bound to `sentinel.eth`), not as a send/swap target. The spec must state
this split explicitly, or the highest-ceiling $5k prize is a self-inflicted spec-violation.

### D3 — "ERC-8004 or HCS-14" on Hedera is a false choice; ERC-8004 is not on Hedera (BUILD-RISK / wasted effort)

`research/hedera.md` §5 + §9 (cited to https://eips.ethereum.org/EIPS/eip-8004 and
https://hol.org/blog/erc-8004-trustless-agent-registry): ERC-8004 is an EVM standard whose reference
deployment is **Base Sepolia**, not Hedera. HOL's own architecture is explicitly dual-identity (HCS-10 on
Hedera + ERC-8004 on Base). There is no official ERC-8004 deployment or tooling on Hedera. BRIEF §3/§4
present "ERC-8004 or HCS-14" as if both are Hedera-native options. They are not. The spec must commit to
**HCS-14** (Hedera-native UAID, in `@hashgraphonline/standards-sdk`) for the Hedera identity criterion, and
treat "deploy a custom ERC-8004 registry on Hedera testnet to satisfy the criterion" as an unverified build
risk, not a plan. (If ERC-8004 is wanted for ENSIP-25 agent-registration verification, that belongs on
Base Sepolia and is out of the Core-3 scope.)

### D4 — "Mirror the verdict to HCS over LayerZero" cannot be fully on-chain (NARRATIVE / LOAD-BEARING RISK)

`research/layerzero.md` §8: there is no HCS system-contract path to submit a topic message from inside
Solidity, so a Sepolia→Hedera LayerZero message arriving in `_lzReceive()` **cannot itself write to HCS**.
The practical pattern is: LZ delivers to the Hedera OApp → contract emits an event → an **off-chain relay
(the agent) reads the event and submits the HCS message** via the SDK. That is fine, but it means the
verdict-mirror leg is not server-less. This collides with the BRIEF's "server-less, no oracle" framing and
with the demand that LayerZero be "load-bearing." The spec must (a) describe the off-chain relay honestly,
and (b) re-state "server-less" as "no backend/oracle in the *decision* path" (the BNN verdict is on-chain;
the HCS mirroring and feature encoding are agent-side). See also cross-cutting LZ finding below.

### D5 — Hedera opcode/gas facts in the BRIEF are wrong (mostly favorable, but correct them)

`research/hedera.md` §7 vs BRIEF §6, cited to https://docs.hedera.com/evm/development/gas-fees and
.../deploying:
- **Gas cap is ~15M/tx, not 10M** (BRIEF and layerzero.md §7.4 both say 10M; layerzero.md cites the BRIEF
  circularly). Favorable — more headroom for BNN inference — but the spec's gas budget must use 15M.
- **COINBASE returns fee account `0.0.98`, not 0; SELFDESTRUCT executes (transfers) and makes the address
  non-reusable, it does not revert.** BRIEF says the opposite for both. **This does not threaten the
  determinism proof**, because the BNN uses only XNOR/popcount/shifts/compares — none of
  BLOCKHASH/COINBASE/PREVRANDAO/SELFDESTRUCT. The spec should state the determinism claim precisely ("the
  classifier touches no chain-divergent opcode") rather than repeat the inaccurate opcode list. BLOCKHASH=0
  remains uncited in primary docs (hedera.md §10) — mark unverified.

---

## Per-prize adversarial judgment (research-informed)

### Hedera "Smartest DeFi Agent" $7k — CLEARS the HARD bar; build-risk on the DeFi action path
- HARD = decide AND execute ≥1 DeFi action ON Hedera. BNN verdict → SaucerSwap (testnet) swap meets it and
  fixes the converged-judge disqualifier. Good.
- Build risk (hedera.md §6, §10, cited to docs.saucerswap.finance): SaucerSwap only publishes `0.0.x` IDs —
  **EVM addresses must be fetched from the Mirror Node** (`/api/v1/contracts/{id}`); **HTS token
  association + allowance are mandatory** or the swap reverts `TOKEN_NOT_ASSOCIATED_TO_ACCOUNT`; HBAR is
  8-decimals inside the contract (`msg.value` already in tinybars — never ×10^10); and **testnet pair
  liquidity is unverified**. This is why Must-Fix 4 (BNN verdict → branch → real Hedera tx logged to HCS in
  causal order, with a minimal pre-associated fallback action) stays mandatory. The HARD $7k bar cannot
  depend on full SaucerSwap routing working on testnet.

### Uniswap "Build with Uniswap" $3k — CLEARS; DQ-traps are admin, not code
- HARD = public OSS repo + FEEDBACK.md + completed Developer Feedback Form linking it + README pointing to
  exact contracts/lines + integrate a Uniswap component (v4 hook qualifies). Addresses/signatures are
  confirmed (table above). BaseHook from `@openzeppelin/uniswap-hooks` v1.3.0, HookMiner + v4-template, and
  the synchronous-revert mechanism are all confirmed in uniswap-v4.md.
- The real failure mode is the three admin items (easy to forget, explicit DQ-traps) — treat as acceptance
  criteria. Keep the hook calling the **local Sepolia BNN** (no mid-swap cross-chain; confirmed hooks are
  synchronous). Build risks to pin: CREATE2 proxy `0x4e59b448…4956C` presence on Sepolia; test ERC20s must
  be deployed (template placeholders are Anvil-only); BNN gas inside `beforeSwap` needs profiling
  (uniswap-v4.md §14).

### ENS "Best Integration with ENSv2" $5k — HIGHEST CEILING, now carries D1 + D2 (two prize-losing defects)
- HARD = ENS obviously improves identity/discoverability (NOT cosmetic); names resolve on Sepolia/Mainnet;
  demo FUNCTIONAL with NO hard-coded values; working LIVE link.
- Resolution path is real (ENSv2 live on Sepolia; Universal Resolver proxy confirmed; viem auto-configures
  it — do NOT hardcode). But **D1 (malformed payment-preference bytes)** and **D2 (ENSIP-28 misused as a
  payment target)** are both in this track and both independently sink the "functional, correct, obviously
  improves identity" bar. Plus unresolved, uncited-on-critical-path items that must be closed before
  submission: viem ≥ v2.35.0 actually resolving ENSv2 records on Sepolia via the proxy; `sentinel.eth`
  availability on Sepolia; ENSv2 registration uses **MockUSDC ERC-20 payment (nonzero `--value` rejected)**,
  not ETH; `ens-cli` is experimental/not on npm (ens-ensv2.md §9, §13). The load-bearing action must be
  defined as: dapp resolves the agent's payable address from **ENSIP-19** + preference from **ENSIP-31** via
  the Universal Resolver, then drives the actual flow (swap target / x402 route) off those resolved values —
  never off ENSIP-28 accounts.

### Hedera "Most Profitable Agent" $7k (BONUS) — correctly deprioritized; keep severable
- Cost side (agent pays for its own input via x402) is reliable: Blocky402 testnet is live, fee payer
  `0.0.7162784`, no API key (x402.md §6). Build the cost side first.
- Revenue side is the least reliable path: it needs non-builder counterparties (self-payment = DQ) via an
  independent facilitator and other teams adopting x402. Gotchas to honor (x402.md §10–11): the `"$0.00…"`
  price shorthand maps to **USDC, not HBAR** — HBAR must be passed as raw tinybar `{amount, asset:"0.0.0"}`
  with explicit `setSpendControls`; self-payment proof relies on publishing the agent's own account IDs so
  judges can confirm payer ≠ builder on HashScan. Never fake revenue; never let it block the core demo.

---

## Cross-cutting findings

### LayerZero: load-bearing-or-cut, now with a concrete constraint
No LayerZero prize is in scope (targets are Hedera/Uniswap/ENS). LZ is "load-bearing" only if the Sepolia
hook's revert provably consumes a blocklist/policy value delivered over LZ from the Hedera
source-of-truth — and that must be demoed. The reverse leg (verdict → HCS) is **not** on-chain (D4), so the
honest load-bearing claim is the Hedera→Sepolia policy/blocklist sync feeding the hook decision. Decide
explicitly: wire LZ to a named Hedera bonus ("reacts to live data" / "multiple agents coordinating") AND
keep it severable, or drop it to post-core stretch. Addresses/EIDs are confirmed (table above), so the
build cost is real but bounded.

### Determinism / encoding boundary
The integer core (uint256 XNOR/popcount) is bit-identical across EVM chains and touches no chain-divergent
Hedera opcode (D5) — the proof is sound. But `features.py` encoding must either be ported on-chain or run
client-side with the **identical packed bit-vector fed to both** Sepolia and Hedera BNN contracts. State
where encoding runs; the determinism harness must feed the same packed words to both chains so the
side-by-side is airtight, and "server-less" must be reworded as "no backend/oracle in the decision path."

### Hedera 24KB bytecode vs BNN weights
Layer-0 ~6KB + layer-1 ~3KB + thresholds is borderline with code under the ~24KB creation limit (confirmed,
hedera.md §7). Reuse the existing data-contract weight-chunking pattern from the transformer contracts
rather than assuming inline weights fit.

### Verification gap (carry forward)
Prize criteria still come from the user's pasted text (ETHGlobal 403-blocks bots). Re-check the live prize
page / Discord before submission. Still unconfirmed-live and prize-adjacent: ERC-8004/HCS-14 on-chain
deployability, SaucerSwap testnet liquidity, viem-ENSv2-on-Sepolia resolution, `sentinel.eth` availability.

---

## Must-fix (prize-losing if left as-is)

1. **Correct and test the ERC-7930 payment-preference bytes (D1).** Use
   `0x0001000002012800` (HBAR testnet) and `0x0001000003AA36A700` (ETH Sepolia), concatenated
   `0x00010000020128000001000003AA36A700`; add a round-trip unit test. Cite the ENSIP-31 language that
   defines AddrLen=0 as native asset, or mark it a verify-first build risk. Malformed bytes → ENSIP-31
   "ignore entire record" → silently dead ENS feature.
2. **Fix the ENS load-bearing action to use ENSIP-19 + ENSIP-31, never ENSIP-28 as a send/swap target (D2).**
   ENSIP-28 owned accounts are association/verification only ("not a payment address"). Define the concrete
   action: dapp resolves payable address (ENSIP-19 coinType) + preference (ENSIP-31) via the Universal
   Resolver (no hardcoded resolver/registry) and drives the swap/x402 route off those resolved values, with
   a working live link.
3. **Commit the Hedera identity criterion to HCS-14, not ERC-8004 (D3).** ERC-8004 is not on Hedera; using
   HCS-14 (standards-sdk) avoids a dead-end. Any ERC-8004 use is Base Sepolia / out of Core-3.
4. **Reconcile §2 scope vs §3 architecture; tier and mark severable.** Core-3 (Hedera DeFi + Uniswap + ENS)
   must not be cannibalized by LayerZero + x402 + identity. Tier every component must-ship / wow / stretch;
   mark LayerZero, x402, Most-Profitable severable.
5. **Hedera DeFi action must be causally agent-decided with a minimal fallback.** BNN verdict → branch →
   real Hedera DeFi tx → HCS log in that order; pre-associated fallback action (deposit/single pre-approved
   pair) so the $7k HARD bar survives flaky SaucerSwap routing (EVM-address-from-Mirror-Node, HTS
   association, 8-dec HBAR, unverified testnet liquidity).
6. **Make LayerZero load-bearing-or-cut, and describe the HCS mirror honestly (D4).** The hook decision must
   provably consume an LZ-delivered policy value (demoed), and the verdict→HCS leg must be documented as
   off-chain relay (contract emits event → agent writes HCS); reword "server-less" accordingly.
7. **Pin the determinism harness + encoding boundary (D5).** State where `features.py` runs, feed identical
   packed words to both chains, use the 15M Hedera gas figure, and state the determinism claim as "no
   chain-divergent opcode used" rather than the inaccurate opcode list.
8. **Treat the three Uniswap admin items as acceptance criteria.** FEEDBACK.md + completed feedback form
   linking it + README exact contract/line pointers are mandatory gates.

## Nice-to-have (strengthens, not prize-gating)

- Reuse the data-contract weight-chunking pattern for BNN weights vs the 24KB limit.
- Build the x402 cost side before any revenue side; pass HBAR as raw tinybars with explicit spend controls.
- Pre-verify viem ≥ v2.35.0 resolves ENSv2 records on Sepolia via the `0xeEeE…EeEe` proxy before relying on
  it; pre-check `sentinel.eth` availability and the MockUSDC ERC-20 registration flow.
- Consider ENSIP-25 agent-registration + ENSIP-27 node classification (`class="Agent"`) to make the ENS
  integration read as "obviously identity," not cosmetic.
- Keep the scripted determinism side-by-side (same input, two chains, identical score) as the demo
  centerpiece — the most defensible "wow."
