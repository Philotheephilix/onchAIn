// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId,PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ISentinelBNN} from "./interfaces/ISentinelBNN.sol";
import {ISentinelContextRegistry} from "./interfaces/ISentinelContextRegistry.sol";
import {SentinelTypes} from "./SentinelTypes.sol";
import {RiskGuardHook} from "./RiskGuardHook.sol";

/// @notice Single-pool, exact-input, actor-funded router. No arbitrary data/recipient.
contract GuardedSwapRouter is IUnlockCallback {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using SafeERC20 for IERC20;
    IPoolManager public immutable manager;
    ISentinelBNN public immutable bnn;
    ISentinelContextRegistry public immutable registry;
    address public immutable deploymentOwner;
    Currency public immutable currency0;
    Currency public immutable currency1;
    uint24 public immutable fee;
    int24 public immutable tickSpacing;
    address public hook;
    address public activeActor;
    bytes32 public activeContext;
    uint160 private _activeLimit;
    bool private _callbackEntered;
    error InvalidContext();
    error UnauthorizedCallback();
    error PartialFill();
    error InvalidDelta();
    error InvalidPriceLimit();
    error InvalidBinding();
    error ReentrantSwap();

    constructor(IPoolManager manager_,ISentinelBNN bnn_,ISentinelContextRegistry registry_,address owner,
        Currency c0,Currency c1,uint24 fee_,int24 spacing) {
        if (address(manager_).code.length==0 || address(bnn_).code.length==0 || address(registry_)==address(0)
            || owner==address(0) || Currency.unwrap(c0)==address(0) || Currency.unwrap(c0)>=Currency.unwrap(c1)
            || Currency.unwrap(c0).code.length==0 || Currency.unwrap(c1).code.length==0 || fee_!=3000 || spacing!=60
            || IERC20Metadata(Currency.unwrap(c0)).decimals()!=18 || IERC20Metadata(Currency.unwrap(c1)).decimals()!=18)
            revert InvalidBinding();
        manager=manager_; bnn=bnn_; registry=registry_; deploymentOwner=owner;
        currency0=c0; currency1=c1; fee=fee_; tickSpacing=spacing;
    }
    function poolKey() public view returns(PoolKey memory) {
        return PoolKey(currency0,currency1,fee,tickSpacing,IHooks(hook));
    }
    function bindHook(address hook_) external {
        if (msg.sender!=deploymentOwner || hook!=address(0) || activeActor!=address(0)
            || hook_.code.length==0 || address(registry).code.length==0 || (uint160(hook_)&0x3fff)!=0x80)
            revert InvalidBinding();
        RiskGuardHook h=RiskGuardHook(hook_);
        PoolKey memory key=PoolKey(currency0,currency1,fee,tickSpacing,IHooks(hook_));
        if (address(h.poolManager())!=address(manager) || address(h.bnn())!=address(bnn)
            || address(h.registry())!=address(registry) || h.authorizedRouter()!=address(this)
            || h.poolId()!=PoolId.unwrap(key.toId())) revert InvalidBinding();
        hook=hook_;
    }
    function swapExactInput(bytes32 id,uint160 limit) external returns(uint256 amountOut) {
        if (activeActor!=address(0)) revert ReentrantSwap();
        if (hook==address(0)) revert InvalidBinding();
        SentinelTypes.Context memory c=registry.getContext(id);
        if (c.actor!=msg.sender || c.adapter!=address(this) || c.chainId!=block.chainid
            || c.venueId!=PoolId.unwrap(poolKey().toId()) || c.expiresAt<=block.timestamp
            || c.amountIn==0 || c.amountIn>uint256(uint128(type(int128).max)) || c.minAmountOut==0
            || c.modelHash!=bnn.modelHash() || c.schemaHash!=bnn.schemaHash()
            || registry.revoked(id) || registry.consumed(id)) revert InvalidContext();
        (uint160 price,,,)=manager.getSlot0(poolKey().toId());
        if (limit<=TickMath.MIN_SQRT_PRICE || limit>=TickMath.MAX_SQRT_PRICE
            || (c.zeroForOne ? limit>=price : limit<=price)) revert InvalidPriceLimit();
        activeActor=msg.sender; activeContext=id; _activeLimit=limit;
        registry.consume(id);
        amountOut=abi.decode(manager.unlock(abi.encode(id,limit)),(uint256));
        activeActor=address(0); activeContext=0; _activeLimit=0;
    }
    function unlockCallback(bytes calldata data) external returns(bytes memory) {
        if (msg.sender!=address(manager) || activeActor==address(0) || _callbackEntered) revert UnauthorizedCallback();
        (bytes32 id,uint160 limit)=abi.decode(data,(bytes32,uint160));
        if (id!=activeContext || limit!=_activeLimit) revert UnauthorizedCallback();
        _callbackEntered=true;
        SentinelTypes.Context memory c=registry.getContext(id);
        BalanceDelta delta=manager.swap(poolKey(),SwapParams(c.zeroForOne,-int256(c.amountIn),limit),abi.encode(id));
        int128 input=c.zeroForOne ? delta.amount0() : delta.amount1();
        int128 output=c.zeroForOne ? delta.amount1() : delta.amount0();
        if (input>=0 || uint256(-int256(input))!=c.amountIn) revert PartialFill();
        if (output<=0 || uint256(int256(output))<c.minAmountOut) revert InvalidDelta();
        Currency inputCurrency=c.zeroForOne ? currency0 : currency1;
        Currency outputCurrency=c.zeroForOne ? currency1 : currency0;
        manager.sync(inputCurrency);
        IERC20(Currency.unwrap(inputCurrency)).safeTransferFrom(activeActor,address(manager),c.amountIn);
        if (manager.settle()!=c.amountIn) revert InvalidDelta();
        uint256 amountOut=uint256(int256(output));
        manager.take(outputCurrency,activeActor,amountOut);
        _callbackEntered=false;
        return abi.encode(amountOut);
    }
}
