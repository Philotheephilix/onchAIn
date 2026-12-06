# Sepolia modular mirror — material spec amendment

**Date:** 2026-12-06. **Status:** AUTHORED; independent Fable PASS required before any build. This document grants no broadcast permission or gate PASS. Scope: replace only the optional Sepolia mirror's monolithic implementation/deployment shape. Existing `SPEC.md` and `IMPLEMENTATION.md` remain byte-for-byte unchanged; their previously reported review PASS does not cover this material change. No implementation, network probes, key access or Git operations during authorship.

## 1. Evidence and reason

Existing `results/scenario-costs.json` records mirror actual RPC creation estimate **36,855,304**, reviewed margin limit **44,236,364**, and `BLOCKED_SEPOLIA_MIRROR_ACTUAL_GAS_ESTIMATE_EXCEEDS_SHARED_19M_CAP`. Saved `build/SepoliaPolicyMirrorOApp.json` has runtime **23,359 B**, initcode **24,285 B**, no library link references; SHA256 `4b8da3d48600310d0779abfd72269fa33249cafc2d0ae9d4e8abe298bfda4ac5`. Source hashes agree with that capture. Supplied prior minimal same-runtime creation measurement is **36,154,025** (not a newly reproduced probe).

At observed EIP-8037 code-state pricing **1,530 gas/B**, runtime alone costs **35,739,270**; minimal creation's remaining cost is **414,755**. Full-versus-minimal delta is only **701,279**. Thus reducing constructor checks, raising fee price, passing a legacy fork test, or merely staying below EIP-170's 24,576 B cannot solve the unchanged **19,000,000 total transaction gas ceiling**. Root cause is monolithic runtime code-state cost under the observed network gas regime. Do not raise/bypass the shared cap or replace the production payload with a smaller test contract.

## 2. Selected architecture and immutable trust boundary

Deploy three ordinary stateless contracts, then one `SepoliaPolicyMirrorOApp` facade. No proxy, upgrade, mutable implementation, delegatecall, fallback dispatcher, local policy setter, module storage, module owner, selfdestruct, arbitrary target/selector or generic execution API. Hedera source stays unchanged, including its current deployment cost and source-side setup semantics.

| Unit | Exact responsibility | Forbidden responsibility |
|---|---|---|
| Mirror facade | Pinned official OApp/OAppOptionsType3 inheritance; endpoint/peer authentication; fixed local40161/remote40285/type2; original public ABI, admin/reporter checks, bindings/finalization, all persistent state/events, policy application, quote/native-payment/send | No policy install except authenticated `_lzReceive`; no module replacement |
| `MirrorTransportView` | Stateless current endpoint/library/ULN/Executor/options validation; original local-config digest and cap checks, using the **facade address** | No endpoint configuration, quote/send, authentication or state mutation |
| `MirrorPolicyCodec` | Canonical bounded type1 decoding, structural/identity/bounds/duplicate-subject validation, snapshot hash and blocked-key derivation; original policy/evidence envelope encoding | No policy storage/application, GUID decisions or authorization |
| `MirrorEvidenceView` | Original hook/router/token/pool binding checks, context checks, rejected recomputation checks, allowed/stored evidence authenticity and BNN recomputation, canonical evidence ID/validation | No records, reporter authorization, sending, policy changes or receipt-proof claims |

Alternative external libraries/delegatecall would require shared storage and preserved caller-context auditing; rejected here. Separate mutable policy/evidence stores would widen authority and change trust/ABI; rejected. STATICCALL contracts keep all state/authorization in one address while relocating read-only code.

