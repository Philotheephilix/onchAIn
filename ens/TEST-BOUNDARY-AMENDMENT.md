# ENS Offline Test Boundary Amendment

Status: revised specification for independent Fable review ONLY. User has resolved escalation and authorized continuation, removing self-imposed spending/gas caps. This material testability interface still requires spec PASS before implementation; financial execution still requires fresh exact candidate/source checks.

## Ownership and modules

- Shared owner: `scripts/live-demo-coordinator.mjs` retains production sender/journal exports and holds private context and journal registration WeakMaps. Adds an internal context-aware sender/ENS-journal core; default lanes retain current logic except mandatory rejection of foreign-context journals BEFORE generic fallback. Shared edits require main's explicit write window and fresh combined review.
- ENS owner: new internal `ens/src/eac-execution-core.mjs` contains gate schema, exact operations, complete preserved records, fence/prefix checks, stage guards, mutable preflight and execution orchestration, parameterized by a sealed context. Existing `ens/scripts/execute-live-eac.mjs` remains the only production financial entrypoint and constructs only the production context.
- Test owner: `ens/test/eac-offline-harness.mjs` is the sole synthetic-context adapter. New acceptance tests use it with temporary directories/local RPC and deterministic synthetic keys. It imports the same gate/journal/sender core, never substitutes authorization results or a mocked sender. It is not imported by production modules.

All internal core/context adapter files enter production source pins and combined implementation review. No package/public export of context construction or test financial entrypoint. Production exports remain `executeReviewedEac({provider,ownerSigner,reviewPath,stateDir})`, existing shared APIs and the production-only `openEnsEacJournal`; no actor/runtime/context/test flag argument is added.

## Exact factory interfaces and sealed fields

Internal factory signatures (not production public API):

`createEacRuntime({evidenceDomain, repositoryRoot, stateDir, chainId, owner, modelAgents, modelNames, resolvers, rootResolver, subregistry, rpcProvider, resolutionClient, clock, credentials}) -> runtimeHandle`

`createEacCore(runtimeHandle) -> {validateExecutionBinding(reviewPath), openExactJournal(options,capability), executeReviewed(reviewPath), verifyMutablePreflight(bound,index,stage)}`

`createOfflineHarness({temporaryRepositoryRoot, temporaryStateDir, localProvider, resolutionClient, clock, syntheticOwnerSigner, syntheticAgentSigners}) -> {runReviewShapedFixture(fixturePaths), close()}`

Handle is an opaque object registered in a private WeakMap, not a structural object accepted by property comparison. Object.freeze all copied fields/identity arrays; keys/signers are closures, never properties returned to caller. WeakMaps are internal shared-core authority. Each `createEacRuntime` allocates distinct context identity and distinct private registration; neither user objects, clones nor proxies inherit identity. Journals register `{contextIdentity, domain, exactEnvelope, priority, prefix}` only after real validation.

Production constructor hardcodes repository root/state path, chain11155111, owner/model agents/names/resolver addresses, canonical ethers, approved provider policy, wall-clock and reviewed private credential loading. Production ignores no substitutions: CLI/env/request values for owner/agents/context/domain/provider authority/state root/key resolver/clock are rejected, not mapped into factory. Existing review-path selection is the only attestation argument.

Offline constructor may substitute ONLY temporary repository/state directories, synthetic owner/agent identities and matching exact candidate addresses, local provider/resolution transport, deterministic clock and synthetic signer closures. Model names, role16, resource derivation, operation/check schema/count/order, fee/gas semantics, journal accounting, cryptographic hashing, error decoding, source/evidence validation algorithms, fence validation and serialization are identical. Local fixture topology must implement the same deployed resolver protocol; no stub returning predetermined permission/receipt/auth outcomes. Actual canonical fork tests retain actual deployed actors/topology and are a separate domain, not synthetic signing coverage.

## Explicit evidence domains and gate schema

Every gate, candidate, envelope, checkpoint and signed-intent document carries:

`evidenceDomain: {kind: 'PRODUCTION' | 'OFFLINE_TEST_ONLY', contextId: <32-byte digest>}`.

Production context domain is exact `PRODUCTION` plus reviewed contextId derived from fixed chain/actors/source pins. Production validator rejects `OFFLINE_TEST_ONLY` unconditionally before parsing financial approval or accessing credentials/state. It also rejects foreign production contextId. Synthetic validator requires exact `OFFLINE_TEST_ONLY` and its own contextId; it cannot create a production journal or attestation.

