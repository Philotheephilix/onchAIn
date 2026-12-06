# Immutable library mirror — material follow-up amendment

Date: 2026-12-06. Status: AUTHORED, independent Fable review required before implementation. No broadcast authority or implementation PASS. Scope is only the optional Sepolia mirror implementation boundary; no shared financial-source, existing gate/pool, model, token, source OApp or frontend changes.

## 1. Evidence, anchors and stop rule

Parent SPEC SHA256: `8dca241a14109b46b4e66ec48d0b89114f4744f747eda4efe7029990611ccb55`; IMPLEMENTATION: `25f4642a77e728122a4c706b8ac208167a8cc6cf62843c8cd7db996988d1e179`; MODULAR-MIRROR-AMENDMENT: `8d0394a8fccf8d620e5e5cbdd17b04bae109f0f04fbb3559e1962829ac335c28`. Those files remain byte-for-byte unchanged. Prior Fable PASS covers the prior amendment only, not this change.

The stopped STATICCALL implementation compiled at solc0.8.30, Shanghai, viaIR, optimizer200: facade14,458 runtime bytes; Transport6,078; PolicyCodec2,570; EvidenceView7,094. Facade code-state alone at observed1,530 gas/B is22,120,740 gas: impossible under unchanged19M total cap. Actual module estimates were9,683,893 /4,216,248 /11,268,226, margins11,630,671 /5,069,497 /13,531,871. They do not prove facade affordability.

Bounded in-memory attribution found official OApp+OAppOptionsType3 minimum footprint3,618B. Write-only relocation still left11,565B; relocation including context/digest/payload left10,883B. Relocating namespace operations and associated Origin/evidence decoding, snapshot/context encoding and cap helpers produced a **9,760B facade boundary experiment**. Stub library bodies were not full implementations; their size, semantics, linked constructor costs, runtime pins and live affordability were not proven. This measurement is evidence for the chosen boundary, never acceptance or an estimate substitute. The stopped facade source hash is `ab7027cd174f7c635b9ae21f17bb763fe475d95dadc5eba2c056f41b445128c6`; it remains quarantined and not execution-ready.

Implement exactly the facade plus three libraries below. Compile complete units early. If any complete library/facade fails the unchanged actual creation estimate+margin gate, stop with evidence. No fourth library, reduced checks, changed interface/ABI, mutable dispatch, optimizer/settings substitution or cap increase without another material amendment and independent Fable PASS.

## 2. Fixed split and interfaces

Deploy exactly three Solidity external libraries, then an ABI-compatible state-owning `SepoliaPolicyMirrorOApp` facade. This is compiler-generated external-library DELEGATECALL, not a proxy. No independently deployed STATICCALL modules are required in the replacement topology.

Use canonical SentinelTypes and official Origin. All libraries share one reviewed namespace accessor definition with the exact prior offset table. No library ordinary storage, module owner, initializer, setter, selfdestruct, create/create2, value transfer, outbound endpoint send or arbitrary execution API.

```solidity
interface IMirrorFacadeRead {
    function endpoint() external view returns (address);
    function bnn() external view returns (address);
    function localEid() external view returns (uint32);
    function remoteEid() external view returns (uint32);
    function outboundType() external view returns (uint16);
    function peers(uint32 eid) external view returns (bytes32);
    function enforcedOptions(uint32 eid, uint16 kind) external view returns (bytes memory);
}

// MirrorPolicyStateLib
function applyPolicy(Origin calldata origin, bytes32 guid, bytes calldata packet) external;
function policyOrigin(bytes32 guid) external view returns (uint32, bytes32, uint64);

// MirrorSetupLib
function localConfigHash() external view returns (bytes32);
function validateLocalSetup() external view returns (bool);
function checkCap(uint256 length) external view;
function bindEvidenceSource(address source) external;
function finalizeSetup(bytes32 approvedLocalConfigHash) external;

// MirrorEvidenceLib
function recordRejected(bytes32 contextId, uint64 expectedVersion, bytes32 failedTxHash)
    external returns (bytes32 evidenceId);
function payload(bytes32 evidenceId) external view returns (bytes memory);
function getRejected(bytes32 evidenceId)
    external view returns (SentinelTypes.EvaluationEvidence memory);
```

