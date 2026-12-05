# 06 — Fable re-review of the shared-contract reconciliation (M1/M2/M3 gate)

> Reviewer: Fable (independent implementation-plan re-review gate). Date: 2026-12-05.
> Scope: confirm ONLY whether the three FAIL drivers from `05-impl-review.md` §3 (M1/M2/M3)
> are now closed by the new authoritative reconciliation doc `00-shared-contracts.md` and the
> pointer blockquotes added to `core-bnn-crosschain.md`, `uniswap.md`, `hedera.md`.
> Method: read `05-impl-review.md`, `00-shared-contracts.md`, and all four plans in full.
> Out of scope (correctly gated as build-time risks in 05, not re-litigated here): R-ROUTE,
> R-ENS-NAME, R-ID1/R-ID2, R-LZ. Citation/per-prize coverage already PASSed in 05.

## Verdict: PASS

The reconciliation closes all three cross-plan consistency defects. `00-shared-contracts.md`
declares itself **authoritative over the four plans wherever they diverge on shared contracts**,
and the three implicated plans each carry a prominent pointer blockquote immediately above their
"Global Constraints" heading that restates the binding decisions and voids their own divergent
text. Because the override is explicit, prominent (top of each plan), and unambiguous, a worker
following the plan set would **not** end up with an unowned shared contract, mismatched interface
names across workspaces, or an unresolved constructor cycle on the prize-critical path. No new
prize-losing inconsistency was introduced (ByteChatV20 loader reuse and the dual-chain
identical-bytecode/determinism requirement are preserved — see §Sanity check).

Two residual items are housekeeping cleanups, not gate failures (§Residual); they are already
overridden by the authoritative doc and do not block the build.

---

## M1 — Single implementation owner for `ContextRegistry.sol` and the shared contracts — RESOLVED

`00-shared-contracts.md` §M1 names the **core / shared-spine slice** as the **sole** implementation
owner of `SentinelBNN.sol`, `ContextRegistry.sol`, `SentinelTypes.sol`, and all `ISentinel*`
interfaces; Uniswap and Hedera import compiled artifacts/interfaces and MUST NOT build a second
variant; and the core file map is amended to **CREATE** `ContextRegistry.sol` with its prior
disclaimer void.

- `core-bnn-crosschain.md` pointer: explicitly states this slice **OWNS and CREATES**
  `SentinelBNN.sol`, `ContextRegistry.sol`, `SentinelTypes.sol` and the `ISentinel*` interfaces, and
  that the earlier "execution registry ownership belongs to neighboring slice" statement is **void**.
- `uniswap.md` pointer: "the core/shared-spine slice owns and creates these shared contracts … this
  Uniswap slice imports them, it does not create them."
- `hedera.md` pointer: "the core/shared-spine slice owns and creates `SentinelBNN.sol` and
  `ContextRegistry.sol` … this Hedera slice imports them (it does not build a second variant)."

The circular deferral in 05 §3 (core→neighbor, uniswap→core, hedera→ambiguous) is broken: exactly
one owner is named and the other two plans are now consumers. The gate question — "would the plan
set leave a required shared contract unowned?" — is answered **no**. **Resolved.**

## M2 — Canonical interface names + single frozen location — RESOLVED