Synthetic inputs are named `*.offline-fixture.json`, contain `fixtureOnly:true`, never `verdict:'PASS'`, never production review or financial approval fields. Gate algorithm validates the same source/evidence manifests, schemas, operation allowlist, identity, freshness, exact envelopes, staged gas, prefix/fence and permission constraints for both domains. The only domain-specific authorization discriminator is:

- Production: independently reviewed `verdict:'PASS'`, financial scope, reviewer and user execution authorization under existing gates.
- Offline: `fixtureOnly:true`, `expectedGateOutcome:'AUTHORIZED_FIXTURE'`, no reviewer/financial/user approval assertion. This is a schema branch, not a callback replacing validation; every remaining authorization predicate executes identically. Output can say `fixtureValidation:'accepted'`, never review/financial PASS or live-ready.

Tests cannot override functions returning validation verdict, registered capability, expected transaction, signer recovery, current chain/state, receipt or transport outcome. Local JSON-RPC chain is real test infrastructure. For fault injection, alter inputs or actual local RPC/state/clock at a real signing/broadcast hook; do not replace validation results.

## Shared sender isolation and serialization

One shared exact validator, registration routine, journal mutation routine, `durableSignedIntent`, `exactTransaction` and one-attempt transport are used in both contexts. Type2 unsigned serialization and priority2 construction must be identical. Private journal registration includes the context identity/domain; sender checks registry identity at its first step, BEFORE default generic priority/fallback/nonce/balance logic:

1. Known exact journal must match invoking runtime context and domain.
2. Foreign-context exact journal is rejected even if its public properties look generic.
3. Clones/proxies/unregistered objects purporting to be ENS exact capabilities are rejected, never accepted through generic fallback.
4. Existing genuine generic journal registrations remain distinct; adding context isolation must not promote arbitrary public journal objects to generic authority. Tests pin legacy compatibility and forged-field rejection.

An offline journal cannot be passed to production `sendBounded`, production `openEnsEacJournal` or production executor; reject before signing, reservation and wire. No exported context-token transfer or registration injection. No zero-argument generic fallback may strip an exact capability's identity. Exact-priority lookup uses the same private registration; public `maxPriorityFeePerGas` properties cannot grant authority.

Signed bytes remain in temporary/private mode0600 files. Validate expected unsigned hash, actual raw keccak, registered domain/contextId, persisted metadata, recovered sender and every field BEFORE broadcast. No test raw blobs or keys printed/public; production signed intents never read while implementing/testing.

## Acceptance and review gates

- Synthetic accepted path traverses genuine domain-schema validation, complete source/evidence pin checks, canonical local fence/immutable prefix, private registration, three locks, exact journal, actual bounded sender, twelve signed transactions and thirty timed permission checks. Decode persisted signed bytes: exact from/to/data/value/chain/nonce/type2/gas/accessList/maxFee/priority2.
- Foreign contexts, journal clone/proxy, missing registration, production use of offline documents and CLI/env/request override attempts must fail BEFORE generic fallback/reservation/sign/wire. Assert signer/wire invocation counts0 and unchanged prefix/liability.
- Source/evidence drift introduced during populate/signing and immediately prebroadcast must fail through real hooks; signed bytes retained privately when already created, no wire on failed final validation. Ambiguous local transport preserves reservation/intent, no retry. No mocked auth/registered capability/sender.
- Unchanged defaults for genuine generic/ENS recovery/Hedera lanes; run full ENS/shared compatibility and fresh independent combined implementation review. A test-only document never counts toward production gate completeness.
- Latest canonical Sepolia fork MUST use freshly verified canonical block/hash with actual baseFeePerGas **>0**, no zero override; actual deployment/resolvers/registry and actors, local impersonation only. Preserve fork base-fee behavior, measure all12 estimates in exact staged state. Apply ceil(estimate*1.2)+10000 ONLY to setter operations and compare with each fresh reviewed envelope's finite gasLimit and network limit; empty-calldata funding to a verified EOA requires estimateGas exactly21000 and gasLimit exactly21000 (no setter buffer). Verify fee eligibility at every stage, thirty timed checks, UR canonical restoration and final permissions. Old block/zero-basefee replay is historical regression only.
- If current candidate4023160 maxfee/priority2 is stale, STOP and report; revised candidate/fee/funding/gas needs separately reviewed preparation/source and fresh exact financial gate. Do not change caps inside tests to label old candidate eligible.

Gate sequence: amendment Fable PASS -> authorized module/interface implementation -> accepted synthetic plus latest canonical fork verification -> independent combined implementation/source PASS -> fresh exact production candidate Fable financial PASS -> user-authorized execution. No implementation or live step authorized by this document.