**Pins without changing the existing constructor ABI:** modules have parameterless constructors. After their successful receipts and exact runtime verification, the reviewed facade build incorporates three generated address and expected-runtime-keccak256 constants; its constructor copies them into private immutables and verifies nonempty code/exact codehash. Constructor remains `(address endpoint,address owner,ISentinelBNN bnn,address reporter)`. Addresses are not caller-selected constructor parameters. Generated constants are part of the source/settings/artifact hash reviewed before facade deployment, never loaded from mutable registries. Each operational module call checks the corresponding immutable codehash; `validateLocalSetup` checks all three. Drift/missing code/revert/malformed return fails closed. No repinning after construction. Pinned endpoint/BNN/localEid/remoteEid/reporter and existing owner semantics remain as before; owner may administer base transport, not modules or local policy.

These are ordinary contract calls, **not solc external-library linking**. Creation/deployed `linkReferences` must be empty; unresolved placeholders are a build failure. A separate immutable-link manifest records constant source identifiers, addresses, exact runtime hashes, creation artifacts and constructor immutable-reference offsets. Do not silently substitute libraries; that would require another material review.

## 3. Internal module interfaces and call context

Use imported canonical `SentinelTypes`/LayerZero `Origin`; no alternate tuples. All following functions are `external view`, except envelope/key/ID helpers may be `external pure`. Module outputs are advisory until facade checks and commits them. Reverts bubble on transactional paths; readiness catches all dependency failures via the existing external self-call pattern.

```solidity
// Shared memory input: all fields explicitly populated by facade, never user supplied.
struct MirrorView {
    address app; address endpoint; address bnn;
    uint32 localEid; uint32 remoteEid; uint16 outboundType;
    bytes32 peer; bytes options;
    address source; address registry; address router; bytes32 poolId;
}
interface IMirrorTransportView {
    function validateTransport(MirrorView calldata v) external view returns (bool);
    function localConfigHash(MirrorView calldata v) external view returns (bytes32);
    function checkCap(MirrorView calldata v, uint256 length) external view;
}
interface IMirrorPolicyCodec {
    // Structural validation permits expired TTL for stale packets; facade enforces
    // future TTL only when returned version exceeds its stored version.
    function decodePolicy(bytes calldata packet, address bnn)
        external view returns (SentinelTypes.PolicySnapshot memory, bytes32 bodyHash);
    function blockedKeys(SentinelTypes.PolicySnapshot calldata p)
        external pure returns (bytes32[] memory);
    function envelope(uint16 kind, bytes calldata body) external pure returns (bytes memory);
}
interface IMirrorEvidenceView {
    function validateBinding(address app, address bnn, address source)
        external view returns (address registry, address router, bytes32 poolId);
    function rejected(MirrorView calldata v, SentinelTypes.PolicySnapshot calldata policy,
        bytes32 contextId, uint64 expectedVersion, bytes32 failedTxHash)
        external view returns (SentinelTypes.EvaluationEvidence memory);
    // Empty savedRejected selects the bound hook; otherwise decode saved canonical
    // abi.encode(EvaluationEvidence). Never accept caller-provided evidence on facade.
    function evidence(MirrorView calldata v, bytes32 id, bytes calldata savedRejected)
        external view returns (SentinelTypes.EvaluationEvidence memory);
}
```

Transport module uses endpoint getters with `v.app` as OApp key, not `address(this)`: effective send/receive libraries, configs, default-vs-explicit receive grace, options and supported EID checks retain `SentinelOApp.sol` semantics. Digest remains **exactly** `SENTINEL_LZ_LOCAL_SETUP_V1`/original ordered fields, including facade address and current binding; module pins are additional readiness checks, **not** a digest schema change. Binding checks require hook.policy()==v.app, exact existing tokens/flags/manager/router/pool and BNN/registry coherence. Modules use explicit parameters, never `msg.sender` as owner/reporter/actor/OApp, and make only static dependency calls. `block.chainid`, timestamp and block.number are same-chain current context. No ETH/value reaches modules. No module callbacks into facade are needed; no external call occurs inside state-commit loops.

