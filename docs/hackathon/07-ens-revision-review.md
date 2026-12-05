# 07 — ENS Model-Directory Revision Review (independent Fable gate)

> **Verdict: PASS** (fresh gate; prior PASS treated as stale/superseded).
> Scope: the MATERIAL revision turning the ENS slice from a chain-selector fleet into a live
> on-chain **model directory** (root → model subnames → per-model records → live resolution that
> routes real inference calls). Reviewed: `BRIEF.md`, `research/ens-ensv2.md`, `01-architecture.md` §8,
> `03-spec.md` §9 + E1–E10, `impl/ens.md` (changelog + tasks), `impl/00-shared-contracts.md`.
> Document review only — no code, deploy, or transactions. Date: 2026-12-05.

---

## Decision

The revised ENS design **still qualifies for the ENS prize** and introduces **no prize-losing defect**.
The model-directory reframing is a genuine strengthening of the identity/discoverability story, not a
cosmetic rename. All three non-negotiable invariants hold:

- **No hard-coded values** — HOLDS.
- **ENSIP-28 is association/verification ONLY, never a payment/swap/inference/call target** — HOLDS.
- **EAC claim is honest** (per-name scope-in-shared-resolver is correctly declared unsupported; dedicated
  resolver per model; `owner_only_wildcard` fallback with E7 marked incomplete) — HOLDS.

No `mustFix`. Three non-blocking build-verify recommendations are listed at the end.

---

## ENS HARD bars

### HARD-1 — ENS must OBVIOUSLY improve identity/discoverability (not cosmetic)
**PASS.** The root becomes a live directory index (`agent-context` JSON v2 with `models[]` and
`routes[{task,model,chainId}]`). Task selection is driven by the **resolved** route table, not a
hard-coded dropdown (arch §8.6 step 1; spec §9.5). The selected model subname's ENSIP-19 record is the
address the app actually calls for inference (`addr(node, coinType)` → `eth_call`). That is load-bearing
discovery: ENS resolution picks which contract runs. The revision also requires an authorized route/record
edit to change the actual inference call **after refresh without rebuild** (E5, arch §8.6 step 5), which
demonstrates the directory is the live control surface, not decoration. This clears the bar more
convincingly than the prior chain-selector design.

**≥2 distinct real models:** required and enforced. `risk-bnn.<BASE_NAME>` (BNN, `risk-classification`,
enforcement) + a second distinct artifact (candidate `ByteChatV20.nextToken(bytes)→(uint16,int32)`,
advisory). Spec §9.1/§9.2 and E5 explicitly state **BNN twins = one model**, two aliases/mocks/dummy
bytecode do not count, and distinct `model-hash` (full artifact SHA-256) is mandatory. Second-model
artifact/tokenizer/conformance/deployment is correctly deferred to an upstream build gate (R-ENS-MODEL),
and its absence is honestly declared to **block E5/E6/E8** rather than be faked.

### HARD-2 — Names resolve on Sepolia; functional demo + working LIVE link; NO hard-coded values
**PASS (spec level).**
- Universal Resolver is sourced solely from `client.chain.contracts.ensUniversalResolver.address`, fail
  if unavailable (arch §8.6; spec §9.5). The research note's own manual UR snippet that hardcodes the proxy
  literal is explicitly called out and rejected (impl §1 corrections).
- E2 mandates a production dependency-graph/source/bundle audit (`scripts/check-no-hardcodes.ts`) finding
  **no** literal registry/resolver/model/adapter/account/topic/endpoint/schema-URI/model-hash/task→model
  map/price, and **no owner-manifest or failed-resolution fallback**. Model ABI must come from the
  integrity-checked resolved schema, never a name/kind→ABI table.
- Allowed bootstrap (user-chosen name input, transport, chain-library metadata, protocol ABIs, generic
  bounded codecs) is correctly carved out — this is the ENS tutorial's own guidance, not a loophole.
- Live link (E6) is hosted HTTPS + fresh headless real-RPC, both model calls + BNN twin proof, no record/
  model mocks; video-only/local-only explicitly disqualified. Actual hosting/registration is correctly a
  build gate (R-ENS-NAME, R-MCP/HOST), not a spec defect.

