# Uniswap v4 Developer Feedback

## Project

**onchAIn** — On-chain BNN risk guardian with a Uniswap v4 `beforeSwap` hook that atomically gates swaps based on a fully on-chain neural network inference.

## What We Built

A `RiskGuardHook` that sits inside a Uniswap v4 pool and calls an on-chain binary neural network (BNN) during `beforeSwap`. The hook enforces a cross-chain risk policy (transported from Hedera via LayerZero V2) and reverts swaps where the BNN risk score exceeds the policy cutoff. The swap router (`GuardedSwapRouter`) handles user-facing token transfers and context verification.

**Contracts:**
- [`uniswap/src/RiskGuardHook.sol`](uniswap/src/RiskGuardHook.sol) — the hook
- [`uniswap/src/GuardedSwapRouter.sol`](uniswap/src/GuardedSwapRouter.sol) — the router
- [`models/risk-guard-bnn/contracts/src/SentinelBNN.sol`](models/risk-guard-bnn/contracts/src/SentinelBNN.sol) — the BNN
- [`models/risk-guard-bnn/contracts/src/ContextRegistry.sol`](models/risk-guard-bnn/contracts/src/ContextRegistry.sol) — context management

## What Went Well

- **The hook model is elegant.** `beforeSwap` running synchronously inside the swap transaction is exactly what we needed — the BNN evaluates risk and the hook reverts atomically if the score is too high. No callbacks, no async complexity. The mental model is clean: "if the hook says no, the swap never happened."

- **PoolManager's `extsload` is excellent** for checking pool state from scripts without needing a full ABI. We used it extensively in deployment verification.

- **The v4-template and HookMiner** worked well for deploying a hook to an address with the correct flag bits (we needed `BEFORE_SWAP_FLAG = 1<<7`). The CREATE2 salt mining was fast and the template gave us a solid starting point.

- **Permit2 integration** for LP positions via PositionManager was well-designed. The approval chain (ERC20 → Permit2 → PositionManager) is clear once you understand it.

## What Was Difficult

- **Hook address flag requirements** are powerful but need careful planning. Our hook address must satisfy `addr & 0x3fff == 0x80` for the BEFORE_SWAP flag. This means the hook address is determined at deploy time by the CREATE2 salt, and any immutable constructor arguments (our hook takes 6: policy, registry, bnn, router, poolId, authorizedRouter) change the address. Getting this right required multiple iterations of salt mining.

- **Router↔Hook binding is a chicken-and-egg problem.** The hook needs to know the router (to verify `msg.sender` in `beforeSwap`), and the router needs to know the hook (for `poolKey`). We solved this with a two-phase deploy: deploy the router first with a placeholder, deploy the hook with the router address baked in, then call `router.bindHook(hook)` to complete the binding. This pattern could be documented more explicitly.

- **Testing hooks on live testnets** requires deploying a full stack (PoolManager, PositionManager, Permit2, tokens, pool initialization, LP provision) before you can test a single swap. A "hook playground" with pre-deployed infrastructure on Sepolia would dramatically lower the barrier.

- **Custom routers interacting with PoolManager.swap** require understanding the internal `BalanceDelta` accounting and settlement flow. The documentation covers the standard `SwapRouter`, but building a custom router that wraps `PoolManager.swap` with additional pre/post logic (our context verification) required reading the source code.

## Suggestions

1. **A "hook development cookbook"** with patterns for common hook architectures would be valuable. For example: "hook that needs to verify an external condition before allowing a swap" is a common pattern (oracles, access control, rate limiting, risk assessment) and the router↔hook binding pattern could be standardized.

2. **Pre-deployed testnet infrastructure page** — a simple page listing the current PoolManager, PositionManager, and Permit2 addresses on each testnet, with a one-click token faucet and pool initializer. The addresses exist in the docs but are scattered.

3. **Example of a custom router** that wraps `PoolManager.swap` with pre/post hooks would help developers building guarded swap flows. The existing examples focus on the standard router path.

4. **Hook flag documentation** could include a table mapping each flag bit to its hook function and a worked example of CREATE2 salt mining for a multi-flag hook.

## Stack

- Uniswap v4 PoolManager (Sepolia): `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`
- PositionManager (Sepolia): `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4`
- Permit2: `0x000000000022D473030F116dDEE9F6B43aC78BA3`
- Foundry + `@openzeppelin/uniswap-hooks`
- ethers.js v6 for deployment scripts
