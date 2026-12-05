# onchAIn Documentation Index

> Planning, specification and research documentation for the onchAIn project (ETHGlobal Agentic Markets hackathon). These docs were authored in the legacy `evm-risk-guard` repository and ported here with absolute filesystem paths replaced by `[evm-risk-guard]/` labels; all historical review verdicts, dates and findings are preserved exactly. Planned paths in the docs still reference the legacy repo layout using that label and are not reinterpreted as current implementation paths.

## Current runtime layout

```
models/
  risk-guard-bnn/
    contracts/   # Deterministic BNN Solidity inference (enforcement model)
    model/       # Frozen artifact, export, Python reference
  bytechat-transformer/  # ByteChat SLM advisory chatbot model (advisory only)
uniswap/         # Uniswap v4 hook, guarded swap router, demo tokens
hedera/          # Hedera native risk executor, SaucerSwap integration, HCS audit
web/             # Live ENS-resolving client, static frontend
```

## Architecture summary

Two on-chain models serve different roles:

- **BNN (Binary Neural Network)** -- the *enforcement* model. A deterministic, integer-only 192-to-256-to-96-to-1 classifier deployed identically on Ethereum Sepolia and Hedera testnet. It gates Uniswap v4 swaps atomically via `beforeSwap` and independently drives protective SaucerSwap trades on Hedera. Pure XNOR/popcount math, no floats, no server, no oracle in the decision path.
- **ByteChat SLM** -- the *advisory* model. An existing small language model (transformer) that provides advisory decision context. It never replaces the BNN for enforcement and has no trading authority.

Finite test conformance (identical margin/score across Python, local Solidity, Sepolia and Hedera for a corpus of inputs) constitutes the determinism evidence. This is reproducible conformance, not an all-input formal proof. No guarantees of prizes.

## ENS architecture

The fresh ENS review PASS (`07-ens-revision-review.md`) covers the material model-directory revision. Prior docs contain historical/stale review statuses that predate this revision.

Key ENS design points:
- `onchainai.eth` is user-owned root (current testnet authorization standing: assistant can choose bounded testnet actions using configured keys; no mainnet; submission remains user)
- Root is a live model directory index, not a decorative name badge
- EAC (Enhanced Access Control) uses dedicated PermissionedResolver per model; scope limitation: grants are resolver-wide (selector+key/coinType), **not per-name** within a shared instance
- ENS children enumeration requires an explicit root index (`agent-context` JSON), not generic walking of the subtree -- ENS provides no standardized fleet enumeration primitive

## Deployment targets

- **Uniswap v4**: deployed on Ethereum Sepolia (chosen deployment target; v4 exists on other chains including Unichain Sepolia, but Sepolia is the project's selected chain)
- **Hedera**: testnet (chain 296)
- **LayerZero**: Hedera testnet EID 40285, Sepolia EID 40161 (cross-chain policy sync, severable stretch)

## Keys and secrets

The project references two environment-variable private keys by NAME only:
- `PRIVATE_KEY` -- Sepolia deployer/signer
- `HEDERA_PRIVATE_KEY` -- Hedera testnet agent account

No actual secret values appear in any documentation file. Keys are loaded from environment at runtime.

## Authorization and decision summary

- **Testnet scope**: all contract deployments, swaps, HCS submissions, ENS registrations and LayerZero messages target testnets only
- **Assistant authority**: bounded testnet actions using configured keys (deploy, swap demo amounts, register ENS names, submit HCS messages, send LZ policy updates); no mainnet transactions; prize submission and feedback-form completion remain user-authorized actions
- **Budget/caps**: user-selected per deployment; no default funding, spending cap or approval threshold is consent
- **Revenue claims**: testnet nominal only; no external buyer means revenue zero; self-payment/builder funding never counted as earned revenue

## Document inventory (20 files)

### Top-level planning (`hackathon/`)

| File | Content |
|---|---|
| `BRIEF.md` | Single source of truth: concept, scope, sponsor requirements, judge findings, infrastructure |
| `OVERVIEW.md` | Plain-language project overview, demo narrative, build order |
| `00-strategy-review.md` | Adversarial strategy review -- FAIL (5 defects found, all subsequently fixed) |
| `01-architecture.md` | Full system architecture, research-grounded design |
| `02-architecture-review.md` | Architecture review gate -- PASS |
| `03-spec.md` | Complete specification with ABIs, acceptance criteria, risk register |
| `04-spec-review.md` | Spec review gate -- PASS |
| `07-ens-revision-review.md` | Fresh ENS model-directory revision review -- PASS |

### Implementation plans (`hackathon/impl/`)

| File | Content |
|---|---|
| `00-shared-contracts.md` | Authoritative shared-contract reconciliation (resolves M1/M2/M3) |
| `05-impl-review.md` | Implementation plan review -- FAIL then resolved by 00/06 |
| `06-impl-rereview.md` | Re-review after reconciliation -- PASS |
| `core-bnn-crosschain.md` | Shared BNN spine + LayerZero cross-chain plan |
| `ens.md` | ENS live model-directory implementation plan |
| `hedera.md` | Hedera native risk guardian implementation plan |
| `uniswap.md` | Uniswap v4 LP risk gate implementation plan |

### Research notes (`hackathon/research/`)

| File | Content |
|---|---|
| `ens-ensv2.md` | ENSv2 standards, Enhanced Access Control, registration |
| `hedera.md` | Hedera HCS, SaucerSwap, HTS, deployment constraints |
| `layerzero.md` | LayerZero V2 OApp, endpoint configs, Hedera pathway |
| `uniswap-v4.md` | Uniswap v4 hooks, flash accounting, deployment addresses |
| `x402.md` | x402/Blocky402 payment protocol, Hedera exact scheme |

## Portability notes

- All absolute filesystem paths from the legacy repo have been replaced with `[evm-risk-guard]/` labels
- Relative paths within docs (e.g., `research/ens-ensv2.md`, `impl/00-shared-contracts.md`) remain valid within this directory structure
- Historical planned implementation paths (e.g., `[evm-risk-guard]/uniswap-v4/src/RiskGuardHook.sol`) describe the legacy repo layout as it was during planning and have not been silently reinterpreted as current paths
- The OVERVIEW.md correction: "Uniswap v4 only exists on Sepolia" changed to "Uniswap v4 is deployed on Sepolia as the chosen deployment target" (Sepolia was the project's chosen chain; v4 exists on other chains)
- D64 gas figures appearing in core-bnn-crosschain.md refer to raw ABI return data layout, not ByteChat V20 gas measurements
