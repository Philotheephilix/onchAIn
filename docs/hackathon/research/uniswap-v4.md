# Uniswap v4 Hooks — Research Notes

> Researched 2026-12-05 from official Uniswap documentation (developers.uniswap.org), GitHub repos (Uniswap/v4-core, Uniswap/v4-periphery, uniswapfoundation/v4-template, OpenZeppelin/uniswap-hooks).

---

## 1. Architecture Overview

Uniswap v4 uses a **singleton architecture**: all pool state lives in a single `PoolManager.sol` contract. Pool actions (swap, modifyLiquidity, donate, take, settle, mint, burn) execute inside an **unlock/unlockCallback** pattern using **flash accounting** — only net balance changes at the end of the callback trigger actual token transfers, dramatically reducing gas.
- Source: [developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting](https://developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting)
- Source: [github.com/Uniswap/v4-core README](https://github.com/Uniswap/v4-core)

Pool initialization (`PoolManager.initialize`) does NOT require the unlock context, since no balance changes are involved.
- Source: [developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting](https://developers.uniswap.org/docs/protocols/v4/concepts/flash-accounting)

---

## 2. Hook System

Hooks are external contracts invoked at specific lifecycle points of pool operations. They are set at pool creation time via the `PoolKey.hooks` field and are **immutable** per pool. One hook contract can serve multiple pools.
- Source: [developers.uniswap.org/docs/protocols/v4/concepts/hooks](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)

### 2.1 Lifecycle Points (10 hook functions + 4 return-delta flags)

| Hook | When invoked |
|------|-------------|
| `beforeInitialize` / `afterInitialize` | Pool creation (once per pool) |
| `beforeAddLiquidity` / `afterAddLiquidity` | Adding liquidity |
| `beforeRemoveLiquidity` / `afterRemoveLiquidity` | Removing liquidity |
| `beforeSwap` / `afterSwap` | Swap execution |
| `beforeDonate` / `afterDonate` | Donate operations |

Source: [github.com/Uniswap/v4-core/src/interfaces/IHooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol)

---

## 3. `beforeSwap` Signature and Return Types

### 3.1 IHooks Interface Signature

```solidity
function beforeSwap(
    address sender,
    PoolKey calldata key,
    SwapParams calldata params,
    bytes calldata hookData
) external returns (bytes4, BeforeSwapDelta, uint24);
```
- Source: [github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol)

### 3.2 Return Values

| Position | Type | Meaning |
|----------|------|---------|
| 1 | `bytes4` | Must be `IHooks.beforeSwap.selector` to signal success |
| 2 | `BeforeSwapDelta` | Hook delta: upper 128 bits = specified-currency delta, lower 128 bits = unspecified-currency delta. Use `BeforeSwapDeltaLibrary.ZERO_DELTA` for no delta. |
| 3 | `uint24` | LP fee override. Only applies when pool has dynamic fee AND the `0x400000` bit is set. Value must be <= 1,000,000. Pass `0` for no override. |

- Source: [github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/interfaces/IHooks.sol)
- Source: [github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol](https://github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol)

### 3.3 BeforeSwapDelta Type

```solidity
// Return type of the beforeSwap hook.
// Upper 128 bits is the delta in specified tokens.
// Lower 128 bits is delta in unspecified tokens (to match the afterSwap hook)
type BeforeSwapDelta is int256;

function toBeforeSwapDelta(int128 deltaSpecified, int128 deltaUnspecified)
    pure returns (BeforeSwapDelta beforeSwapDelta);

library BeforeSwapDeltaLibrary {
    BeforeSwapDelta public constant ZERO_DELTA = BeforeSwapDelta.wrap(0);
    function getSpecifiedDelta(BeforeSwapDelta delta) internal pure returns (int128);
    function getUnspecifiedDelta(BeforeSwapDelta delta) internal pure returns (int128);
}
```
- Source: [github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol](https://github.com/Uniswap/v4-core/blob/main/src/types/BeforeSwapDelta.sol)

### 3.4 SwapParams Struct

```solidity
struct SwapParams {
    bool zeroForOne;         // direction of the swap
    int256 amountSpecified;  // negative = exactIn, positive = exactOut
    uint160 sqrtPriceLimitX96; // price limit at which swap stops executing
}
```
- Source: [github.com/Uniswap/v4-core/blob/main/src/types/PoolOperation.sol](https://github.com/Uniswap/v4-core/blob/main/src/types/PoolOperation.sol)

### 3.5 PoolKey Struct

```solidity
struct PoolKey {
    Currency currency0;   // lower currency, sorted numerically
    Currency currency1;   // higher currency, sorted numerically
    uint24 fee;           // LP fee in pips, capped at 1_000_000. Highest bit = 1 means dynamic fee (must be 0x800000)
    int24 tickSpacing;    // position ticks must be multiples of this
    IHooks hooks;         // hook contract address
}
```
- Source: [github.com/Uniswap/v4-core/blob/main/src/types/PoolKey.sol](https://github.com/Uniswap/v4-core/blob/main/src/types/PoolKey.sol)

---

## 4. How a Hook Reverts to Block a Swap

A hook **simply reverts** in its `beforeSwap` (or `_beforeSwap`) implementation. The PoolManager invokes hooks via `callHook()`, which uses a low-level `call`. If the call returns `success = false`, the library calls `CustomRevert.bubbleUpAndRevertWith(address(self), bytes4(data), HookCallFailed.selector)`, propagating the hook's revert reason wrapped in `HookCallFailed`. This causes the **entire swap transaction to revert**.

```solidity
// From Hooks.sol callHook():
function callHook(IHooks self, bytes memory data) internal returns (bytes memory result) {
    bool success;
    assembly ("memory-safe") {
        success := call(gas(), self, 0, add(data, 0x20), mload(data), 0, 0)
    }
    // Revert with FailedHookCall, containing any error message to bubble up
    if (!success) CustomRevert.bubbleUpAndRevertWith(address(self), bytes4(data), HookCallFailed.selector);

    // ... selector validation follows ...
    if (result.length < 32 || result.parseSelector() != data.parseSelector()) {
        InvalidHookResponse.selector.revertWith();
    }
}
```

**Two ways a hook blocks a swap:**
1. **Revert directly** — `revert("Risk too high")` or `revert SwapBlocked()` in `_beforeSwap`. The PoolManager propagates the revert wrapped in `HookCallFailed`.
2. **Return wrong selector** — if the hook returns anything other than `IHooks.beforeSwap.selector` as the first return value, `callHook` reverts with `InvalidHookResponse`.

Hooks run **synchronously** within the same transaction — no cross-chain round-trip is possible mid-swap.

- Source: [github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol lines 131-156](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)
- Source: [developers.uniswap.org/docs/protocols/v4/concepts/hooks](https://developers.uniswap.org/docs/protocols/v4/concepts/hooks)

---

## 5. Hook Permission Address-Flag System

### 5.1 Core Mechanism

The **least significant 14 bits** of the hook contract's deployed address encode which hook functions are active. The PoolManager checks these bits via `hasPermission`:

```solidity
function hasPermission(IHooks self, uint160 flag) internal pure returns (bool) {
    return uint160(address(self)) & flag != 0;
}
```
- Source: [github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)

### 5.2 All Flag Constants

| Flag | Value | Decimal |
|------|-------|---------|
| `BEFORE_INITIALIZE_FLAG` | `1 << 13` | 8192 |
| `AFTER_INITIALIZE_FLAG` | `1 << 12` | 4096 |
| `BEFORE_ADD_LIQUIDITY_FLAG` | `1 << 11` | 2048 |
| `AFTER_ADD_LIQUIDITY_FLAG` | `1 << 10` | 1024 |
| `BEFORE_REMOVE_LIQUIDITY_FLAG` | `1 << 9` | 512 |
| `AFTER_REMOVE_LIQUIDITY_FLAG` | `1 << 8` | 256 |
| **`BEFORE_SWAP_FLAG`** | **`1 << 7`** | **128** |
| `AFTER_SWAP_FLAG` | `1 << 6` | 64 |
| `BEFORE_DONATE_FLAG` | `1 << 5` | 32 |
| `AFTER_DONATE_FLAG` | `1 << 4` | 16 |
| `BEFORE_SWAP_RETURNS_DELTA_FLAG` | `1 << 3` | 8 |
| `AFTER_SWAP_RETURNS_DELTA_FLAG` | `1 << 2` | 4 |
| `AFTER_ADD_LIQUIDITY_RETURNS_DELTA_FLAG` | `1 << 1` | 2 |
| `AFTER_REMOVE_LIQUIDITY_RETURNS_DELTA_FLAG` | `1 << 0` | 1 |

`ALL_HOOK_MASK = uint160((1 << 14) - 1)` = 16383

**BEFORE_SWAP_FLAG = `1 << 7` = 128 = `0x80`**

- Source: [github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol lines 30-48](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)

### 5.3 Validation Rules

- A "returns delta" flag requires its corresponding action flag (e.g., `BEFORE_SWAP_RETURNS_DELTA_FLAG` requires `BEFORE_SWAP_FLAG`).
- Address zero is valid only if the fee is NOT dynamic.
- A non-zero hook address must have at least one flag set OR use a dynamic fee.
- Mismatch between address flags and `getHookPermissions()` causes deployment to revert with `HookAddressNotValid(address)`.
- A missing flag means the PoolManager silently **skips** that function (no revert, no call).

- Source: [github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol `isValidHookAddress` and `validateHookPermissions`](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)

---

## 6. BaseHook Usage (OpenZeppelin `@openzeppelin/uniswap-hooks`)

### 6.1 Installation

```bash
forge install OpenZeppelin/uniswap-hooks
```

Add to `remappings.txt`:
```
@openzeppelin/uniswap-hooks/=lib/uniswap-hooks/src/
```

**Version:** v1.3.0 (latest as of research date)
**Pragma:** `^0.8.26`
**License:** MIT

- Source: [github.com/OpenZeppelin/uniswap-hooks README](https://github.com/OpenZeppelin/uniswap-hooks)
- Source: [github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol](https://github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol)

### 6.2 Contract Structure

```solidity
abstract contract BaseHook is IHooks {
    IPoolManager public immutable poolManager;

    error HookNotImplemented();
    error NotPoolManager();
    error InvalidPool();

    constructor(IPoolManager _poolManager) {
        poolManager = _poolManager;
        _validateHookAddress(this);
    }

    modifier onlyPoolManager();     // reverts if msg.sender != poolManager
    modifier onlyValidPools(IHooks hooks);  // reverts if hooks != this

    function getHookPermissions() public pure virtual returns (Hooks.Permissions memory permissions);

    // External entry points (onlyPoolManager) delegate to internal _prefixed virtuals.
    // Default internal implementations revert with HookNotImplemented().
    function beforeSwap(...) external onlyPoolManager returns (bytes4, BeforeSwapDelta, uint24) {
        return _beforeSwap(...);
    }
    function _beforeSwap(...) internal virtual returns (bytes4, BeforeSwapDelta, uint24) {
        revert HookNotImplemented();
    }
    // ... same pattern for all 10 hooks
}
```

### 6.3 How to Extend for a beforeSwap Hook

```solidity
import {BaseHook} from "@openzeppelin/uniswap-hooks/base/BaseHook.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {BeforeSwapDelta, BeforeSwapDeltaLibrary} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";

contract RiskGuardHook is BaseHook {
    constructor(IPoolManager _pm) BaseHook(_pm) {}

    function getHookPermissions() public pure override returns (Hooks.Permissions memory) {
        return Hooks.Permissions({
            beforeInitialize: false,
            afterInitialize: false,
            beforeAddLiquidity: false,
            afterAddLiquidity: false,
            beforeRemoveLiquidity: false,
            afterRemoveLiquidity: false,
            beforeSwap: true,              // <-- enable
            afterSwap: false,
            beforeDonate: false,
            afterDonate: false,
            beforeSwapReturnDelta: false,
            afterSwapReturnDelta: false,
            afterAddLiquidityReturnDelta: false,
            afterRemoveLiquidityReturnDelta: false
        });
    }

    function _beforeSwap(
        address sender,
        PoolKey calldata key,
        SwapParams calldata params,
        bytes calldata hookData
    ) internal override returns (bytes4, BeforeSwapDelta, uint24) {
        // Run BNN inference here...
        // If risky: revert("Swap blocked by risk guard");
        // If safe:
        return (IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
    }
}
```
- Source: [github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol (full source verified)](https://github.com/OpenZeppelin/uniswap-hooks/blob/master/src/base/BaseHook.sol)

---

## 7. HookMiner and CREATE2 Deployment Flow

### 7.1 Why CREATE2 is Required

Because hook permissions are encoded in the contract address bits, you must mine a CREATE2 salt that produces an address whose bottom 14 bits match your desired flags.

### 7.2 HookMiner.find() Signature

```solidity
library HookMiner {
    uint160 constant FLAG_MASK = Hooks.ALL_HOOK_MASK; // bottom 14 bits
    uint256 constant MAX_LOOP = 160_444;

    /// @param deployer The deployer address:
    ///   - In forge test: address(this) or pranking address
    ///   - In forge script: 0x4e59b44847b379578588920cA78FbF26c0B4956C (CREATE2 Deployer Proxy)
    /// @param flags uint160 of desired flags (e.g., uint160(Hooks.BEFORE_SWAP_FLAG))
    /// @param creationCode type(MyHook).creationCode
    /// @param constructorArgs abi.encode(poolManager)
    /// @return (hookAddress, salt)
    function find(
        address deployer,
        uint160 flags,
        bytes memory creationCode,
        bytes memory constructorArgs
    ) internal view returns (address, bytes32);
}
```

Located at: `test/shared/HookMiner.sol` in v4-periphery (also imported by v4-template at `@uniswap/v4-periphery/src/utils/HookMiner.sol`)

- Source: [github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol](https://github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol)

### 7.3 CREATE2 Deployer Proxy

The standard CREATE2 factory address for `forge script` deployments:
**`0x4e59b44847b379578588920cA78FbF26c0B4956C`**

This is the deterministic deployer that must be available on the target chain. For Anvil local testing, run `foundryup` to ensure it's deployed.

- Source: [github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol (NatSpec comments)](https://github.com/Uniswap/v4-periphery/blob/main/test/shared/HookMiner.sol)
- Source: [github.com/uniswapfoundation/v4-template README](https://github.com/uniswapfoundation/v4-template)

### 7.4 Deployment Script Pattern

```solidity
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {HookMiner} from "@uniswap/v4-periphery/src/utils/HookMiner.sol";

// 1. Define flags
uint160 flags = uint160(Hooks.BEFORE_SWAP_FLAG);  // just beforeSwap for our case

// 2. Mine salt
bytes memory constructorArgs = abi.encode(poolManager);
(address hookAddress, bytes32 salt) =
    HookMiner.find(CREATE2_FACTORY, flags, type(RiskGuardHook).creationCode, constructorArgs);

// 3. Deploy with salt
vm.startBroadcast();
RiskGuardHook hook = new RiskGuardHook{salt: salt}(poolManager);
vm.stopBroadcast();

// 4. Verify address match
require(address(hook) == hookAddress, "Hook Address Mismatch");
```

- Source: [github.com/uniswapfoundation/v4-template/blob/main/script/00_DeployHook.s.sol](https://github.com/uniswapfoundation/v4-template/blob/main/script/00_DeployHook.s.sol)

---

## 8. Deployment Addresses — Ethereum Sepolia (Chain ID: 11155111)

| Contract | Address |
|----------|---------|
| **PoolManager** | **`0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`** |
| PositionManager | `0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4` |
| Universal Router | `0x3A9D48AB9751398BbFa63ad67599Bb04e4BdF98b` |
| Universal Router 2.1.1 | `0x7dfd4f31be6814d2906bde155c3e1b146eac1468` |
| Universal Router 2.1.2 | `0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3` |
| Quoter | `0x68aFa8b853cAa7a2D40B0F6AEE5C4DbC147C8244` |
| StateView | `0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c` |
| ReservesLens | `0x0000001b173C3bbF3984D417d8614E3eed34865B` |
| PoolSwapTest | `0x9b6b46e2c869aa39918db7f52f5557fe577b6eee` |
| PoolModifyLiquidityTest | `0x0c478023803a644c94c4ce1c1e7b9a087e411b0a` |
| Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |

**WARNING:** Uniswap docs explicitly state: "integrators should no longer assume that [contracts] are deployed to the same addresses across chains" — verify each network individually.

- Source: [developers.uniswap.org/docs/protocols/v4/deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)

### 8.1 Unichain Sepolia (Chain ID: 1301) — for reference

| Contract | Address |
|----------|---------|
| PoolManager | `0x00b036b58a818b1bc34d502d3fe730db729e62ac` |
| PositionManager | `0xf969aee60879c54baaed9f3ed26147db216fd664` |

- Source: [developers.uniswap.org/docs/protocols/v4/deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)

---

## 9. Minimal Pool-Create + Add-Liquidity + Swap Flow

### 9.1 Pool Creation

```solidity
PoolKey memory poolKey = PoolKey({
    currency0: currency0,         // must be numerically lower
    currency1: currency1,         // must be numerically higher
    fee: 3000,                    // 0.30% in pips
    tickSpacing: 60,              // must match fee tier
    hooks: IHooks(hookAddress)    // our deployed hook
});

uint160 startingPrice = 2 ** 96;  // sqrtPriceX96 for 1:1 price ratio
// Formula: floor(sqrt(token1/token0) * 2^96)

// Initialize the pool
IPoolManager(poolManager).initialize(poolKey, startingPrice);
```

Fee/tick-spacing standard pairs:

| Fee | Pips | Tick Spacing |
|-----|------|-------------|
| 0.01% | 100 | 1 |
| 0.05% | 500 | 10 |
| 0.30% | 3000 | 60 |
| 1.00% | 10000 | 200 |

- Source: [developers.uniswap.org/docs/protocols/v4/guides/create-pool](https://developers.uniswap.org/docs/protocols/v4/guides/create-pool)

### 9.2 Add Liquidity (Atomic with Pool Creation)

Uses `PositionManager.multicall` to atomically initialize pool + mint position:

```solidity
bytes[] memory params = new bytes[](2);

// Step 1: Initialize pool
params[0] = abi.encodeWithSelector(
    positionManager.initializePool.selector, poolKey, startingPrice, hookData
);

// Step 2: Mint liquidity position
bytes memory actions = abi.encodePacked(
    uint8(Actions.MINT_POSITION), uint8(Actions.SETTLE_PAIR)
);
bytes[] memory mintParams = new bytes[](2);
mintParams[0] = abi.encode(
    poolKey, tickLower, tickUpper, liquidity, amount0Max, amount1Max, recipient, hookData
);
mintParams[1] = abi.encode(poolKey.currency0, poolKey.currency1);

params[1] = abi.encodeWithSelector(
    positionManager.modifyLiquidities.selector,
    abi.encode(actions, mintParams),
    deadline
);

// Approve tokens via Permit2
IERC20(token).approve(address(permit2), type(uint256).max);
IAllowanceTransfer(address(permit2)).approve(
    token, address(positionManager), type(uint160).max, type(uint48).max
);

// Execute
positionManager.multicall(params);
```

Note: `tickLower` and `tickUpper` must be multiples of `poolKey.tickSpacing`. Use `LiquidityAmounts.getLiquidityForAmounts()` to convert token amounts to liquidity units.

- Source: [developers.uniswap.org/docs/protocols/v4/guides/create-pool](https://developers.uniswap.org/docs/protocols/v4/guides/create-pool)
- Source: [github.com/uniswapfoundation/v4-template/blob/main/script/01_CreatePoolAndAddLiquidity.s.sol](https://github.com/uniswapfoundation/v4-template/blob/main/script/01_CreatePoolAndAddLiquidity.s.sol)

### 9.3 Swap

Via the v4-template's SwapRouter helper:

```solidity
PoolKey memory poolKey = PoolKey({
    currency0: currency0,
    currency1: currency1,
    fee: 3000,
    tickSpacing: 60,
    hooks: hookContract
});

token0.approve(address(swapRouter), type(uint256).max);
token1.approve(address(swapRouter), type(uint256).max);

swapRouter.swapExactTokensForTokens({
    amountIn: 1e18,
    amountOutMin: 0,
    zeroForOne: true,
    poolKey: poolKey,
    hookData: new bytes(0),
    receiver: address(this),
    deadline: block.timestamp + 30
});
```

Alternatively, via `PoolSwapTest` (available on Sepolia at `0x9b6b46e2c869aa39918db7f52f5557fe577b6eee`):

```solidity
IPoolManager.SwapParams memory swapParams = IPoolManager.SwapParams({
    zeroForOne: true,
    amountSpecified: -1e18,  // negative = exactIn
    sqrtPriceLimitX96: TickMath.MIN_SQRT_PRICE + 1
});
PoolSwapTest(poolSwapTest).swap(poolKey, swapParams, testSettings, hookData);
```

- Source: [github.com/uniswapfoundation/v4-template/blob/main/script/03_Swap.s.sol](https://github.com/uniswapfoundation/v4-template/blob/main/script/03_Swap.s.sol)

---

## 10. PoolManager.swap() Internal Flow (How Hooks Interact)

```
PoolManager.swap(key, params, hookData)
  |
  +-- Validate params.amountSpecified != 0
  |
  +-- key.hooks.beforeSwap(key, params, hookData)
  |     Returns: (amountToSwap, beforeSwapDelta, lpFeeOverride)
  |     If hook reverts -> entire tx reverts (HookCallFailed)
  |     If BEFORE_SWAP_RETURNS_DELTA_FLAG: amountToSwap adjusted by hook delta
  |
  +-- Pool.swap(internal) with potentially modified amountToSwap
  |
  +-- key.hooks.afterSwap(key, params, swapDelta, hookData, beforeSwapDelta)
  |     Returns: (hookDelta)
  |
  +-- Account deltas for caller and hook
```

- Source: [github.com/Uniswap/v4-core/blob/main/src/PoolManager.sol](https://github.com/Uniswap/v4-core/blob/main/src/PoolManager.sol)
- Source: [github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol](https://github.com/Uniswap/v4-core/blob/main/src/libraries/Hooks.sol)

---

## 11. "Build with Uniswap" Prize Deliverables

### Requirements (from ETHGlobal Agentic Markets prize text):
1. **Public GitHub repo**, open-source
2. **`FEEDBACK.md` file** in the repo (no official template found — write honest developer feedback about the Uniswap v4 development experience)
3. **Completed Uniswap Developer Feedback Form** at `https://developers.uniswap.org/hackathon-feedback` — links to your FEEDBACK.md
   - Required fields: name, email, Telegram, hackathon name, what was built, whether AI-powered, integration success, doc helpfulness rating, support rating, etc.
4. **README clearly pointing to the relevant contracts and lines of code** (e.g., link to the hook contract file + specific line numbers for `_beforeSwap` implementation)
5. Must integrate any Uniswap stack component (a v4 hook qualifies)

- Source: BRIEF.md section 4 "Uniswap Build with Uniswap $3k (3x $1k)"
- Source: [developers.uniswap.org/hackathon-feedback (form fields verified)](https://developers.uniswap.org/hackathon-feedback)

---

## 12. v4-template Project Structure and Setup

```
v4-template/
├── script/
│   ├── 00_DeployHook.s.sol          # Deploy hook with CREATE2 salt mining
│   ├── 01_CreatePoolAndAddLiquidity.s.sol  # Initialize pool + mint position
│   ├── 02_AddLiquidity.s.sol        # Add liquidity to existing pool
│   ├── 03_Swap.s.sol                # Execute a swap
│   ├── base/
│   │   ├── BaseScript.sol           # Shared config (token addrs, PoolManager, etc.)
│   │   └── LiquidityHelpers.sol     # Helpers for mint params
│   └── testing/
│       └── 00_DeployV4.s.sol        # Deploy V4 locally to Anvil
├── src/
│   └── Counter.sol                  # Example hook (beforeSwap + afterSwap counters)
├── test/
│   └── Counter.t.sol                # Example test with preconfigured pool
├── foundry.toml
└── remappings.txt
```

**Setup:**
```bash
forge install
forge test
```

**Key configuration points in BaseScript.sol:**
- `token0` and `token1` addresses — must be updated per network
- `hookContract` — set to deployed hook address
- Uses `Deployers` helper from v4-core for local deployment

**For Anvil local testing**, run `anvil --code-size-limit 40000` to avoid contract size limit errors.

- Source: [github.com/uniswapfoundation/v4-template](https://github.com/uniswapfoundation/v4-template)
- Source: [github.com/uniswapfoundation/v4-template/blob/main/script/base/BaseScript.sol](https://github.com/uniswapfoundation/v4-template/blob/main/script/base/BaseScript.sol)

---

## 13. Contradictions with BRIEF.md

### 13.1 BEFORE_SWAP_FLAG Value — CONFIRMED CORRECT
BRIEF.md states: `BEFORE_SWAP_FLAG = 1<<7`. This is **confirmed correct** per Hooks.sol source: `uint160 internal constant BEFORE_SWAP_FLAG = 1 << 7;`

### 13.2 PoolManager on Ethereum Sepolia — CONFIRMED CORRECT
BRIEF.md states: `0xE03A1074c86CFeDd5C142C4F04F1a1536e203543`. **Confirmed** by official deployments page.

### 13.3 PoolManager on Unichain Sepolia — CASE MISMATCH (cosmetic only)
BRIEF.md states: `0x00b036b58a818b1bc34d502d3fe730db729e62ac`. Official docs show same address. Ethereum addresses are case-insensitive; this is not a functional issue.

### 13.4 BaseHook from `@openzeppelin/uniswap-hooks` — CONFIRMED CORRECT
BRIEF.md states BaseHook comes from `@openzeppelin/uniswap-hooks`. **Confirmed** — the OpenZeppelin package at v1.3.0 provides `BaseHook` at `src/base/BaseHook.sol`.

### 13.5 HookMiner + `uniswapfoundation/v4-template` — CONFIRMED CORRECT
BRIEF.md mentions HookMiner and v4-template. **Confirmed** — HookMiner is used in the template's `00_DeployHook.s.sol`, imported from `@uniswap/v4-periphery/src/utils/HookMiner.sol` (actual location in repo: `test/shared/HookMiner.sol`).

### 13.6 "A hook CAN revert to block a swap" — CONFIRMED CORRECT
BRIEF.md states hooks can revert to block a swap. **Confirmed** — the `callHook` function in Hooks.sol propagates hook reverts via `CustomRevert.bubbleUpAndRevertWith`, wrapped in `HookCallFailed`.

### 13.7 "Hooks run SYNCHRONOUSLY" — CONFIRMED CORRECT
BRIEF.md states hooks run synchronously. **Confirmed** — hooks are invoked via inline `call` within the same transaction.

### 13.8 HookMiner Import Path — POTENTIAL DISCREPANCY
The v4-template imports HookMiner as `@uniswap/v4-periphery/src/utils/HookMiner.sol`, but the actual file in v4-periphery is at `test/shared/HookMiner.sol`. This is likely resolved via remappings in the template, but implementers should verify the import resolves correctly.

---

## 14. Unresolved / Requires Further Verification

1. **CREATE2 deployer on Sepolia:** The standard CREATE2 proxy (`0x4e59b44847b379578588920cA78FbF26c0B4956C`) availability on Ethereum Sepolia should be verified before deployment. It is standard on most EVM chains but should be confirmed.

2. **Test tokens on Sepolia:** The v4-template's `BaseScript.sol` uses placeholder token addresses (`0x0165878A594ca255338adfa4d48449f69242Eb8F`, `0xa513E6E4b8f2a923D98304ec87F64353C4D5C853`) that are only valid for local Anvil. We need to deploy our own test ERC20 tokens on Sepolia or use existing ones.

3. **FEEDBACK.md template:** No official template was found on the Uniswap docs or developer site. The form at `developers.uniswap.org/hackathon-feedback` asks for a link to FEEDBACK.md but does not prescribe its format. We should write honest developer feedback about hooks development experience, documentation quality, and tooling.

4. **Gas cost of BNN inference in beforeSwap:** The hook must complete within the transaction gas limit. The BNN's XNOR+popcount operations in Solidity need gas profiling. The v4-template recommends `anvil --code-size-limit 40000` for local testing, suggesting hooks can be large, but runtime gas is the real constraint.

5. **PoolSwapTest vs Universal Router vs custom SwapRouter:** Multiple swap interfaces exist on Sepolia. `PoolSwapTest` (`0x9b6b46e2c869aa39918db7f52f5557fe577b6eee`) is the simplest for testing. The v4-template uses a custom `SwapRouter` from `hookmate`. For production demo, clarify which interface to use.

6. **Dynamic fee handling:** Our hook returns `0` for the fee override (third return value). This is correct for static-fee pools. If we ever use dynamic fees (`fee = 0x800000`), the hook would need to return a valid fee with the override flag bit set.
