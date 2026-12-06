// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Test} from "forge-std/Test.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {SwapParams, ModifyLiquidityParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {HookMiner} from "@uniswap/v4-periphery/src/utils/HookMiner.sol";
import {IPositionManager} from "@uniswap/v4-periphery/src/interfaces/IPositionManager.sol";
import {StateView} from "@uniswap/v4-periphery/src/lens/StateView.sol";
import {IAllowanceTransfer} from "permit2/src/interfaces/IAllowanceTransfer.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SentinelBNN} from "../src/SentinelBNN.sol";
import {ContextRegistry} from "../src/ContextRegistry.sol";
import {SentinelTypes} from "../src/SentinelTypes.sol";
import {ModelStore} from "../src/bnn/ModelStore.sol";
import {LocalDemoPolicy} from "../src/LocalDemoPolicy.sol";
import {GuardedSwapRouter} from "../src/GuardedSwapRouter.sol";
import {RiskGuardHook} from "../src/RiskGuardHook.sol";
import {DemoToken} from "../src/demo/DemoToken.sol";
import {ReentrantToken,ActorForwarder} from "./AdversarialHelpers.sol";

// Only local liquidity bootstrap. Never an execution adapter or live deployment script.
contract LiquiditySeeder is IUnlockCallback {
    IPoolManager public manager;
    constructor(IPoolManager manager_) { manager = manager_; }
    function seed(PoolKey memory key) external {
        manager.unlock(abi.encode(key));
    }
    function unlockCallback(bytes calldata data) external returns(bytes memory) {
        require(msg.sender == address(manager));
        PoolKey memory key = abi.decode(data, (PoolKey));
        (BalanceDelta delta,) = manager.modifyLiquidity(key,
            ModifyLiquidityParams(-600, 600, 1000 ether, bytes32(0)), "");
        _pay(key.currency0, delta.amount0()); _pay(key.currency1, delta.amount1());
        return "";
    }
    function _pay(Currency c, int128 delta) internal {
        require(delta < 0);
        manager.sync(c);
        IERC20(Currency.unwrap(c)).transfer(address(manager), uint256(-int256(delta)));
        manager.settle();
    }
}