These are exact internal library entry points, not added facade ABI. No generic dispatch selector is permitted. Names and canonical argument types bind generated selectors; build publishes selector constants and verifies all facade call sites. Library code may call private/internal helpers only. No cross-library calls: Setup owns binding/transport/digest/finalization; Policy owns packet validation/application; Evidence owns context/authenticity/recomputation/payload. Shared pure/private canonical validation may be compiled into the relevant library. Duplication is not permission to introduce another module.

Facade retains original four-argument constructor and official inheritance, all public ABI/getter/event/error selectors, owner/reporter checks, Endpoint+peer base authentication, fixed local40161/remote40285/type2, native exact quote/send/payment/refund and all readiness gates. Simple namespace scalar getters, policyState and isBlocked remain facade reads. Only policyOrigins and getRejectedEvidence decode via their named library view helpers. Facade quote/send use Evidence.payload, Setup.checkCap, combineOptions, _quote and _lzSend; actual quote/send and owner refund remain in facade. Public caller options remain empty.

## 3. Immutable linking, direct-call guard and trusted context

Each library contains a private **code-constant SELF** equal to its independently reviewed predicted CREATE deployment address, plus Solidity's compiler-injected deployed-library address protection. Solidity libraries do not allow ordinary or `immutable` state-variable declarations; SELF is therefore an immutable build pin (`address private constant SELF = ...`), not an illegal Solidity immutable variable. The planned address derives from the actual exclusive sender/nonce lane, and the successful receipt/runtime must match it; any nonce drift invalidates the build. Every external library entry point checks `address(this) != SELF`, rejecting direct library invocation. This supplements compiler library protections and also covers external view entries. Under legitimate delegate execution address(this) is the facade. This guard does not alone authenticate arbitrary other delegates; authority is established exclusively by the immutable-linked facade and its call-site checks. Libraries contain no assets or independent state to authorize elsewhere.

Facade copies three generated fixed library addresses and exact deployed-runtime hashes into private immutables during its unchanged constructor. Constructor checks nonempty code and matching codehash for all libraries. The generated pins are reviewed source/artifact inputs, never constructor-selected addresses, a registry or mutable storage. Before **every** named library call facade checks that target's code presence and immutable expected codehash. validateLocalSetup and every write path check all three library pins; setupReady fails closed through existing external self-call catches. No repinning or replacement API.

Compiler external-library linkReferences must resolve to exactly these three manifest addresses; reject unknown links/unresolved placeholders. Generated constants and solc link addresses must agree. Solidity library runtime contains its own deployed-address protection value: publish/reconstruct exact expected deployed runtime, including SELF immutable offsets and compiler library-address patch, before deriving codehash. Never hash an unpatched template as deployed truth. No wildcard-normalized runtime comparison as sole evidence.

DELEGATECALL preserves original msg.sender and msg.value and executes in facade storage. Library logic must not interpret msg.sender as app/actor/reporter/owner; it uses explicit context IDs and canonical saved contexts. It must not forward msg.value. Facade nonpayable library-using writes remain nonpayable; sendEvidence may execute view helpers while carrying native fee but libraries neither consume nor transfer it.

Context building lives inside each relevant library, avoiding facade MirrorView encoding. It reads fixed immutable identities and compiler-allocated transport options only through the seven named IMirrorFacadeRead getter STATICCALLs to address(this). These getters are leaf reads and must not call libraries, setupReady or other callbacks. RemoteEid/outboundType are read once to fetch peers/options. Library rejects local/remote/type mismatch and malformed getter results. All hook/BNN/registry/router/token/endpoint/library/DVN/executor dependency reads are typed view/static calls. No callback to facade mutating APIs, policyState, finalize/bind, quote/send, setupReady or arbitrary user target. This exact callback whitelist is part of review.

## 4. View mechanics and caller restrictions

Solidity external **library view** functions are compiled to DELEGATECALL, not STATICCALL; claiming otherwise is forbidden. A direct eth_call is not EVM STATICCALL either. Their safety is established by compiler view restrictions, reviewed opcode/callgraph checks and only static dependency calls. When a facade view function is called by another contract's STATICCALL, static context propagates through DELEGATECALL and rejects all state changes. Tests must explicitly exercise that path.

Read libraries must contain no reachable SSTORE/TSTORE/LOG/CREATE/SELFDESTRUCT/value-CALL path. No assembly escape from view restrictions; assembly allowed only for reviewed namespace reads/accessor and exact revert bubbling. Transactional library methods may write only approved namespace offsets and emit the original facade events. No write method can be invoked from facade view functions. No generic `delegate(bytes)` facade helper exposed publicly; internal dispatch must resolve compile-time named library calls.

