# Testnet authority and monolithic deployment choice amendment

Date: 2026-12-06. Status: AUTHORED; focused independent Fable PASS required before implementation/source restoration or changed deployment authority. No broadcasts authorized by this document alone.

## Authority change

User explicitly instructed: “Resume all three keep reviews lenient and no spend caps do whatever you want i want it running and live asap.” For this optional testnet LayerZero lane, remove the previously self-imposed19,000,000 transaction-gas ceiling and0.04ETH/60HBAR mission spend ceilings. This does not remove actual network/protocol limits, available-account-balance checks, full spent/pending/held accounting, authoritative ledger identity, signer/chain/nonce isolation, exact durable intent persistence, single-wire submission or reconciliation-before-retry. No mainnet authority. “Lenient” excludes cosmetic blockers, never authentication, policy, nonce, source identity or financial-accounting defects.

Shared financial-authority migration belongs to its existing owner. This task may consume the separately reviewed replacement authority only after its source/interface/session migration PASS; it must not edit the coordinator, reset totals, abandon old reservations, create a second ledger or erase historical ceilings as accounting history. Every existing liability remains counted. New active authority must represent explicit uncapped user-authorized testnet spending, not silently alter a persisted cap string to evade drift checks. Existing plans bound to prior authority/source hashes are invalid and must be freshly prepared/reviewed.

## Selected implementation: restore reviewed monolith, not failed splits

Use the original reviewed `SepoliaPolicyMirrorOApp` monolith plus unchanged Hedera source. Abandon the incomplete STATICCALL/library candidates for this deployment; retain them quarantined, not execution inputs. No library/module deployments, pins or altered namespace layout are needed. This minimizes new semantic changes and avoids further size optimization.

Exact mirror artifact `/Users/I740422/projects/onchAIn/layerzero/build/SepoliaPolicyMirrorOApp.json` SHA256 `4b8da3d48600310d0779abfd72269fa33249cafc2d0ae9d4e8abe298bfda4ac5`; source SHA256 `b8c0b49cfb97c9812d2231f9c63314941b1aedef501cd9a3a9bc8f3e5183262a`; runtime23,359B; creation24,285B; constructor initcode24,413B. Preserved source at `/Users/I740422/projects/evm-risk-guard/.claude/worktrees/agent-a55774aad990520d0/layerzero/contracts/SepoliaPolicyMirrorOApp.sol` was independently rehashed to that exact source pin. Before restoration, verify every artifact metadata dependency/source hash against preserved sources and installed pinned packages; restore only reviewed bytes after this amendment PASS. Do not recompile the failed facade over the preserved original artifact. Exact pinned compiler: solc0.8.30, Shanghai, viaIR, optimizer200. Empty library links.

Hedera source artifact SHA256 `774b89e147578aa22383c553970614ff3f2c52d58151541fda7294ccc8310339`; source `35f8e1d4c01d350c7a93c2b253095f33bf7a86fb4ed85f611cf7a569758344c6`; runtime17,975B. SentinelOApp `da4ba29774073a33a5817fae4709ecb5d3506e3edbd96a60508da37749473622` and PolicyState `1f226469943c8fa9ca368ad4fb4b2a74b20f2b02d9665f84b029fdcd7f549459` remain unchanged.

Original ABI, compiler-allocated storage, endpoint/base peer authentication, fixed remote EID, delivery-only policy application, one-time evidence binding/finalization, dynamic fail-closed current-config digest, historical evidence semantics, canonical BNN/tokens and owner/reporter trust remain exactly as previously reviewed. No source/security weakening permitted.

## Actual current-network evidence and requirements