### HARD-3 — ENSIP-28 owned-accounts association/verification ONLY
**PASS / HOLDS.** The never-a-target rule is stated redundantly and consistently across arch §8.5, spec
§9.4, and impl §4: *"Never derive any payment/swap/inference/call target from `accounts[...]`."* Strict
separation is explicit: root ENSIP-19 → payee; root ENSIP-31 → payment chain/asset; **child** ENSIP-19 →
inference contract; validated root context → adapters/registry/policy. The revision did not reroute any
call/payment through the association list. Literal associated addresses stay visible (no name substitution,
per the standard). Consent verification (EIP-712 domain `{name:"ENS Name Owned Accounts",version:"1",
chainId:11155111}`, no `verifyingContract`, 2-year window, EOA/ERC-1271 `0x1626ba7e` on the account's chain,
Hedera secp256k1 alias preflight via Mirror Node) matches research §3. Single-bad-account isolation
preserved.

### HARD-4 — ENSIP-19 coinTypes + 17-byte ENSIP-31 payment preference correct
**PASS.** Independently recomputed:
- Sepolia coinType `11155111 | 0x80000000` = **`0x80aa36a7`** ✓
- Hedera testnet coinType `296 | 0x80000000` = **`0x80000128`** ✓
- HBAR entry `0x0001000002012800` = **8 bytes** ✓; Sepolia ETH entry `0x0001000003aa36a700` = **9 bytes** ✓;
  concatenation `0x00010000020128000001000003aa36a700` = **17 bytes** ✓ and equals HBAR‖ETH ✓.
The revision explicitly supersedes the research note's malformed odd-length string
(`0x000100000201280000010000030AA36A700`) — a real correction. Whole-record validation (malformed entry
invalidates all), "order ranks chains for same asset" semantics, and Hedera-as-EIP155-EVM-296 (not an
unconfirmed native CAIP-350 profile) are all stated correctly.

### HARD-5 — EAC honesty
**PASS / HOLDS.** The design correctly states (arch §8.3, spec §9.6, impl §1 corrections, grounded in
research §§5–6): PermissionedResolver grants are selector + key/coinType scoped, **DNS name/value ignored**,
and apply to **every name on that instance** — so per-name scope within a shared resolver is **not**
supported. The isolation mechanism is therefore a **dedicated PermissionedResolver per model** behind a
UserRegistry subtree. Where dedicated-instance/UserRegistry/grant verification cannot be achieved within
budget, the design degrades to `owner_only_wildcard` with **zero agent grants** and E7 explicitly
**incomplete** — no shared-resolver `grantRootRoles`/all-setter shortcut, no false self-maintenance claim.
Honesty is reinforced by requiring a test that proves the shared-instance grant **has no name scope** (same
key on another name sharing the instance *would* be editable). This is exactly the correct, non-overclaiming
posture.

---

## Acceptance criteria E1–E10

| # | Checkable? | Assessment |
|---|---|---|
| E1 root/name/subtree | Yes | User-approved available root + real authority/registration/resolver receipts; ≥2 model entries with resolver/expiry/owner evidence or labeled wildcard. `sentinel.eth` never assumed owned. Concrete. |
| E2 no hardcodes | Yes | UR-only reads + production graph/bundle audit; explicit allow/deny lists. Strongly checkable. |
| E3 exact record schemas | Yes | Root v2 + model v1 keys enumerated; ENSIP-27 node schema kept separate from inference I/O; MCP/A2A/ENSIP-25 only when real. Checkable. |
| E4 binary/target semantics | Yes | 8+9=17 byte round-trip + full-record-invalidation; strict payee/model/adapter separation; ENSIP-28 never a target. Checkable (verified above). |
| E5 directory/update | Yes | ≥2 unique real models, twins-not-double-counted, live route/record edit changes actual call after refresh without rebuild; foreign-root/default/duplicate fail closed. Checkable. |
| E6 working live link | Yes | Hosted HTTPS, fresh headless real-RPC, two live model calls + twin proof + action preview; video/mock/local disqualified. Checkable (build-gated). |
| E7 isolated EAC | Yes | ≥2 dedicated resolvers, exact key/coinType grants, positive update + forbidden-scope + revocation evidence; honest `owner_only_wildcard`→incomplete. Checkable. |
| E8 two real models + routing | Yes | Route→child ENSIP-19 address→I/O schema→real inference for BNN and distinct second model; raw returns/blocks recorded; mock/alias fail. Checkable. |
| E9 multichain frozen identity | Yes | Explicit setter receipts + UR readbacks for `0x80AA36A7`/`0x80000128`; `model-hash` = full SHA-256 = artifact/descriptor; delegate cannot mutate frozen hash/schema. Checkable. |
| E10 optional mainnet | Yes | Claimed only with real mainnet receipts; never conflated with required two-model flow or EAC milestone. Checkable. |