Exact facade call-site authorization:

| Facade call site | Library entry | Required order |
|---|---|---|
| authenticated _lzReceive | Policy.applyPolicy | official Endpoint+peer auth, fixed srcEid, _ready, all pins, named call |
| bindEvidenceSource | Setup.bindEvidenceSource | onlyOwner, all pins, named call; library checks unbound |
| finalizeSetup | Setup.finalizeSetup | onlyOwner, all pins, named call; library checks once/digest/local validity |
| recordRejectedEvaluation | Evidence.recordRejected | onlyReporter, _ready, all pins, named call |
| localConfigHash | Setup.localConfigHash | target pin, named view call |
| validateLocalSetup | Setup.validateLocalSetup | all pins, named view call |
| policyOrigins | Policy.policyOrigin | target pin, named view call |
| getRejectedEvidence | Evidence.getRejected | target pin, named view call |
| quoteEvidence/sendEvidence payload | Evidence.payload | _ready; send additionally onlyReporter; target pin |
| quoteEvidence/sendEvidence cap | Setup.checkCap | _ready, empty options, target pin; actual endpoint quote/send stays facade |

 View library wrappers that must validate all pins use **only-static** compiler-library view helpers; no view function may call a non-view/write library entry. `validateLocalSetup()` has the facade's existing external self-call catcher boundary; Setup.finalize performs its local checks internally rather than reentering facade setupReady/finalize. Setup.localConfigHash/validateLocalSetup/checkCap and Evidence.payload/getRejected read namespace locally and fetch only whitelisted leaf context. Codehash checks are facade-side, not delegated into the library being verified.

No library method is a facade external selector. Library emits events in delegate context from facade address. All former original errors must retain selectors and precedence where load-bearing (owner/reporter/base authentication before module work). Codehash drift introduces existing InvalidSetup/SetupNotReady fail-closed behavior; it never enables a new override.

## 5. Storage, atomicity and unchanged semantics

Retain exact prior namespace `S = keccak256("onchain.sentinel.sepolia.modular-mirror.storage.v1") - 1`, offsets0–17 and standard dynamic/mapping derivation. Full-slot uint256 scalars, addresses constrained to160 bits, policy version/TTL/cutoff constrained to canonical ranges. No ordinary project storage beside compiler-allocated official bases. Libraries cannot access _owner, peers, enforcedOptions or any base slot directly. Leaf facade getters are the only permitted access to base/immutable context. Base administration remains solely official facade methods.

Approved write sets:
- Setup.bind: offsets2–5 only, once after exact hook/router/registry/token/manager/pool/BNN checks.
- Setup.finalize: offsets0–1 only, once after complete valid binding/transport and exact current digest; no reset.
- Policy.apply: offsets6–13 and15–17 only, authenticated monotonic replacement and first Origin/GUID/body capture. Duplicate same identity no-op; conflict reverts; expired stale structural validation preserved; higher expired rejected. Full snapshot/scalars/active keys remain atomic and consistent. Validate/decode/dependency reads precede commit loops; no external call inside loops.
- Evidence.recordRejected: offset14 mapping only, after exact original live context/policy/block/recomputed score/failed-hash checks. No proof-of-historical-receipt claim.

No write operation may modify any offset outside its set. Writes to hashed dynamic/mapping payload slots are permitted only as derivatives of those roots. Publish compiler base storageLayout, shared namespace accessor offsets, immutableReferences, library runtime patches and emitted storage-access evidence; assert no collisions. Tests snapshot base slots and disallowed namespace roots around each successful/failed call. Unknown slots cannot be declared safe by normalization.

Original policy6528B/evidence512B wire schema, canonical IDs/hashes, delivery-only policy authority, historical evidence transport, native units, setup digest fields/order and config/grace drift rules remain unchanged. The digest continues to refer to the facade address and original context; library pins are readiness checks, not new digest fields. All operations revert atomically on dependency/library/revert/malformed return/codehash failure. setupReadyfalse forces policyState.version0 while preserving other diagnostics. Exact finalized transport restoration alone regains readiness; modules cannot be restored by repinning.

## 6. Staged source and financial gates

Before build: independent Fable PASS of this file hash and unchanged parent hashes. Then complete all three libraries and facade with pinned compiler/settings; do not use footprint stubs as production. Publish ABI comparison, source/settings/hash/selector/layout/link/runtime manifests. Run early complete-unit size and actual current Sepolia creation estimate gates; stop on first impossibility before expanding optional scenario work.