Facade retains official base `lzReceive` endpoint+peer authentication and then fixed srcEid check **before** module decode; public module calls cannot deliver or apply anything. It computes original `keccak256(abi.encode(origin,keccak256(message)))` GUID identity, preserves identical duplicate no-op/conflict rejection, validates stale packet structure but not stale TTL, applies only strictly higher future-TTL complete snapshots, clears old block keys, and stores first Origin/body hash atomically. `_ready()` precedes apply/quote/send/recompute. Reporter check occurs before rejected computation/send; owner check before one-time bind/finalize. Events emit from facade, not modules. Quote/send retain empty caller options, identical payload/enforced options, native-only exact payment, fixed destination and owner refund. Binding once and finalization once remain irreversible; config exact restoration alone can regain readiness.

Evidence module reproduces all checks in `SepoliaPolicyMirrorOApp.sol`/`PolicyState.sol`: canonical ID and status/provenance/hash/score bounds; context chain/actor/router/pool/model/schema/input bounds; rejected requires live unconsumed/unrevoked context, nonzero failedTxHash, live current nonzero expected policy, no actor/venue block and recomputed score>cutoff. Facade supplies its own complete stored snapshot; module checks its block entries rather than reading module storage. Allowed path reads only bound hook, exact allowedEvidenceId and consumed context. Historical saved evidence transport recomputes/authenticates input but does not add current policy/context TTL/version requirements. Historical failedTxHash stays worker-attested, never contract-verified receipt proof.

## 4. Exact project storage and ABI contract

New deployment only, **not** a migration/upgrade of deployed storage. Do not edit shared `SentinelOApp.sol`/`PolicyState.sol` in a way that changes Hedera source; create mirror-specific composition in the later build. Official OApp/OAppOptionsType3/Ownable base storage remains compiler-allocated with pinned inheritance/order/dependencies. No custom ordinary state declarations can interleave with base layout; endpoint, BNN, reporter, EIDs, outbound type and three module addresses/hashes are immutables, not storage.

All mirror project state uses one namespace base slot `S = keccak256("onchain.sentinel.sepolia.modular-mirror.storage.v1") - 1` modulo 2^256. Require compiler layout and collision assertions against base storage at build gate. Explicit slots below; scalar fields each occupy a whole slot (no packing):

| Offset from S | State / representation |
|---|---|
| 0 | finalizedLocalConfigHash: bytes32 |
| 1 | finalized flag: uint256, only 0/1 |
| 2–5 | evidenceSource, registry, router (addresses), poolId(bytes32) |
| 6–10 | policy modelHash(bytes32), schemaHash(bytes32), version(uint256 constrained uint64), validUntil(uint256 constrained uint64), allowCutoff(uint256 constrained uint16) |
| 11 | canonical `abi.encode(PolicySnapshot)` bytes, standard Solidity bytes storage |
| 12 | bytes32[] active blocked keys, standard array storage |
| 13 | mapping(bytes32=>bool) blocked; key original chain/kind/id hash |
| 14 | mapping(bytes32=>bytes) rejected, canonical abi.encode(EvaluationEvidence) |
| 15 | mapping(bytes32=>bytes32) first policy GUID identity |
| 16 | mapping(bytes32=>bytes) canonical abi.encode(Origin) |
| 17 | mapping(bytes32=>bytes32) policy body hashes |

Mappings use `keccak256(abi.encode(key,S+offset))`; dynamic arrays/bytes use standard Solidity hashed payload slots. Encoding is not a new wire schema; decode uses canonical types. Constructors zero-initialize namespace; cached scalar/snapshot/block keys always update in the same authenticated transaction. No module writes any slot. Build must demonstrate emitted storage access matches this table (including explicit full-slot scalars), publish base compiler storageLayout and immutableReferences, and reject collision/layout drift.