All ten are concrete and testable. Prize-load-bearing facts (record keys, coinTypes, 17-byte encoding,
resolver/registry mechanics, subname creation, ens-cli commands, EAC scope) are cited to official ENS
docs / pinned contract source throughout both arch §8 and spec §9.

---

## Consistency with 00-shared-contracts.md and other slices

**Consistent.** The ENS slice declares it **imports generated artifacts** of the canonical
`SentinelBNN`/`ContextRegistry`/`SentinelTypes`/`ISentinel*` owned solely by core under
`smollm-onchain/contracts/` and `interfaces/`; it creates **no** duplicate interfaces, no new core/venue
deployment obligations, and does not alter the policy/OApp constructor choreography (spec §9 header; impl
§Spec). The BNN is correctly treated as the **shared contract listed as one model** with its Sepolia +
Hedera **twin addresses** (`risk-bnn.<BASE_NAME>`), satisfying M1/M2. The second model is **advisory only**
and explicitly **never** replaces the immutable hook/executor BNN or gains trading authority — so the ENS
revision does not disturb the Uniswap/Hedera/core enforcement paths. `ISentinelBNN.evaluate(uint64[3])`,
`model-hash`/`schema` getters and the `uint64x3-v1` codec all agree with the canonical ABI.

---

## Build-time risks (correctly gated — NOT counted against this gate)

Per instruction, these are not re-litigated as spec defects; the design gates each honestly: actual
registration of a user-chosen available name (R-ENS-NAME), `sentinel.eth` taken → user picks a name,
schema/IPFS hosting + CID retrieval, hosted live URL (R-MCP/HOST), second-model deployment/conformance
(R-ENS-MODEL), ENS CLI/factory/proxy-init compatibility (R-CLI), registrar token/price (R-ENS-PAYMENT),
EAC live grants (R-EAC). All degrade honestly or block the relevant criterion rather than fabricate.

---

## Non-blocking recommendations (advisory, not mustFix)

1. **`class="Contract"` vocabulary.** The research note only shows `class="Agent"` as an ENSIP-27 example;
   the design chose `"Contract"` (honestly avoiding an invented `"Model"` class). Confirm `"Contract"` is a
   permitted ENSIP-27 class value at build; if the vocabulary is open/free-form, note that explicitly. Low
   risk — ENSIP-27 is a minor record and the discoverability bar does not hinge on it.
2. **ERC-7930 ChainType `0x0000` for EIP-155** is singly-sourced in the research note. It is internally
   consistent across both docs, but re-verify against ERC-7930 / CAIP-350 before publishing the
   payment-preference. Not prize-load-bearing for ENS core (payments are optional for the ENS deliverable).
3. **`grantSetterRoles` + "generic `grantRoles` disabled"** is a claim beyond the research note's text
   (which showed `grantRootRoles`). The design cites pinned contract source and flags it verify-first under
   R-EAC; keep that as a hard build-time check before any delegation claim.

---

## Summary

- **Verdict: PASS.**
- **Strengths:** model-directory with live route→resolve→call is a clearly non-cosmetic discoverability
  improvement; ≥2-distinct-real-models rule with twins-not-double-counted; exact-and-verified coinTypes
  and 17-byte ENSIP-31 record (research's malformed string corrected); rigorous no-hardcode posture
  (UR-from-chain-metadata + production bundle audit); honest EAC degradation; clean consistency with
  00-shared-contracts (BNN = one shared model, second model advisory-only, no duplicate interfaces).
- **mustFix:** none.
- **Invariants:** no-hard-coded ✓, ENSIP-28-not-a-target ✓, EAC honesty ✓ — all hold.