Every creation must satisfy `floor(actualEstimate*6/5)+10000 <=19000000`, hence raw ceiling15,825,000. EIP size limits are additional. Estimate exact final linked initcode/from/value at captured current blocks. For libraries with self-address patches, runtime prediction must be verified before pin generation. Before libraries exist, facade estimates requiring their code may use explicitly labeled RPC state overrides only as provisional feasibility evidence; final actual-network estimate without fabricated code follows successful real library receipts and final pins. No provisional estimate grants broadcast readiness.

Deploy libraries sequentially only after separate implementation/source/financial gates; capture actual successful receipts and exact runtime. Freeze addresses/hashes into final facade source and solc links, rebuild/review/estimate. All three paid library deployments count even if later facade fails. No retries, alternate split, upgrade or silent address substitution. Then unchanged source/facade/gate staging and nonceN/N+1/N+2 choreography resumes under original gates.

Cumulative total ceilings remain0.04ETH/60HBAR including every existing spent/held/other reservation, all three library+facade creations, unchanged Hedera source, router/factory hook/registry, config/binding/finalization, approvals/revokes/LP/trades/expected failure/native packets/HCS. Source is not already paid absent actual receipt/journal. No independent ledger, spend reset, held release, cap bypass or fee-unit reinterpretation. Open canonical session before final plan/review, reuse handle; legitimate external ledger changes invalidate reviewed plan. Current coordinator source may change in its owner's lane; freeze actual shared hash only once stable. No shared-source edits by this task.

## 7. Verification and acceptance

Required before implementation PASS:
- Exact complete units fit actual estimate+margin; all link addresses/codehashes/SELF/runtime patches correct; ABI constructor/functions/events/errors mechanically equivalent; no generic dispatcher/new public API.
- Direct calls to each library entry reject; facade permitted view calls succeed under caller STATICCALL and cannot write/log; invalid callback/getter/revert/malformed return fail closed.
- All call-site owner/reporter/Endpoint/peer/fixedEID checks precede delegate work; selector misuse cannot reach a write path; foreign facade context/direct delegate probes cannot alter legitimate facade.
- Namespace exact offsets, base-slot preservation, restricted write sets/dynamic derivatives, cached/full snapshot consistency, atomic revert,64-old+64-new clearing, stale/duplicate/conflict/no resurrection cases.
- All original transport/binding/grace/DVN/options/cap/digest/readiness/restoration tests; module absent/hash drift/reverting code/malformed output. No assumption view DELEGATECALL alone enforces staticness.
- Canonical evidence authenticity/current rejected computation/historical transport/native exact-payment/refund, worker-attested provenance, actual BNN and unchanged v4 artifact integration.
- Remeasure worst receive gas with library calls and namespaced snapshot storage; enforced options/quotes cover actual measurement without lowering safety. Current-network state costs are separate from legacy fork gas.
- Pinned fork actual new pool/Y evidence/unchanged-X denial/rollback/old LP preservation. Endpoint impersonation/balance overrides remain labeled fork-only; no live delivery claims.
- Independent implementation review plus fresh verification, source/runtime/getter/config/nonce/current ledger/cumulative cost gates. Broadcasts and full original SPEC§9 acceptance remain separate.

This spec-writing task ran no new probes/tests and changes no implementation. Runtime tests N/A for authorship. Failure of complete units requires stop and fresh material review, not another speculative build cycle.

## 8. Exact precedence

Supersede prior MODULAR-MIRROR-AMENDMENT §§2–3 STATICCALL-only contracts, no-delegatecall/external-library prohibition, module interfaces/context parameter scheme, and empty solc linkReferences requirement with §§2–4 above. Supersede its module stateless-write boundaries with §5 exact namespaced delegate write sets. Supersede staged module pin/runtime mechanics with §6 compiler-library linking and SELF/patch verification. Preserve its exact namespace offset table, full facade ABI, unchanged digest/security/authority, gas/margin/cumulative-budget, no-retry/source-gate/old-lane preservation and stop requirements except as explicitly refined here. Prior amendment bytes remain intact.

All unchanged parent SPEC/IMPLEMENTATION clauses retain force. This document does not authorize a new architecture beyond exactly three fixed external libraries and one facade, weakening checks, changing owner/peer/model trust, modifying shared sources, increasing caps or treating an experiment as feasibility PASS.