**Preserve full facade public ABI** against current artifact: original four-argument constructor; owner/OApp/admin/options/endpoint/peer getters and methods; bnn/reporter/EID/type; evidenceSource/registry/router/poolId; policyState/isBlocked; finalizeSetup/setupReady/localConfigHash/finalizedLocalConfigHash/validateLocalSetup; bindEvidenceSource/recordRejectedEvaluation/getRejectedEvidence/quoteEvidence/sendEvidence; policyOrigins(guid) with original srcEid/sender/nonce return order; policySnapshotHashes(guid); original events/errors and selectors, including inherited base ABI. Explicit getter wrappers replace previous compiler getters where necessary. No new public module management/readiness bypass ABI. Preserve policyState version0 when not ready while other diagnostics remain stored. Compare full constructor/function/event/error ABI mechanically; internal modules are not substitutes for the facade API.

## 5. Gas and cumulative budget gates

Every creation, including **each module, facade, source, router, factory hook and registry**, must have fresh actual destination-network estimate of its **exact final initcode/constructor/from/value**, plus existing review margin, **<=19,000,000**. The captured margin convention is `floor(estimate*6/5)+10,000`; retain it (or any stricter unchanged shared authority rule), never reduce margin to pass. With that convention raw estimate must be <=15,825,000. Neither local legacy gas nor runtime-byte arithmetic is an estimate substitute.

Design target **<=10,000 runtime bytes per new Sepolia unit**; all four units must remain below the requested 10–11 KB design band. **Unproven until compile and actual estimate.** At 11,000 B, code-state alone is16,830,000 and 20% margin already exceeds19M; therefore even 10KB may fail once constructor/calldata/initcode/storage costs are included. EIP-170/EIP-3860 remain independent checks. Do not assume a fixed four-way split succeeds: if any unit exceeds target/gate, stop; materially different split/interfaces need fresh Fable review. Added calls/encoding may raise destination receive gas; remeasure64-old+64-new and recompute enforced receive options/fees before finalization/first send. No lowering safety options to recover cost.

Mission ceilings remain **0.04 ETH total /60 HBAR total**, including all prior spent, unresolved held and other reservations; no reset or separate ledger. Historical cost capture: Hedera spent21.96507016 + held6.86682246 leaves **31.16810738 HBAR** before new reservations; Sepolia spent868,297,617,025,625 wei + held23,902,420,868 leaves **39,131,678,480,553,507 wei**. These supersede older planning numbers only as historical observations, not current balances/permission to spend. Source creation estimate4,232,004, margin5,088,404; captured conservative liability **9.31177932 HBAR** remains required, leaving at most21.85632806 HBAR from that capture before wiring/packets/HCS/other changes. Reconcile actual current shared coordinator liabilities before planning any funded action. Do not treat source as already paid unless a real receipt/journal proves it.

Reserve all four new Sepolia creations separately, plus unchanged source/gate/config/bind/finalization/LP/approvals/revocations/trades/expected failure/native messages/HCS and held liabilities. Use current fee ceilings and exact chain units (Hedera ABI tinybar, RPC conversion once). Successful module receipts are spent even if facade fails; reconcile actual refunds/charges without double-counting worker prepayment. Combined feasible gas is not sufficient-budget evidence. Shared ledger/session identity and no-reopen-after-review semantics from existing deployment interface remain unchanged; external ledger change invalidates the reviewed plan and requires fresh reconciliation/review, not a reset.

## 6. Staging, verification and failure handling