`00-shared-contracts.md` §M2 freezes the canonical names and **explicitly supersedes** the divergent
aliases: `ISentinelContextRegistry` (supersedes `IContextRegistry`) and `ISentinelPolicy`
(supersedes `IRiskPolicy`), alongside `ISentinelBNN`, `ISentinelEvaluationSource`, `SentinelTypes`.
It freezes a single location: contracts under `smollm-onchain/contracts/`, interfaces under
`smollm-onchain/contracts/interfaces/`, imported by all slice workspaces via remappings with no
duplicate struct/tuple definitions — and **supersedes** the core plan's `sentinel-crosschain/
contracts/interfaces/` placement.

- `core-bnn-crosschain.md` pointer freezes the five canonical names and voids the
  `sentinel-crosschain/contracts/interfaces/` placement.
- `uniswap.md` pointer: "Use canonical names `ISentinelPolicy` (not `IRiskPolicy`) and
  `ISentinelContextRegistry` (not `IContextRegistry`)."
- `hedera.md` pointer: "Use canonical names `ISentinelPolicy` and `ISentinelContextRegistry`."
- `ens.md`: correctly carries no pointer — it is name-agnostic (consumes reviewed generated ABIs)
  and was never implicated in M2.

Both superseded aliases are named and overridden, and the divergent interface placement is frozen to
one location. Cross-workspace imports (`uniswap-v4/`, `hedera-testnet/sentinel/`,
`sentinel-crosschain/`) now target one canonical name set and one source of truth. **Resolved.**

## M3 — Policy-read path decoupled from the severable LZ evidence cycle — RESOLVED

`00-shared-contracts.md` §M3 separates two previously-conflated dependencies:

1. **Policy-read path (core prizes — NO cycle):** the Uniswap hook takes an `ISentinelPolicy`
   address as a constructor argument; the policy contract is deployed **before** the hook is mined.
   For the core-3 / Uniswap build the policy is `LocalDemoPolicy` (deployed first, address known) →
   no constructor cycle. The LZ stretch uses `SepoliaPolicyOApp` behind the same interface.
2. **Evidence cycle (LZ stretch ONLY):** the hook↔OApp evidence binding is isolated to the LZ
   feature, resolved by the reserved-nonce CREATE2 choreography in `core-bnn-crosschain.md` Task 6
   (predict OApp address, pass to hook, router disabled until verified), with an explicit
   **material-change escalation** (Opus revise → fresh Fable PASS, never remove a security check or
   add a setter) if the hook constructor cannot accept the predicted address.
3. LayerZero is **severable** — it gates no sponsor HARD prize — so the core-3 prizes build and demo
   with `LocalDemoPolicy` while the residual cycle stays a labeled stretch.

The three plans agree: `uniswap.md`'s pointer confirms "no constructor cycle for the prize-critical
path; the LayerZero evidence reverse-leg is a severable stretch," and its body already injects the
policy via constructor and forbids a self-address hook parameter. `core-bnn-crosschain.md` retains
the reserved-nonce choreography and the material-change path in Task 6 / §6. The 05 §3 M3 concern —
an unresolved constructor-cycle choreography spanning core and uniswap — is decoupled: the
prize-critical build has no cycle, and the residual cycle is isolated to the LZ stretch with a pinned
escalation path. **Resolved.**

## Sanity check — did the reconciliation introduce a NEW prize-losing inconsistency?

No.

- **ByteChatV20 loader reuse preserved:** `00-shared-contracts.md` places the shared contracts under
  `smollm-onchain/contracts/` (where `ByteChatV20.sol` already lives) and mandates reusing the
  ByteChatV20 STOP-prefixed data-contract loader and importing `solidity/contracts/
  BinaryInference64.sol` + `ModelStore.sol`. This matches `uniswap.md` (reuse ByteChatV20 loader
  lines 93–145) and `hedera.md` (ByteChatV20 STOP/prefix/extcodecopy reference). The location choice
  does not break loader reuse.
- **Dual-chain identical-bytecode / determinism preserved:** the shared BNN is compiled once and
  deployed byte-identical on both chains with `bytecodeHash:none` and explicit source-unit names
  (core §3). File-repository location does not affect bytecode under these settings; the same compile
  is deployed twice. Moving the canonical location does not threaten the identical-bytecode
  requirement.

## Residual (non-blocking housekeeping — already overridden, recommend cleanup before/at build)

These do NOT reopen the gate; the authoritative doc + top-of-plan pointers explicitly override them.
Flagged so the implementer edits them when touching the files, to avoid a worker reading a stale
inline section in isolation:

1. **Stale inline text in `core-bnn-crosschain.md` body:** §3 file map (does not list
   `ContextRegistry.sol`; still places interfaces under `sentinel-crosschain/contracts/interfaces/`)
   and Task 4 ("execution registry ownership belongs to neighboring slice"). All void per the pointer
   and 00-doc; recommend aligning the file map to CREATE `ContextRegistry.sol` under
   `smollm-onchain/contracts/` and interfaces under `smollm-onchain/contracts/interfaces/`.
2. **Stale aliases in `uniswap.md` body:** §2/§3 still render `IRiskPolicy`/`IContextRegistry` in the
   interface block and hook/router constructor signatures. Void per the pointer; rename to
   `ISentinelPolicy`/`ISentinelContextRegistry` at implementation.
3. **Import wiring (implementation detail, not an inconsistency):** the slice workspaces must add the
   remapping to the frozen `smollm-onchain/contracts/interfaces/` location (`uniswap.md`
   `remappings.txt` does not yet list it). This is normal build setup already implied by "import via
   remappings," not a new defect.

## Gate statement

M1, M2, M3 are closed by `00-shared-contracts.md` + the three pointer blockquotes. No new
prize-losing inconsistency introduced. This re-review covers the plan/reconciliation documents only;
it waives no downstream implementation, Sonnet code review, local-verification, live-evidence, or
sponsor-recheck gate, and does not touch the correctly-gated build-time risks (R-ROUTE, R-ENS-NAME,
R-ID1/R-ID2, R-LZ). **PASS.**