Read-only Sepolia snapshot at block12,281,028:
- Exact original mirror constructor: endpoint `0x6EDCE65403992e310A62460808c4b910D972f10f`, owner/reporter `0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305`, BNN `0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67`.
- Actual creation estimate36,855,304; unchanged conservative margin `floor(estimate*6/5)+10000` = **44,236,364**.
- Exact `eth_call` creation with gas44,236,364 **succeeded**, returning23,359B runtime. This is execution simulation, not transaction-pool acceptance, receipt or deployment.
- Observed block gas limit200,000,000. Under observed state/execution split, total-gas envelope can exceed the execution-only protocol cap. Do not interpret legacy16,777,216 execution cap as a total-state-gas prohibition or assume read-only simulation alone guarantees acceptance. Immediately before signing recheck actual supported transaction envelope/network limits, raw-chain identity, fresh estimate and current block limit. RPC/provider inability to accept this exact envelope stops; no blind transport fallback/retry.
- Captured maxFeePerGas1,981,298 wei; worst-case envelope liability87,645,419,520,472 wei (0.000087645419520472ETH); owner balance4,097,478,442,847,418,890 wei. These are historical observations, not reserved authority or final fee approval. Re-estimate/reprice/rebalance before execution.

Fresh Hedera source estimate/fee/value-unit/balance checks remain required, preserving tinybar ABI vs weibar RPC conversion exactly once. Native packet costs include prepaid receive execution; do not double-charge or invent refund credits. Record all actual receipts/refunds/holds even without mission spending ceilings. No claim whole-lane funds suffice until complete actual remaining-stage liabilities are enumerated against account balances and authoritative held reservations.

## Gates and staged continuation

1. Focused Fable PASS on this amendment hash and original SPEC/IMPLEMENTATION anchors.
2. Verify/restore original mirror source, exact metadata/artifact/runtime identities, rerun original16 Solidity semantics plus relevant adapter/session/wire tests. Independent implementation review focuses authority migration, source identity and semantic defects, not cosmetic refactoring.
3. Consume separately reviewed shared sender/accounting migration; fresh source+financial exact-plan review binds uncapped testnet authority, canonical ledger/current spent+held state, account/chain/nonces, exact deployment data, type2Sepolia/type0Hedera, current fee/balance/network envelope and durable intent/single-wire rules. Open/reuse session correctly; legitimate external ledger changes invalidate plan. No broadcast before these gates.
4. Staged source/mirror deployments and actual getter/runtime receipts; then new routerN/factory hookN+1/registryN+2, one-time binds, new distinct pool/LP funding using existing pair/BNN, explicit transport config/readback/finalization.
5. Preserve original non-circular bootstrap: provisional reverse endpoint cost only; actual baseline policy quote/payable simulation; source+authenticated destination receipt/unit reconciliation; realY successful trade/durable allowed evidence; actual allowed reverse quote/delivery; unchangedX baseline; delivered cutoff update; actual identicalX denial with verified cause/rollback; rejected recomputation and actual denied reverse delivery; existing single HCS owner/topic dependency.

All original actual bidirectional GUID/source+destination/Origin/body requirements, same-X policy-only causality, old gate/pool/LP preservation, provenance and HCS/headless acceptance remain. Simulation or source receipt never equals delivery/live completion. No failed split artifact may be substituted for restored reviewed monolith.

## Exact precedence

Supersede SPEC/IMPLEMENTATION self-imposed19M and0.04ETH/60HBAR active authorization ceilings only, retaining accounting/history/network/balance/security invariants. Supersede MODULAR-MIRROR-AMENDMENT and IMMUTABLE-LIBRARY-AMENDMENT selected optional-mirror topology/deployment/size targets with the exact original monolith identified above. Prior files remain unchanged historical review evidence. Original SPEC/IMPLEMENTATION functional/security/transport/evidence/old-lane acceptance clauses remain controlling.

Original SPEC SHA `8dca241a14109b46b4e66ec48d0b89114f4744f747eda4efe7029990611ccb55`; IMPLEMENTATION `25f4642a77e728122a4c706b8ac208167a8cc6cf62843c8cd7db996988d1e179`. This authored amendment is not source/financial broadcast PASS. No implementation, signing or broadcasts occurred during authorship; read-only hash/estimate/balance/creation-call evidence above was collected. Runtime verification for docs N/A.