1. Independent Fable reviews this exact amendment SHA plus unchanged parent hashes. PASS precedes build. Build only affected mirror/module/compiler/deployment-interface/tests; no broad repo changes, source redeployment/refactor, gate artifact changes or frontend work for this amendment.
2. Compile pinned modules first; publish source/settings/compiler/ABI/initcode/runtime/size/hash artifacts, base/project layouts and empty link references. Perform targeted local/fork tests and independent Sonnet review; estimate all final module creations on current Sepolia network, budget/reserve through existing authority and review manifests before any execution.
3. Deploy modules sequentially under existing exclusive chain-scoped nonce/session locks; verify each status1/contractAddress/from/nonce/constructor/artifact/exact runtime+codehash before continuation. No facade or optional gate can become ready at this stage. A partial result is incomplete, not success.
4. Freeze actual module addresses/runtime hashes into reviewed facade constant source, compile facade, publish immutable-link manifest and patched-runtime hash. Run targeted tests/review again on this **final linked artifact**, obtain current actual facade estimate/margin and cumulative remaining-mission reservations. Verify Hedera source unchanged artifact/cost gate. No facade broadcast until all pass.
5. Deploy unchanged Hedera source and final Sepolia facade in staged reviewed plans; existing deployment order between those two is not a trust dependency. Verify full runtime with exact immutable values, getters/ABI/codehash pins; fresh facade is unbound/unfinalized/version0. Never use wildcard immutable normalization as sole runtime evidence: reconstruct expected runtime with manifest-pinned immutable bytes and compare exact code/hash. Verify modules independently too.
6. Only now reserve new **post-module/facade** Sepolia nonceN and retain original routerN/factory-hookN+1/registryN+2 sequence without intervening transactions. Then original one-time router/mirror binding, pool funding, explicit transport config/readback and one-time approved digest finalization. Source/remote pathway gates and original non-circular bootstrap/real X/Y/reverse/HCS acceptance remain unchanged.

Any failed estimate/quote, codehash mismatch, wrong address, nonce/config/budget drift, status0, timeout, replacement or ambiguous receipt **stops before next action**. No automatic retry, redeploy, cap increase, nonce substitution, alternate module, second bind/finalize or policy seed. Retain all paid receipts/held reservations; release only through existing authority after proven reconciliation. Resume only from verified exact successful modules/artifacts/receipt state under a fresh reviewed remaining-stage plan; an unknown transaction is held/pending, not replayed. Confirmed failure may permit a separately reviewed new creation plan using verified immutable module receipts, but never an automatic resend. Wrong immutable pins require abandoning the unusable facade; replacement optional lane requires material review and remaining budget, not upgrade. Exact transport restoration is the only existing readiness recovery. Live packet retry after setup failure remains a manually reconciled, explicitly reviewed operation under original delivery semantics, not a new auto-retry loop.

## 7. Targeted test strategy and acceptance

- ABI equality against captured facade artifact; canonical policy6528B/evidence512B, duplicate/trailing/malformed bytes, <=64 subjects, chain/type/address shape, exact evidence ID/status/provenance/input/score tests. No new wire version.
- Endpoint/base peer auth and fixed remoteEID; direct calls to each module cannot mutate facade or install policy. Mirror owner cannot apply; reporter cannot bind/finalize; module code absent/drift/reverts/bad return makes setupReadyfalse/policyState.version0 and project paths reject. Wrong facade/app address checks expose module-context confusion.
- Namespace/base collision/layout and cached/full-snapshot consistency;64-old+64-new clear/replace; stale expired structural validation, duplicate GUID identity/conflict, monotonic no resurrection, atomic revert with no changed storage. No calls inside commit loop.
- One-time correct binding/finalization; all original transport/grace/DVN/options/cap/effective-config/digest checks; every dependency getter failure failclosed; exact config restore only. Digest golden equality with existing SentinelOApp implementation for identical inputs.
- Original allowed durable evidence/current rejected recomputation/historical transport/worker-attested provenance tests, BNN actual recomputation and wrong hook/router/pool/token bindings. Exact native value/empty options/refund behavior unchanged.
- Targeted pinned Sepolia fork integration with actual existing BNN/v4 artifacts and final facade+modules: original N/N+1/N+2 binding cycle, baselineY durable trade/evidence, unchanged-X policy-only denial/rollback, reverse quote and old-pool/LP preservation. Fork endpoint impersonation or balance override remains **fork-only**; it proves neither live worker delivery nor current-network EIP-8037 creation affordability.
- Current-network **read-only estimates** are separate G3 records for every exact creation, including from/address/hash/block/fee/margin/budget. Compilation, size arithmetic, fork success and historical capture never substitute. No probes or test runs performed for this docs task; runtime tests **N/A**.

