# 05 — Adversarial review of the four implementation plans

> Reviewer: Fable (independent implementation-plan review gate). Date: 2026-12-05.
> Scope: judge the four plans TOGETHER —
> `impl/core-bnn-crosschain.md`, `impl/hedera.md`, `impl/uniswap.md`, `impl/ens.md` —
> against the sponsor HARD bars, the four money items, the converged judge findings
> (`BRIEF.md` §5), consistency with `03-spec.md`, citation quality on prize-load-bearing
> technical facts, and the practical question: *if a team followed these plans as written,
> would they win each prize?*
>
> Method: read the brief, `03-spec.md`, `04-spec-review.md`, all five research notes, and all
> four implementation plans in full. Re-confirmed critical facts live against official docs now
> (Uniswap v4 Sepolia deployments, SaucerSwap testnet contracts, ENSIP-28 record keys/consent).
>
> **Verdict: FAIL.** The plans are excellent on citation quality and per-prize coverage, but the
> four-plan SET has unresolved internal-consistency defects on the shared contracts that both the
> Uniswap and the Hedera HARD prizes depend on. These must be closed before implementation starts;
> they are small to fix but prize-relevant if left as written. Details in §3.

---

## 1. Citation quality on prize-load-bearing facts — STRONG (re-verified live)

Every critical address / flag / record-key / encoding I could reach was independently re-confirmed
now and matches the plans:

| Fact | Plan(s) | Live re-check this review ran | Result |
|---|---|---|---|
| Uniswap v4 Sepolia PoolManager `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`; PositionManager `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4`; StateView `0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c` | uniswap, core | Fetched official `developers.uniswap.org/.../v4/deployments` (via `llms.mdx`) | CONFIRMED all three |
| Hook flags: `BEFORE_SWAP_FLAG = 1<<7`; only-beforeSwap `(uint160(hook)&0x3fff)==0x80`; allow return `(IHooks.beforeSwap.selector, ZERO_DELTA, 0)` | uniswap | v4-core `Hooks.sol` (research-cited, source URL present) | CONFIRMED |
| SaucerSwap V2 SwapRouter `0.0.1414040`, QuoterV2 `0.0.1390002`; WHBAR **contract `0.0.15057` ≠ token `0.0.15058`**; `exactInput` tuple includes `deadline` | hedera | Fetched official SaucerSwap contracts doc | CONFIRMED (incl. contract/token split; the plan correctly supersedes the research note's conflation) |
| HTS `associateToken(address,address)` / `associateTokens(address,address[])`, success code `22`, `address(0x167)` | hedera | hiero-contracts `IHederaTokenService.sol` cited inline | CONFIRMED signature source; live self-association correctly left as build gate (R-HTS) |
| LayerZero Hedera testnet EndpointV2 `0xbD672D1562Dd32C23B563C989d8140122483631d` = `0.0.4339808`, EID `40285`; Sepolia `0x6EDCE65403992e310A62460808c4b910D972f10f`, EID `40161` | core | Research notes + `04-spec-review` Mirror Node confirmation; plan mandates re-reading `eid()`/bytecode at preflight | CONFIRMED identity; pathway/DVN correctly unverified (R-LZ) |
| ENSIP-28 keys `accounts[<chain-id>]`, `accounts-chains`, `accounts[<chain-id>][<account>]`; data encodings; EIP-712 `Consent(bytes32 node,uint256 accountChainId,address account,uint256 expiresAt)`; domain `{"ENS Name Owned Accounts","1",chainId}` **no verifyingContract** | ens, core | Fetched official ENSIP-28 | CONFIRMED key format, data encodings, domain, struct |
| ENSIP-31 payment-preference `0x00010000020128000001000003aa36a700` (HBAR 8B + ETH 9B = 17B); ERC-7930 layout | ens, hedera, core | Byte-decoded from confirmed ERC-7930 layout (296=`0x0128` → refLen 02; 11155111=`0xAA36A7` → refLen 03) | CONFIRMED byte-exact; the plans use the SPEC-corrected 17-byte record, not the research note's malformed odd-length hex |
| Frozen artifact SHA-256 `c7c92cb7…feb001`; payload 9,938 / STOP runtime 9,939; offsets `[6144,3072,16,706]` | all | Matches `03-spec.md` §4 (recomputed in spec/04-review) | CONFIRMED consistent across all four plans |
| x402 Blocky402 testnet `https://api.testnet.blocky402.com`, network `hedera:testnet`, HBAR asset `0.0.0`, `/supported` feePayer discovery | hedera | Research note live `/supported`; plan forbids hardcoding feePayer | CONFIRMED |

The plans do not merely cite — they actively **correct** the research notes (WHBAR token vs contract,
malformed ENSIP-31 hex, Solidity vs TS `.toBytes()` options, `_payNative` exact-equality, 15M vs 10M
gas, COINBASE `0.0.98`, HookMiner path/OZ RC-tag), each with a source URL. No plausible-but-wrong or
uncited-on-a-critical-fact claim was found. **Citation quality is a PASS and is not the FAIL driver.**

The honestly-disclosed websearch failure (Google/Bing/DuckDuckGo blocked, no WebSearch tool) does not
affect any prize — the user's relayed requirement ("use actual docs") is met: grounding rests on live
primary docs and pinned source, which is what the docs requirement asks for.

---

## 2. Per-prize coverage — SUFFICIENT where the plans are self-consistent

- **Hedera Smartest DeFi (HARD):** `hedera.md` Task 3/6 require a real SaucerSwap trade with positive
  output and verified balance deltas (H-S2), reject Sepolia-gating/quote/transfer/simulation, and gate
  the milestone BLOCKED absent a liquid route (R-ROUTE). Guardrails (H-S3), HCS audit (H-S4), dual-chain
  determinism (H-S5) concrete. Identity (H-S6) correctly an enhancement, blocked on R-ID1/R-ID2. Honors
  judge finding #1.
- **Uniswap (3× HARD admin):** `uniswap.md` Task 6 captures U4 (public repo + license + root FEEDBACK.md),
  U5 (Developer Feedback Form linking FEEDBACK.md, user-authorized personal fields), U6 (README with
  commit-pinned exact source-line links verified by a programmatic checker). Technical U1–U3 concrete and
  correctly separate from the LZ milestone (local_core policy suffices for the prize). Honors finding #4.
- **ENS (HARD):** `ens.md` forbids hardcoding resolver/registry/BNN/adapter/account/topic/endpoint/price,
  resolves UR from `client.chain.contracts.ensUniversalResolver.address`, requires a fresh-headless live
  demo (E6), and consumes all identities from a manifest (blocks publish if absent). Honors finding #3.
  It correctly surfaces the hard `sentinel.eth` availability gate (R-ENS-NAME: `isAvailable("sentinel")`
  returned false at block 12276699) and stops for user-approved alternative — honest, not a defect.
- **Hedera Most Profitable (bonus):** `hedera.md` Tasks 7–8 honor the self-payment trap (finding #2):
  non-builder economic debit on HashScan, exclusion set, idempotency, revenue 0 allowed. Correctly scoped.

---

## 3. FAIL drivers — cross-plan consistency defects on shared contracts (MUST fix before coding)

These are not citation problems and not hidden — each plan flags "reconcile shared files before
implementation." But as written the four-plan SET is internally contradictory on contracts that
underpin two HARD prizes, and the contradiction is not resolved anywhere. Following the plans literally
would leave a required contract unowned and interface names mismatched across workspaces.

### M1 — `ContextRegistry.sol` implementation owner is circularly deferred (prize-critical)

The admitted-context registry (spec §5.1 `register/consume/revoke`) underpins Uniswap U1/U2 (no admitted
context → no guarded swap) **and** Hedera H-S1/H-S2 (no admitted context → no protective trade). Ownership
of the *implementation* is deferred in a circle:

- `core-bnn-crosschain.md` (the "shared-spine" plan) Task 4: owns only the read-only interface
  `ISentinelContextRegistry`; states "execution registry ownership belongs to **neighboring slice**." Its
  file map creates no `ContextRegistry.sol`.
- `uniswap.md` §2/§3: assigns `ContextRegistry.sol` to the "**shared-spine owner**" (= core) and says its
  constructor/venue authorization "stays with the shared-spine plan."
- `hedera.md` §1: lists `smollm-onchain/contracts/ContextRegistry.sol` among its new files "(one
  implementation owner)" yet Task 2 says the Hedera worker "consumes compiled artifacts, never builds a
  second variant."

Net: core → neighbor, uniswap → core, hedera → ambiguous. No plan unambiguously commits to building it.
**Fix:** main assigns a single implementation owner (natural choice: the core/shared-spine slice, which
already owns `SentinelBNN.sol` and `SentinelTypes.sol`) and update all three plans' file maps to match,
before any worker touches it.

### M2 — Shared interface names diverge across plans (will not compile together)

The same spec §5.2 policy-read ABI and §5.1 registry ABI are given different interface names by different
plans, so the hook/executor imports will not match the shared implementation:

- Policy read: `ISentinelPolicy` (core-bnn-crosschain) vs `IRiskPolicy` (uniswap).
- Context registry: `ISentinelContextRegistry` (core-bnn-crosschain) vs `IContextRegistry` (uniswap);
  `hedera.md` references the §5.2 interface without a firm name.

The ABIs are identical, so this is a naming reconciliation, but it is unresolved in the set and would
break cross-workspace imports (`uniswap-v4/`, `hedera-testnet/sentinel/`, `solidity/`,
`sentinel-crosschain/`) that all import the SAME shared contracts. `ens.md` is safely name-agnostic
(consumes reviewed generated ABIs) and is not implicated. **Fix:** main freezes one canonical name per
shared interface and type file and updates all plans before coding.

### M3 — Evidence / `SepoliaPolicyOApp` constructor-cycle choreography is unresolved between two plans

`core-bnn-crosschain.md` Task 6 depends on the Uniswap hook mining its CREATE2 salt against a *predicted,
not-yet-deployed* `SepoliaPolicyOApp` address (reserved-nonce choreography). `uniswap.md` §3 marks the
hook's evidence getters and this wiring as "to reconcile with the LZ owner before coding," and core
itself warns that if the hook constructor must code-check the undeployed policy, "this choreography
cannot work" and a separately deployed immutable policy-reader is a **material spec change requiring
fresh Fable review.** This is the LayerZero "load-bearing" path, which is a BRIEF requirement (not a
sponsor HARD bar), so it is not fatal to the three core prizes — but it is an unresolved cross-plan
design dependency that must be pinned (or the material-change path invoked) before the final hook/OApp
constructors are compiled. **Fix:** the core (LZ) and uniswap owners jointly confirm the hook constructor
accepts the predicted policy address without removing a security check, or escalate the immutable
policy-reader as a material change through Opus/Fable, before Task 6 of either plan.

Because M1 and M2 directly gate the Uniswap and Hedera HARD-prize build and are left contradictory
rather than assigned, the strict verdict bar ("PASS only if no prize-losing gaps") is not met.

---

## 4. Build-time threats that are correctly gated (NOT FAIL drivers, but highest-risk)

These are handled correctly by the plans (a plan cannot fabricate them); flagged so main watches them:

1. **R-ROUTE (Hedera Smartest DeFi, HARD):** no confirmed-liquid SaucerSwap V2 testnet pair is named;
   WHBAR→SAUCE is only a "candidate spike." A fresh positive quote + one real small trade must succeed
   or H-S2 is unmet. This is the single highest threat to the core Hedera prize. Correctly gated.
2. **R-ENS-NAME (ENS, HARD):** `sentinel.eth` is not available on Sepolia; E1/E6 cannot pass until the
   user approves an available alternative base name or proves authority over the existing name.
3. **R-ID1/R-ID2 (Hedera identity enhancement):** HCS-14 canonical key-order and HCS-11 `uaid:did` vs
   `uaid:aid` conflicts remain open; no "HCS-14 conformant" claim until closed with golden vectors and a
   fresh architecture/Fable pass. Correctly blocks only the enhancement, not the HARD bar.
4. **R-LZ:** real 40285⇄40161 send/receive libraries, DVNs, Executor and tinybar fee must be verified
   before any "load-bearing LZ" claim.

---

## 5. Required actions to reach PASS

1. **M1:** assign a single implementation owner for `ContextRegistry.sol`; reflect in all file maps.
2. **M2:** freeze one canonical name for the shared policy-read interface, context-registry interface,
   and shared types; update core-bnn-crosschain.md and uniswap.md to agree.
3. **M3:** pin or escalate (material-change path) the evidence/OApp constructor-cycle dependency between
   core and uniswap before the final hook/OApp constructors are compiled.

Citation quality, per-prize acceptance coverage, and honoring of all converged judge findings are
otherwise sound. Once M1–M3 are reconciled (small, coordination-level edits) and re-reviewed, the plan
set should PASS. This review covers the plan documents only; it does not waive any downstream
implementation, local-verification, live-evidence, or sponsor-recheck gate.
