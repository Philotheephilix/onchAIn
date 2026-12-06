# Live testnet deployment scope amendment

Status: PROPOSED; independent specification review PASS required before execution. This document is the exact input to the deployment-scope review gate, not an approval claim.

## Scope and invariants

Only Sepolia (11155111) and Hedera testnet (296). Aggregate initial spend caps: 0.04 ETH Sepolia and 60 HBAR Hedera, including agent, operator funding/admin, contract deployments, swaps, ENS and HCS. Pending worst-case reservations count with mined actual spend. No mainnet, automatic budget increase, public key/signing endpoint, published signatures or secret material. Preparation never broadcasts; execution is a separate explicit command after review.

The canonical synthetic risk-guard model, feature schema, payload, STOP-prefixed data runtime and frozen Shanghai inference runtime are unchanged across both chains. Original manifest `executionReady:false` remains false. Synthetic feature vectors do not authenticate market history, USD values or real toxicity accuracy. Deployment readiness is a distinct `testnetExecutionReady` field and is NOT production readiness.

## Admitted actual execution bindings

A trusted publisher registers immutable chain/actor/adapter/venue/amount/minimum/expiry/nonce/model/schema-bound contexts through the existing ContextRegistry. No schema bypass or feature remapping: synthetic categories/words remain unchanged; the actual execution binding is separately admitted and validated by existing contracts. Registry adapter/venue pairs are constructor-frozen; each execution must match the admitted actual actor, amount, minimum and chain. Publisher authenticity means integrity of the binding, not truth of synthetic observations.

Sepolia: existing pinned real v4 PoolManager and PositionManager, two deployed demo ERC20s, fee 3000, tick spacing 60, bounded liquidity, one safe positive swap, mined status-0 risk and defer swaps. Deploy router at reserved nonce N, CREATE2 hook transaction at N+1, ContextRegistry CREATE at N+2. Check empty predicted registry address, deployed runtime/code and constructor bindings before one-way router activation. Never remove constructor checks or insert intervening transactions.

Hedera: fixed SaucerSwap V2 router 0.0.1414040; WHBAR 0.0.15058 -> USDC 0.0.5449 fee 3000. Trade amount 0.1 WHBAR, fresh positive quote (<=60 seconds old), 1% maximum slippage with strictly positive minimum. Distinct operator owns association/pause/approval; agent owns publication/trades. Registry CREATE immediately precedes predicted executor CREATE. Paused executor must have association/code/model/runtime/route verified before activation. Risk/defer synthetic observation is not a market oracle. Safe synthetic trade is recomputed on-chain. No unrestricted withdrawal or external signing service.

HCS: restricted operator submit key, agent native payer, bounded native maximum fees reserved before signing; account lookup by derived EVM address, never signing public key query. Retain redacted transaction ID and reconcile actual native fee via mirror before freeing reservations. Unknown outcome blocks retries.

ENS: use existing owned testnet name/resolver, corrected admitted ByteChat V20 artifact/header/tokenizer/ABI and later verified BNN twins. Generate schemas without fabricated hosting URL. Stop after preliminary deployments for main to commit/push actual public schema files; then use real commit-pinned HTTPS URLs plus SHA256 fragments. Missing twin addresses/hosting are expected stage dependencies, not a source-review failure. No publication or six-live claim until writes, live resolution, model calls and browser checks pass.

## Acceptance and review evidence

Local tests must exercise persisted pending/actual accounting, failure receipts, crash ambiguity, signer/chain isolation, exclusive reserved-nonce sequences, immutable runtime identity, rejected boolean-only review claims and preparation without signing. Local/fork results are labeled, never live evidence. The review artifact must bind this document's SHA256 and record independent-spec-review role, reviewer, reviewedAt and PASS; coordinator checks it plus exact model/schema, chain IDs and caps. A boolean `reviewPass:true` alone cannot authorize execution. Review evidence never substitutes for user consent.