Acceptance for later implementation: exact immutable-linked artifacts/layout/ABI verified; each actual estimate+margin<=19M; total spent+held+remaining reserved mission<=0.04ETH/60HBAR; unchanged source/gate budgets included; targeted tests plus independent Sonnet review PASS; final runtime pins verified. Live completion additionally requires **all original SPEC§9** receipt/delivery/X/Y/HCS/headless gates, not merely module deployment. Independent Fable PASS on this amendment is required first; nothing here asserts build feasibility or live success.

## 8. Exact precedence over prior reviewed documents

Parent SHA256 anchors: `SPEC.md` **8dca241a14109b46b4e66ec48d0b89114f4744f747eda4efe7029990611ccb55**; `IMPLEMENTATION.md` **25f4642a77e728122a4c706b8ac208167a8cc6cf62843c8cd7db996988d1e179**. Parent prose status labels are historical; reported earlier PASS applies only to those bytes, not this architecture.

Only these clauses are superseded, and only to the stated extent:

| Original exact clause | Replacement / boundary |
|---|---|
| SPEC§2 table “New Sepolia component: SepoliaPolicyMirrorOApp” | One ABI-compatible state-owning facade plus three pinned stateless modules; unchanged functional role |
| SPEC§3 “SepoliaPolicyMirrorOApp: ISentinelPolicy + OApp” and four-argument constructor | Public ABI/constructor unchanged; internal composition/storage becomes §§2–4 here, not shared PolicyState inheritance |
| SPEC§4 “Deploy H source and S mirror first; verify immutable endpoint/BNN/owner/reporter/getters” | Deploy/pin modules before facade; source and facade verified before optional gate; routerN/N+1/N+2 unchanged with N captured afterward |
| SPEC§5 “New OApps compile Shanghai” | Unchanged compiler/EVM pins also apply to modules/facade; Shanghai does not imply legacy network gas pricing; exact runtime gas gates in §5 here |
| SPEC§8 deployment reservations and G1/G2/G3 clauses | Extend to each module, final constant-linked facade and remaining-stage review; retain19M ceiling/margin and cumulative mission authority |
| IMPLEMENTATION Architecture “Deploy source/mirror OApps first” and Global Constraints source/mirror code-first nonce sequence | Insert module deployments/constant-pinned facade build before optional gate; preserve actual N/N+1/N+2 and binding sequence |
| IMPLEMENTATION File map production contracts/compiler/deploy-oapps artifacts; Task1 implement PolicyState internal-only validation/replacement; Task2 mirror evidence code; Task3 deployment manifest; Task4 deploy both OApps | Only Sepolia work expands to modules/mirror-specific namespace/constant-link manifest and staged exact estimates; Hedera shared contracts remain unchanged; task gates extend per this document |

**All other clauses unchanged**, particularly SPEC§1 preservation, §2 frozen model/tokens/gate artifacts, §3 full ABI/auth/EID/delivery-only apply/one-time binding+finalization/dynamic readiness/exact digest, §4 gate nonce cycle, §5 transport/units/bootstrap, §§6–7 real enforcement/evidence/HCS, §8 no financial reset and gates, §9 live/headless acceptance. No authorization to alter parent docs, source BNN/policy authority, existing deployment/financial limits, private journals, old lane, gate artifacts or frontend.

**Unresolved technical gates, not user questions:** whether the four compiled units (especially inherited OApp facade) fit<=10KB and actual margin<=19M; exact compiled base-layout/collision/ABI/immutable offset proof; final artifacts/module addresses/hashes; additional call overhead and receive option/quote costs; current shared remaining-mission budget including unchanged source; current-network exact creation estimates and external pathway readiness. These must be proven or stop. A different split, delegatecall/library scheme, constructor/ABI change, digest change, weaker checks or gas-cap change is material and requires fresh Fable PASS before building.