contract RiskGuardHookTest is Test {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    bytes32 constant MODEL = 0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001;
    bytes32 constant SCHEMA = 0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693;
    IPoolManager manager;
    SentinelBNN bnn;
    ContextRegistry registry;
    LocalDemoPolicy policy;
    GuardedSwapRouter router;
    RiskGuardHook hook;
    DemoToken token0;
    DemoToken token1;
    PoolKey key;
    address actor = address(0xA11CE);
    uint64 nonce;
    bytes32 minedSalt;

    function setUp() public {
        vm.warp(1000);
        manager = IPoolManager(deployCode("core-out/PoolManager.sol/PoolManager.json", abi.encode(address(this))));
        bytes memory payload = vm.readFileBinary("fixtures/payload.bin");
        ModelStore store = new ModelStore(payload);
        bnn = new SentinelBNN(address(store), address(store).codehash, MODEL, SCHEMA);
        token0 = new DemoToken("Demo A", "DMA", 100000 ether, address(this));
        token1 = new DemoToken("Demo B", "DMB", 100000 ether, address(this));
        if (address(token0) > address(token1)) (token0, token1) = (token1, token0);
        policy = new LocalDemoPolicy(address(this), MODEL, SCHEMA);
        policy.installLocalPolicy(1, 2000, 488, new bytes32[](0), new bytes32[](0));
        // Registry's paired adapter/venue is immutable. Reserve its CREATE address,
        // deploy disabled router and mined hook first, then fulfill registry at nonce+2.
        address registryAddress = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 2);
        router = new GuardedSwapRouter(manager, bnn, ContextRegistry(registryAddress), address(this),
            Currency.wrap(address(token0)), Currency.wrap(address(token1)), 3000, 60);
        bytes memory args = abi.encode(manager, bnn, ContextRegistry(registryAddress), policy, address(router),
            Currency.wrap(address(token0)), Currency.wrap(address(token1)), uint24(3000), int24(60));
        (address predicted, bytes32 salt) = HookMiner.find(address(this), Hooks.BEFORE_SWAP_FLAG,
            type(RiskGuardHook).creationCode, args);
        minedSalt = salt;
        hook = new RiskGuardHook{salt:salt}(manager, bnn, ContextRegistry(registryAddress), policy, address(router),
            Currency.wrap(address(token0)), Currency.wrap(address(token1)), 3000, 60);
        assertEq(address(hook), predicted);
        key = PoolKey(Currency.wrap(address(token0)), Currency.wrap(address(token1)), 3000, 60, hook);
        address[] memory adapters = new address[](1); adapters[0] = address(router);
        bytes32[] memory venues = new bytes32[](1); venues[0] = PoolId.unwrap(key.toId());
        registry = new ContextRegistry(address(this), MODEL, SCHEMA, adapters, venues);
        assertEq(address(registry), registryAddress);
        router.bindHook(address(hook));
        manager.initialize(key, uint160(1 << 96));
        LiquiditySeeder seeder = new LiquiditySeeder(manager);
        token0.transfer(address(seeder), 100 ether); token1.transfer(address(seeder), 100 ether);
        seeder.seed(key);
        assertGt(manager.getLiquidity(key.toId()), 0);
        token0.transfer(actor, 100 ether); token1.transfer(actor, 100 ether);
        vm.startPrank(actor);
        token0.approve(address(router), 100 ether); token1.approve(address(router), 100 ether);
        vm.stopPrank();
    }
    function context(string memory name, bool direction, uint256 amount, uint256 minOut)
        internal returns(SentinelTypes.Context memory c) {
        string memory json = vm.readFile("fixtures/contexts.json");
        string memory prefix = string.concat(".fixtures.", name, ".words");
        string[] memory words = vm.parseJsonStringArray(json, prefix);
        c = SentinelTypes.Context(block.chainid, actor, address(router), PoolId.unwrap(key.toId()),
            direction, amount, minOut, 1900, ++nonce,
            [uint64(vm.parseUint(words[0])), uint64(vm.parseUint(words[1])), uint64(vm.parseUint(words[2]))], MODEL, SCHEMA);
    }
    function admit(string memory name) internal returns(bytes32) {
        return registry.register(context(name, true, 1 ether, 1));
    }
    function swap(bytes32 id) internal returns(uint256) {
        vm.prank(actor); return router.swapExactInput(id, TickMath.MIN_SQRT_PRICE + 1);
    }
    function stateHash(bytes32 id) internal view returns(bytes32) {
        (uint160 price,int24 tick,uint24 protocolFee,uint24 lpFee) = manager.getSlot0(key.toId());
        (uint256 fee0,uint256 fee1) = manager.getFeeGrowthGlobals(key.toId());
        bytes32 balances = keccak256(abi.encode(token0.balanceOf(actor), token1.balanceOf(actor),
            token0.balanceOf(address(manager)), token1.balanceOf(address(manager))));
        bytes32 poolState = keccak256(abi.encode(price,tick,protocolFee,lpFee,manager.getLiquidity(key.toId()),fee0,fee1));
        return keccak256(abi.encode(balances,poolState,registry.consumed(id),router.activeActor(),router.activeContext()));
    }
    function assertDenied(string memory name, uint16 score) internal {
        bytes32 id = admit(name);
        SentinelTypes.Context memory c = registry.getContext(id);
        bytes memory inner = abi.encodeWithSelector(RiskGuardHook.RiskDenied.selector,
            id, keccak256(abi.encode(c.words)), MODEL, score, uint64(1));
        bytes memory outer = abi.encodeWithSelector(bytes4(keccak256("WrappedError(address,bytes4,bytes,bytes)")),
            address(hook), IHooks.beforeSwap.selector, inner, abi.encodeWithSelector(Hooks.HookCallFailed.selector));
        bytes32 beforeState = stateHash(id);
        vm.prank(actor); vm.expectRevert(outer);
        router.swapExactInput(id, TickMath.MIN_SQRT_PRICE + 1);
        assertEq(stateHash(id), beforeState);
        assertEq(hook.allowedEvidenceId(id), 0);
    }
    function testSafe304SwapsAndConsumes() public {
        bytes32 id = admit("safe"); uint256 beforeIn = token0.balanceOf(actor); uint256 beforeOut = token1.balanceOf(actor);
        uint256 out = swap(id); assertGt(out, 0);
        assertEq(beforeIn-token0.balanceOf(actor), 1 ether); assertEq(token1.balanceOf(actor)-beforeOut, out);
        assertTrue(registry.consumed(id)); assertEq(router.activeActor(), address(0)); assertEq(router.activeContext(), 0);
        SentinelTypes.EvaluationEvidence memory e = hook.getEvidence(hook.allowedEvidenceId(id));
        assertEq(e.score, 304); assertEq(e.margin, -52); assertEq(e.actor, actor); assertEq(e.contextId, id);
    }
    function testRisk888AtomicallyDeniedWithNestedError() public { assertDenied("risk", 888); }
    function testDefer520AtomicallyDeniedWithNestedError() public { assertDenied("defer", 520); }
    function testReverseDirectionUsesActorFundedDebt() public {
        bytes32 id = registry.register(context("safe", false, 1 ether, 1));
        uint256 beforeIn = token1.balanceOf(actor); uint256 beforeOut = token0.balanceOf(actor);
        vm.prank(actor); uint256 out = router.swapExactInput(id, TickMath.MAX_SQRT_PRICE - 1);
        assertEq(beforeIn-token1.balanceOf(actor), 1 ether); assertEq(token0.balanceOf(actor)-beforeOut, out);
    }
    function testConsumedContextCannotReplay() public {
        bytes32 id = admit("safe"); swap(id); bytes32 beforeState = stateHash(id);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        router.swapExactInput(id, TickMath.MIN_SQRT_PRICE + 1); assertEq(stateHash(id), beforeState);
    }
    function testRevokedAndExpiredContext() public {
        bytes32 id = admit("safe"); registry.revoke(id);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        router.swapExactInput(id, TickMath.MIN_SQRT_PRICE+1);
        id = admit("safe"); vm.warp(1900);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        router.swapExactInput(id, TickMath.MIN_SQRT_PRICE+1); assertFalse(registry.consumed(id));
    }
    function testForgedActorAndCallbackRejected() public {
        bytes32 id = admit("safe");
        vm.prank(address(42)); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        router.swapExactInput(id, TickMath.MIN_SQRT_PRICE+1);
        vm.expectRevert(GuardedSwapRouter.UnauthorizedCallback.selector); router.unlockCallback(abi.encode(uint160(1)));
        vm.prank(address(manager)); vm.expectRevert(GuardedSwapRouter.UnauthorizedCallback.selector);
        router.unlockCallback(abi.encode(uint160(1)));
    }
    function testHookOnlyManagerAndAuthenticatedRouter() public {
        bytes32 id = admit("safe"); SwapParams memory params = SwapParams(true,-1 ether,TickMath.MIN_SQRT_PRICE+1);
        vm.expectRevert(); hook.beforeSwap(address(router),key,params,abi.encode(id));
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.UnauthorizedRouter.selector);
        hook.beforeSwap(address(42),key,params,abi.encode(id));
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,abi.encode(id));
    }
    function testPartialFillRollsBackAllState() public {
        bytes32 id = registry.register(context("safe",true,10 ether,1)); bytes32 beforeState = stateHash(id);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.PartialFill.selector);
        router.swapExactInput(id, TickMath.getSqrtPriceAtTick(-1));
        assertEq(stateHash(id), beforeState); assertEq(hook.allowedEvidenceId(id), 0);
    }
    function testMinimumOutputRollsBack() public {
        bytes32 id = registry.register(context("safe",true,1 ether,2 ether)); bytes32 beforeState = stateHash(id);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidDelta.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1); assertEq(stateHash(id), beforeState);
    }
    function testAllowanceFailureRollsBack() public {
        bytes32 id = admit("safe"); vm.prank(actor); token0.approve(address(router),0); bytes32 beforeState = stateHash(id);
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertEq(stateHash(id), beforeState); assertEq(hook.allowedEvidenceId(id), 0);
    }
    function testWrongPriceDirectionAndBounds() public {
        bytes32 id = admit("safe");
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidPriceLimit.selector);
        router.swapExactInput(id,TickMath.MAX_SQRT_PRICE-1);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidPriceLimit.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE);
    }
    function testBindingLockedAndUnknownContext() public {
        vm.expectRevert(GuardedSwapRouter.InvalidBinding.selector); router.bindHook(address(hook));
        vm.prank(actor); vm.expectRevert(ContextRegistry.UnknownContext.selector);
        router.swapExactInput(bytes32(uint256(42)),TickMath.MIN_SQRT_PRICE+1);
    }
    function testPausedExpiredAndTightenedPolicy() public {
        bytes32 id = admit("safe"); policy.setPaused(true);
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertFalse(registry.consumed(id)); policy.setPaused(false);
        policy.installLocalPolicy(2,2000,303,new bytes32[](0),new bytes32[](0));
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertFalse(registry.consumed(id)); (int32 margin,uint16 score) = bnn.evaluate(registry.getContext(id).words);
        assertEq(margin,-52); assertEq(score,304);
        policy.installLocalPolicy(3,1100,488,new bytes32[](0),new bytes32[](0)); vm.warp(1100);
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
    }
    function testActorAndVenueBlocklist() public {
        bytes32 id = admit("safe"); bytes32[] memory actors = new bytes32[](1); actors[0] = bytes32(uint256(uint160(actor)));
        policy.installLocalPolicy(2,2000,488,actors,new bytes32[](0));
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        bytes32[] memory venues = new bytes32[](1); venues[0] = PoolId.unwrap(key.toId());
        policy.installLocalPolicy(3,2000,488,new bytes32[](0),venues);
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertFalse(registry.consumed(id));
    }
    function testRegistryAdmissionAndNonceBoundaries() public {
        SentinelTypes.Context memory c = context("safe",true,1 ether,1);
        vm.prank(actor); vm.expectRevert(ContextRegistry.NotPublisher.selector); registry.register(c);
        c.chainId++; vm.expectRevert(ContextRegistry.InvalidContext.selector); registry.register(c); c.chainId--;
        c.schemaHash = bytes32(uint256(1)); vm.expectRevert(ContextRegistry.InvalidContext.selector); registry.register(c); c.schemaHash=SCHEMA;
        c.modelHash = bytes32(uint256(1)); vm.expectRevert(ContextRegistry.InvalidContext.selector); registry.register(c); c.modelHash=MODEL;
        c.amountIn = 0; vm.expectRevert(ContextRegistry.InvalidContext.selector); registry.register(c); c.amountIn=1 ether;
        c.minAmountOut = 0; vm.expectRevert(ContextRegistry.InvalidContext.selector); registry.register(c); c.minAmountOut=1;
        bytes32 id = registry.register(c); vm.expectRevert(ContextRegistry.NonceAlreadyUsed.selector); registry.register(c);
        vm.prank(actor); vm.expectRevert(ContextRegistry.NotContextAdapter.selector); registry.consume(id);
    }
    function testForwarderCannotBorrowEOAIdentity() public {
        bytes32 id=admit("safe"); ActorForwarder forwarder=new ActorForwarder();
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        forwarder.forward(router,id,TickMath.MIN_SQRT_PRICE+1);
        assertFalse(registry.consumed(id));
    }
    function testReentrantTokenCannotNestSwap() public {
        bytes32 id=admit("safe"); bytes32 beforeState=stateHash(id);
        ReentrantToken malicious=new ReentrantToken();
        // Test-only hostile token runtime on the existing input address, preserving
        // the ERC20's real balances/allowances. No production token support claim.
        vm.etch(address(token0),address(malicious).code);
        ReentrantToken(address(token0)).arm(router,id,TickMath.MIN_SQRT_PRICE+1,true);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.ReentrantSwap.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertEq(stateHash(id),beforeState); assertEq(hook.allowedEvidenceId(id),0);
        ReentrantToken(address(token0)).arm(router,id,TickMath.MIN_SQRT_PRICE+1,false);
        assertGt(swap(id),0);
    }
    function testMalformedHookDataAndParameterBinding() public {
        bytes32 id = admit("safe");
        vm.prank(address(router)); registry.consume(id);
        vm.mockCall(address(router),abi.encodeWithSignature("activeActor()"),abi.encode(actor));
        vm.mockCall(address(router),abi.encodeWithSignature("activeContext()"),abi.encode(id));
        SwapParams memory params = SwapParams(true,-1 ether,TickMath.MIN_SQRT_PRICE+1);
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,new bytes(31));
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,new bytes(33));
        params.amountSpecified = 1 ether;
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,abi.encode(id));
        params.amountSpecified = -2 ether;
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,abi.encode(id));
        params.amountSpecified = -1 ether; params.zeroForOne = false;
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,abi.encode(id));
        params.zeroForOne = true; PoolKey memory wrongKey = key; wrongKey.fee=500;
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),wrongKey,params,abi.encode(id));
        vm.mockCall(address(router),abi.encodeWithSignature("activeContext()"),abi.encode(bytes32(uint256(42))));
        vm.prank(address(manager)); vm.expectRevert(RiskGuardHook.InvalidContext.selector);
        hook.beforeSwap(address(router),key,params,abi.encode(id));
    }
    function testFalseReturnInputAndOutputTransferRollBack() public {
        bytes32 id=admit("safe"); bytes32 beforeState=stateHash(id);
        vm.mockCall(address(token0),abi.encodeWithSelector(IERC20.transferFrom.selector,actor,address(manager),1 ether),abi.encode(false));
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertEq(stateHash(id),beforeState); assertEq(hook.allowedEvidenceId(id),0);
        vm.clearMockedCalls();
        vm.mockCall(address(token1),abi.encodeWithSelector(IERC20.transfer.selector),abi.encode(false));
        vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertEq(stateHash(id),beforeState); assertEq(hook.allowedEvidenceId(id),0);
    }
    function testUnsettledDebtFailsClosed() public {
        bytes32 id=admit("safe"); bytes32 beforeState=stateHash(id);
        // A false settlement result must not be treated as a fully funded swap.
        vm.mockCall(address(manager),abi.encodeWithSelector(IPoolManager.settle.selector),abi.encode(uint256(0)));
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidDelta.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        assertEq(stateHash(id),beforeState); assertEq(hook.allowedEvidenceId(id),0);
    }
    function testLiquidityExhaustionIsPartialFill() public {
        bytes32 id=registry.register(context("safe",true,100 ether,1)); bytes32 beforeState=stateHash(id);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.PartialFill.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1); assertEq(stateHash(id),beforeState);
    }
    function testSignedInputLimitAndUnboundRouter() public {
        bytes32 id=registry.register(context("safe",true,uint256(uint128(type(int128).max))+1,1));
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidContext.selector);
        router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        GuardedSwapRouter unbound=new GuardedSwapRouter(manager,bnn,registry,address(this),key.currency0,key.currency1,3000,60);
        vm.expectRevert(GuardedSwapRouter.InvalidBinding.selector); unbound.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
        vm.prank(actor); vm.expectRevert(GuardedSwapRouter.InvalidBinding.selector); unbound.bindHook(address(hook));
        vm.expectRevert(GuardedSwapRouter.InvalidBinding.selector); unbound.bindHook(address(hook));
    }
    function testScoreBoundaryGatingWithExplicitUnitMocks() public {
        uint16[6] memory scores=[uint16(0),488,489,551,552,1000];
        for(uint256 i;i<scores.length;++i) {
            bytes32 id=admit("safe"); SentinelTypes.Context memory c=registry.getContext(id);
            vm.mockCall(address(bnn),abi.encodeCall(bnn.evaluate,(c.words)),abi.encode(int32(0),scores[i]));
            if(scores[i]>488) {
                vm.prank(actor); vm.expectRevert(); router.swapExactInput(id,TickMath.MIN_SQRT_PRICE+1);
                assertFalse(registry.consumed(id)); assertEq(hook.allowedEvidenceId(id),0);
            } else { assertGt(swap(id),0); assertEq(hook.getEvidence(hook.allowedEvidenceId(id)).score,scores[i]); }
            vm.clearMockedCalls();
        }
    }
    function testUnknownEvidenceRejected() public {
        vm.expectRevert(RiskGuardHook.UnknownEvidence.selector); hook.getEvidence(bytes32(uint256(42)));
    }
    function testWrongAddressHookDeploymentFails() public {
        vm.expectRevert();
        new RiskGuardHook(manager,bnn,registry,policy,address(router),key.currency0,key.currency1,3000,60);
    }
    function testMinedFlagsAndNormalRuntimeSizes() public {
        emit log_named_address("local mined hook",address(hook)); emit log_named_bytes32("CREATE2 salt",minedSalt);
        assertEq(uint160(address(hook)) & 0x3fff, 0x80);
        Hooks.Permissions memory p = hook.getHookPermissions();
        assertEq(keccak256(abi.encode(p)), keccak256(abi.encode(Hooks.Permissions(false,false,false,false,false,false,true,false,false,false,false,false,false,false))));
        assertLe(address(hook).code.length,24576); assertLe(address(router).code.length,24576);
    }
}
