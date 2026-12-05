# 00 — Shared-contract reconciliation (AUTHORITATIVE)

> Resolves the three FAIL drivers (M1/M2/M3) in `05-impl-review.md`. This document is **authoritative over the four implementation plans** wherever they diverge on shared contracts: ownership, canonical names, file location, and the policy/OApp constructor-cycle. Where a plan says something different about these shared items, THIS document wins.
> Date: 2026-12-05. Author: main (coordination decisions, per the impl-review's "main assigns / main freezes" instruction).

## M1 — Single implementation owner for the shared contracts

- The **core / shared-spine slice** (`impl/core-bnn-crosschain.md`) is the **sole implementation owner** of the shared Solidity contracts: `SentinelBNN.sol`, `ContextRegistry.sol`, `SentinelTypes.sol`, and all `ISentinel*` interfaces.
- The Uniswap slice (`uniswap-v4/`) and the Hedera slice (`hedera-testnet/sentinel/`) **import compiled artifacts/interfaces** from the shared location; they MUST NOT build a second variant.
- The core plan's file map is amended to **CREATE `ContextRegistry.sol`** (it previously disclaimed ownership — that disclaimer is void).

## M2 — Canonical names + single location (freeze)

**Canonical interface/type names** (supersede all divergent names in the plans):

| Canonical | Purpose | Superseded aliases |
|---|---|---|
| `ISentinelBNN` | BNN read: `evaluate(uint64[3])`, model/schema/data hashes | — |
| `ISentinelContextRegistry` | admitted-context `register/consume/revoke/getContext/revoked/consumed` | `IContextRegistry` |
| `ISentinelPolicy` | `policyState()` / `isBlocked()` | `IRiskPolicy` |
| `ISentinelEvaluationSource` | evidence getter (LZ stretch only) | — |
| `SentinelTypes` | `Context`, `PolicySnapshot`, `BlockedSubject`, `EvaluationEvidence` structs | — |

**Canonical location (single source of truth):**
- Shared contracts live under **`smollm-onchain/contracts/`** (`SentinelBNN.sol`, `ContextRegistry.sol`, `SentinelTypes.sol`), reusing the ByteChatV20 STOP-prefixed data-contract loader pattern and importing the existing `solidity/contracts/BinaryInference64.sol` + `ModelStore.sol`.
- Shared interfaces live under **`smollm-onchain/contracts/interfaces/`** (`ISentinelBNN.sol`, `ISentinelContextRegistry.sol`, `ISentinelPolicy.sol`, `ISentinelEvaluationSource.sol`).
- The existing BNN math library stays in `solidity/contracts/` (unchanged).
- All slice workspaces (`uniswap-v4/`, `hedera-testnet/sentinel/`, `sentinel-crosschain/`) import these interfaces via remappings — **no duplicate tuple/struct definitions anywhere**.
- This **supersedes** the core plan's placement of interfaces under `sentinel-crosschain/contracts/interfaces/`.

## M3 — Policy-read path vs. evidence reverse-leg cycle

The only true circular dependency is in the **LayerZero evidence reverse-leg**, which is a **severable stretch feature — it gates NO sponsor HARD prize** (Uniswap uses `local_core` policy; the Hedera prizes don't need LZ). Resolution:

1. **Policy-read path (core prizes — NO cycle):** the Uniswap hook takes an `ISentinelPolicy` address as a constructor argument. The policy contract is deployed **before** the hook is mined, so there is no cycle:
   - Core-3 / Uniswap prize build → `LocalDemoPolicy` (deployed first; address known).
   - LZ load-bearing stretch → `SepoliaPolicyOApp` (same `ISentinelPolicy` interface).
2. **Evidence cycle (LZ stretch ONLY):** the hook↔OApp evidence binding (OApp reads the hook's evidence getter; hook needs the OApp address) is isolated to the LZ feature. **Decision of record:** use the reserved-nonce CREATE2 choreography in `core-bnn-crosschain.md` Task 6 (predict the OApp address, pass it to the hook, keep the router disabled until all code/config is verified). **If** at build time the hook constructor requires a safety check that makes the choreography unworkable, escalate the "separately deployed immutable policy-reader" as a **MATERIAL spec change** (Opus revise → fresh Fable PASS) before compiling final constructors. Never remove a security check or add a setter to paper over it.
3. Because LayerZero is severable, **the core-3 prizes can be built and demoed with `LocalDemoPolicy`** while the LZ evidence leg (and M3's residual cycle) stays a clearly-labeled stretch.

## Carried forward — build-time gates (NOT plan defects; correctly gated)

- **R-ROUTE** — confirm a liquid SaucerSwap V2 testnet pair (fresh positive quote + one small real trade) before claiming the Hedera Smartest-DeFi HARD bar. Single highest threat to that prize.
- **R-ENS-NAME** — `sentinel.eth` is taken on Sepolia (`isAvailable("sentinel")`=false @ block 12276699). **Needs a user-chosen available name** before ENS E1/E6 can pass.
- **R-ID1/R-ID2** — HCS-14 canonical key-order and HCS-11 `uaid:did` vs `uaid:aid` conflicts. Identity is **enhancement-tier**; blocks only the identity *claim*, not any HARD bar.
- **R-LZ** — real send/receive libraries, DVN operators, Executor, and tinybar fee must be verified before any "load-bearing LZ" claim.

## Net effect

M1 (owner assigned to core), M2 (canonical names + single location frozen), M3 (policy-read decoupled from the severable evidence cycle) are resolved. The three affected plans carry a pointer to this document, which overrides them on these points.
