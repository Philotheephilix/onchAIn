// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Test} from "forge-std/Test.sol";
import {HederaPolicySourceOApp} from "../../contracts/HederaPolicySourceOApp.sol";
import {SepoliaPolicyMirrorOApp} from "../../contracts/SepoliaPolicyMirrorOApp.sol";
import {EndpointStub} from "../../contracts/test/EndpointStub.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
import {ISentinelEvaluationSource} from "canonical/interfaces/ISentinelEvaluationSource.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {OptionsBuilder} from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol";
import {EnforcedOptionParam} from "@layerzerolabs/oapp-evm/contracts/oapp/interfaces/IOAppOptionsType3.sol";
import {MessagingParams} from "@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol";
import {Origin,MessagingFee,MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {ModifyLiquidityParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
interface IToken { function transfer(address,uint256) external returns(bool); function approve(address,uint256) external returns(bool); function balanceOf(address) external view returns(uint256); }
interface IRouter { function bindHook(address) external; function swapExactInput(bytes32,uint160) external returns(uint256); }
interface IRegistry { function register(T.Context calldata) external returns(bytes32); function consumed(bytes32) external view returns(bool); function revoke(bytes32) external; }
interface IHook { function allowedEvidenceId(bytes32) external view returns(bytes32); }
// Local-only liquidity bootstrap; actual pinned PoolManager settlement, no scoring/evidence stubs.
contract Seeder is IUnlockCallback {
 IPoolManager manager;
 constructor(IPoolManager m) { manager=m; }
 function seed(PoolKey memory k) external { manager.unlock(abi.encode(k)); }
 function unlockCallback(bytes calldata data) external returns(bytes memory) {
  require(msg.sender==address(manager)); PoolKey memory k=abi.decode(data,(PoolKey));
  (BalanceDelta d,)=manager.modifyLiquidity(k,ModifyLiquidityParams(-600,600,1000 ether,0),"");
  _pay(k.currency0,d.amount0()); _pay(k.currency1,d.amount1()); return "";
 }
 function _pay(Currency c,int128 debt) private { manager.sync(c); IToken(Currency.unwrap(c)).transfer(address(manager),uint256(-int256(debt))); manager.settle(); }
}
contract LayerZeroTest is Test {
 using OptionsBuilder for bytes;
 string constant BASE="../";
 bytes32 constant MODEL=0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001;
 bytes32 constant SCHEMA=0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693;
 address constant TOKEN0=0xC04f6190345e1Bf74f357cb5623D1D7A4E378861;
 address constant TOKEN1=0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b;
 EndpointStub he; EndpointStub se; HederaPolicySourceOApp source; SepoliaPolicyMirrorOApp mirror;
 ISentinelBNN bnn; IPoolManager manager; IRouter router; IRegistry registry; address hook; PoolKey key; bytes32 pool;
 uint64 nonce;
 function artifact(string memory file,bytes memory args) private returns(address deployed) {
  bytes memory init=abi.encodePacked(vm.getCode(string.concat(BASE,file)),args);
  assembly ("memory-safe") { deployed:=create(0,add(init,32),mload(init)) } require(deployed!=address(0),"artifact deployment failed");
 }
 function artifactLocal(string memory name,bytes memory args) private returns(address deployed) {
  string memory json=vm.readFile(string.concat("build/",name,".json")); bytes memory init=abi.encodePacked(vm.parseJsonBytes(json,".bytecode"),args);
  assembly ("memory-safe") { deployed:=create(0,add(init,32),mload(init)) } require(deployed!=address(0),"Shanghai OApp artifact deployment failed");
 }
 function setUp() public {
  vm.warp(1000); vm.deal(address(this),10 ether); vm.chainId(11155111);
  // Real frozen model runtime/data copied from unchanged artifacts into local fixture ONLY.
  bytes memory payload=vm.readFileBinary(string.concat(BASE,"uniswap/fixtures/payload.bin"));
  address data=artifact("models/risk-guard-bnn/contracts/build/ModelStore.json",abi.encode(payload));
  bnn=ISentinelBNN(artifact("models/risk-guard-bnn/contracts/build/SentinelBNN.json",abi.encode(data,data.codehash,MODEL,SCHEMA)));
  assertEq(address(bnn).codehash,0x2dbf9d8eeaef38bc4d62a579ba1a680e71b5e015d0383b3e6a26d7a4bddacc78);
  he=new EndpointStub(40285); se=new EndpointStub(40161);
  source=HederaPolicySourceOApp(artifactLocal("HederaPolicySourceOApp",abi.encode(address(he),address(this),bnn)));
  mirror=SepoliaPolicyMirrorOApp(artifactLocal("SepoliaPolicyMirrorOApp",abi.encode(address(se),address(this),bnn,address(this))));
  source.setPeer(40161,bytes32(uint256(uint160(address(mirror))))); mirror.setPeer(40285,bytes32(uint256(uint160(address(source)))));
  EnforcedOptionParam[] memory opts=new EnforcedOptionParam[](1);
  opts[0]=EnforcedOptionParam(40161,1,OptionsBuilder.newOptions().addExecutorLzReceiveOption(8000000,0)); source.setEnforcedOptions(opts);
  opts[0]=EnforcedOptionParam(40285,2,OptionsBuilder.newOptions().addExecutorLzReceiveOption(1000000,0)); mirror.setEnforcedOptions(opts);
  manager=IPoolManager(artifact("uniswap/core-out/PoolManager.sol/PoolManager.json",abi.encode(address(this))));
  address token=artifact("uniswap/out/DemoToken.sol/DemoToken.json",abi.encode("Local fixture","FIX",100000 ether,address(this)));
  // Fixed-address local state fixtures reuse real token runtime. No live mint/replacement.
  vm.etch(TOKEN0,token.code); vm.etch(TOKEN1,token.code);
  vm.store(TOKEN0,keccak256(abi.encode(address(this),uint256(0))),bytes32(uint256(100000 ether)));
  vm.store(TOKEN1,keccak256(abi.encode(address(this),uint256(0))),bytes32(uint256(100000 ether)));
  uint64 n=vm.getNonce(address(this)); address predicted=vm.computeCreateAddress(address(this),n+2);
  router=IRouter(artifact("uniswap/out/GuardedSwapRouter.sol/GuardedSwapRouter.json",abi.encode(manager,bnn,predicted,address(this),TOKEN0,TOKEN1,uint24(3000),int24(60))));
  bytes memory init=abi.encodePacked(vm.getCode(string.concat(BASE,"uniswap/out/RiskGuardHook.sol/RiskGuardHook.json")),abi.encode(manager,bnn,predicted,mirror,address(router),TOKEN0,TOKEN1,uint24(3000),int24(60)));
  bytes32 hash=keccak256(init); bytes32 salt;
  for(uint i;i<200000;i++) { salt=bytes32(i); hook=address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff),address(this),salt,hash))))); if((uint160(hook)&0x3fff)==0x80) break; }
  assertEq(uint160(hook)&0x3fff,0x80);
  address deployed; assembly ("memory-safe") { deployed:=create2(0,add(init,32),mload(init),salt) } assertEq(deployed,hook);
  key=PoolKey(Currency.wrap(TOKEN0),Currency.wrap(TOKEN1),3000,60,IHooks(hook)); pool=keccak256(abi.encode(key));
  address[] memory adapters=new address[](1); adapters[0]=address(router); bytes32[] memory venues=new bytes32[](1); venues[0]=pool;
  registry=IRegistry(artifact("models/risk-guard-bnn/contracts/build/ContextRegistry.json",abi.encode(address(this),MODEL,SCHEMA,adapters,venues)));
  assertEq(address(registry),predicted); router.bindHook(hook);
  manager.initialize(key,uint160(1<<96)); Seeder seed=new Seeder(manager);
  IToken(TOKEN0).transfer(address(seed),100 ether); IToken(TOKEN1).transfer(address(seed),100 ether); seed.seed(key);
  IToken(TOKEN0).approve(address(router),100 ether);
 }
 function finalize() private { mirror.bindEvidenceSource(ISentinelEvaluationSource(hook)); source.finalizeSetup(source.localConfigHash()); mirror.finalizeSetup(mirror.localConfigHash()); }
 function snapshot(uint64 v,uint16 cutoff,uint64 ttl) private pure returns(T.PolicySnapshot memory) { return T.PolicySnapshot(MODEL,SCHEMA,v,ttl,cutoff,new T.BlockedSubject[](0)); }
 function packet(T.PolicySnapshot memory p) private pure returns(bytes memory) { return abi.encode(uint16(1),uint16(1),abi.encode(p)); }
 function deliver(T.PolicySnapshot memory p) private { se.deliver(address(mirror),Origin(40285,bytes32(uint256(uint160(address(source)))),p.version),bytes32(uint256(p.version)),packet(p)); }
 function admit() private returns(bytes32) {
  string memory f=vm.readFile(string.concat(BASE,"uniswap/fixtures/contexts.json")); string[] memory w=vm.parseJsonStringArray(f,".fixtures.safe.words");
  uint64[3] memory words=[uint64(vm.parseUint(w[0])),uint64(vm.parseUint(w[1])),uint64(vm.parseUint(w[2]))];
  (int32 margin,uint16 score)=bnn.evaluate(words); assertEq(margin,-52); assertEq(score,304);
  return registry.register(T.Context(block.chainid,address(this),address(router),pool,true,1 ether,1,5000,++nonce,words,MODEL,SCHEMA));
 }
 function testBootstrapRealV4YThenPolicyOnlyXDeniedReverse() public {
  finalize(); assertTrue(source.setupReady()); assertTrue(mirror.setupReady());
  // Representative endpoint reverse price is provisional, not stored fake evidence.
  vm.expectRevert(); mirror.quoteEvidence(bytes32(uint256(42)),"");
  T.EvaluationEvidence memory representative; bytes memory representativePayload=abi.encode(uint16(1),uint16(2),abi.encode(representative)); assertEq(representativePayload.length,512);
  MessagingFee memory provisional=se.quote(MessagingParams(40285,bytes32(uint256(uint160(address(source)))),representativePayload,mirror.enforcedOptions(40285,2),false),address(mirror)); assertEq(provisional.nativeFee,7);
  T.PolicySnapshot memory p=snapshot(1,488,4000); source.commitPolicy(p);
  assertEq(source.quotePolicy(1,"").nativeFee,7);
  uint simulation=vm.snapshotState(); source.sendPolicy{value:7}(1,""); vm.revertToState(simulation); assertEq(he.lastMessage().length,0);
  source.sendPolicy{value:7}(1,""); assertEq(he.lastValue(),7); assertEq(he.lastMessage(),packet(p)); deliver(p);
  bytes32 y=admit(); assertGt(router.swapExactInput(y,4295128740),0); assertTrue(registry.consumed(y));
  bytes32 yid=IHook(hook).allowedEvidenceId(y); assertEq(mirror.quoteEvidence(yid,"").nativeFee,7);
  mirror.sendEvidence{value:7}(yid,""); assertEq(se.lastMessage().length,512);
  he.deliver(address(source),Origin(40161,bytes32(uint256(uint160(address(mirror)))),1),bytes32(uint256(101)),se.lastMessage());
  (,T.EvaluationEvidence memory ey)=source.getReceivedEvidence(bytes32(uint256(101))); assertEq(ey.evidenceId,yid); assertEq(ey.status,1);
  bytes32 x=admit(); uint snap=vm.snapshotState(); assertGt(router.swapExactInput(x,4295128740),0); vm.revertToState(snap); assertFalse(registry.consumed(x));
  p=snapshot(2,303,4000); source.commitPolicy(p); source.sendPolicy{value:7}(2,""); deliver(p);
  uint before0=IToken(TOKEN0).balanceOf(address(this)); vm.expectRevert(); router.swapExactInput(x,4295128740);
  assertFalse(registry.consumed(x)); assertEq(IToken(TOKEN0).balanceOf(address(this)),before0); assertEq(IHook(hook).allowedEvidenceId(x),0);
  bytes32 xid=mirror.recordRejectedEvaluation(x,2,bytes32(uint256(999))); T.EvaluationEvidence memory ex=mirror.getRejectedEvidence(xid); assertEq(ex.score,304); assertEq(ex.provenance,2);
  mirror.sendEvidence{value:7}(xid,""); he.deliver(address(source),Origin(40161,bytes32(uint256(uint160(address(mirror)))),2),bytes32(uint256(102)),se.lastMessage());
  (,ex)=source.getReceivedEvidence(bytes32(uint256(102))); assertEq(ex.evidenceId,xid); assertEq(ex.sourceTxHash,bytes32(uint256(999)));
  vm.warp(6000); assertEq(mirror.quoteEvidence(yid,"").nativeFee,7); assertEq(mirror.quoteEvidence(xid,"").nativeFee,7);
 }
 function testUnfinalizedPrematureDeliveryAndMissingReverseFailClosed() public {
  deliverExpectRevert(snapshot(1,488,4000)); (uint64 v,,,,)=mirror.policyState(); assertEq(v,0);
  bytes32 hash=mirror.localConfigHash(); vm.expectRevert(); mirror.finalizeSetup(hash);
  source.commitPolicy(snapshot(1,488,4000)); vm.expectRevert(); source.quotePolicy(1,"");
  se.setReceiveMissing(true); mirror.bindEvidenceSource(ISentinelEvaluationSource(hook)); hash=mirror.localConfigHash(); vm.expectRevert(); mirror.finalizeSetup(hash);
 }
 function deliverExpectRevert(T.PolicySnapshot memory p) private { vm.expectRevert(); se.deliver(address(mirror),Origin(40285,bytes32(uint256(uint160(address(source)))),p.version),bytes32(uint256(p.version)),packet(p)); }
 function testFinalizeOwnerExactlyOnceDigestDriftRestoreGetterFailure() public {
  mirror.bindEvidenceSource(ISentinelEvaluationSource(hook)); bytes32 hash=mirror.localConfigHash();
  vm.prank(address(42)); vm.expectRevert(); mirror.finalizeSetup(hash); vm.expectRevert(); mirror.finalizeSetup(bytes32(uint256(7)));
  mirror.finalizeSetup(hash); vm.expectRevert(); mirror.finalizeSetup(hash);
  source.finalizeSetup(source.localConfigHash()); deliver(snapshot(1,488,4000));
  mirror.setPeer(40285,bytes32(uint256(42))); assertFalse(mirror.setupReady()); (uint64 v,,,,)=mirror.policyState(); assertEq(v,0);
  mirror.setPeer(40285,bytes32(uint256(uint160(address(source))))); assertTrue(mirror.setupReady());
  se.setFailure(true); assertFalse(mirror.setupReady()); (v,,,,)=mirror.policyState(); assertEq(v,0); se.setFailure(false); assertTrue(mirror.setupReady());
  vm.expectRevert(); mirror.bindEvidenceSource(ISentinelEvaluationSource(hook));
 }
 function testAuthExactPaymentAndOptions() public {
  finalize(); source.commitPolicy(snapshot(1,488,4000));
  vm.expectRevert(); source.sendPolicy{value:6}(1,""); vm.expectRevert(); source.sendPolicy{value:8}(1,""); vm.expectRevert(); source.quotePolicy(1,hex"0003");
  Origin memory wrong=Origin(40285,bytes32(uint256(42)),1); vm.expectRevert(); se.deliver(address(mirror),wrong,bytes32(uint256(1)),packet(snapshot(1,488,4000)));
  wrong.sender=bytes32(uint256(uint160(address(source)))); vm.expectRevert(); mirror.lzReceive(wrong,bytes32(uint256(1)),packet(snapshot(1,488,4000)),address(this),"");
 }
 function testExpiredPolicyUnexpiredContextCannotRecomputeAndHistoricalCanSend() public {
  finalize(); deliver(snapshot(1,303,1100)); bytes32 x=admit(); bytes32 id=mirror.recordRejectedEvaluation(x,1,bytes32(uint256(1)));
  vm.warp(1100); vm.expectRevert(); mirror.recordRejectedEvaluation(x,1,bytes32(uint256(2))); assertEq(mirror.quoteEvidence(id,"").nativeFee,7);
 }
 function testRecomputeWrongVersionZeroHashRevokedBlocked() public {
  finalize(); deliver(snapshot(1,303,4000)); bytes32 x=admit();
  vm.expectRevert(); mirror.recordRejectedEvaluation(x,0,bytes32(uint256(1))); vm.expectRevert(); mirror.recordRejectedEvaluation(x,1,0);
  T.PolicySnapshot memory p=snapshot(2,303,4000); p.blocked=new T.BlockedSubject[](1); p.blocked[0]=T.BlockedSubject(11155111,1,bytes32(uint256(uint160(address(this))))); deliver(p);
  vm.expectRevert(); mirror.recordRejectedEvaluation(x,2,bytes32(uint256(1))); registry.revoke(x); vm.expectRevert(); mirror.recordRejectedEvaluation(x,2,bytes32(uint256(1)));
 }
 function testFullReplacementStaleNoResurrectionAndGolden6528() public {
  finalize(); T.PolicySnapshot memory p=snapshot(1,488,4000); p.blocked=new T.BlockedSubject[](64);
  for(uint i;i<64;i++) p.blocked[i]=T.BlockedSubject(11155111,2,bytes32(i+1)); assertEq(packet(p).length,6528);
  source.commitPolicy(p); source.sendPolicy{value:7}(1,""); deliver(p); assertTrue(mirror.isBlocked(11155111,2,bytes32(uint256(1))));
  deliver(snapshot(2,303,4000)); assertFalse(mirror.isBlocked(11155111,2,bytes32(uint256(1))));
  vm.warp(4100); se.deliver(address(mirror),Origin(40285,bytes32(uint256(uint160(address(source)))),3),bytes32(uint256(3)),packet(p));
  (uint64 v,,,,)=mirror.policyState(); assertEq(v,2); assertFalse(mirror.isBlocked(11155111,2,bytes32(uint256(1))));
 }
 function testWorstCase64Old64NewReceiveGas() public {
  finalize(); T.PolicySnapshot memory p=snapshot(1,488,4000); p.blocked=new T.BlockedSubject[](64);
  for(uint i;i<64;i++)p.blocked[i]=T.BlockedSubject(11155111,2,bytes32(i+1)); deliver(p);
  p.version=2; for(uint i;i<64;i++)p.blocked[i].subjectId=bytes32(i+1000);
  bytes memory message=packet(p); Origin memory origin=Origin(40285,bytes32(uint256(uint160(address(source)))),2);
  uint start=gasleft(); se.deliver(address(mirror),origin,bytes32(uint256(2)),message); uint used=start-gasleft(); emit log_named_uint("local_64_old_64_new_receive_gas",used);
  assertLt(used,8000000); assertFalse(mirror.isBlocked(11155111,2,bytes32(uint256(1)))); assertTrue(mirror.isBlocked(11155111,2,bytes32(uint256(1000))));
 }
 function testReverseDedupConflictingGuidAndMalformedProvenance() public {
  finalize(); deliver(snapshot(1,303,4000)); bytes32 x=admit(); bytes32 id=mirror.recordRejectedEvaluation(x,1,bytes32(uint256(7))); mirror.sendEvidence{value:7}(id,"");
  bytes memory msg1=se.lastMessage(); Origin memory o=Origin(40161,bytes32(uint256(uint160(address(mirror)))),1); bytes32 guid=bytes32(uint256(42));
  he.deliver(address(source),o,guid,msg1); he.deliver(address(source),o,guid,msg1);
  he.deliver(address(source),Origin(o.srcEid,o.sender,2),bytes32(uint256(43)),msg1);
  (,T.EvaluationEvidence memory e)=source.getReceivedEvidence(guid); assertEq(e.evidenceId,id);
  vm.expectRevert(); source.getReceivedEvidence(bytes32(uint256(43))); // duplicate retains first canonical delivery only
  e.provenance=1; vm.expectRevert(); he.deliver(address(source),o,guid,abi.encode(uint16(1),uint16(2),abi.encode(e)));
  o.nonce=3; vm.expectRevert(); he.deliver(address(source),o,guid,msg1);
 }
 function testTransportUlnExecutorOptionsDriftAndWrongBindingNegative() public {
  finalize(); deliver(snapshot(1,488,4000));
  se.setExecutor(abi.encode(uint32(511),se.worker())); assertFalse(mirror.setupReady()); (uint64 v,,,,)=mirror.policyState(); assertEq(v,0);
  se.setExecutor(abi.encode(uint32(16384),se.worker())); assertTrue(mirror.setupReady());
  EnforcedOptionParam[] memory o=new EnforcedOptionParam[](1); o[0]=EnforcedOptionParam(40285,2,OptionsBuilder.newOptions().addExecutorLzReceiveOption(1000000,1)); mirror.setEnforcedOptions(o); assertFalse(mirror.setupReady());
  vm.expectRevert(); mirror.recordRejectedEvaluation(bytes32(uint256(1)),1,bytes32(uint256(1)));
  SepoliaPolicyMirrorOApp other=new SepoliaPolicyMirrorOApp(address(se),address(this),bnn,address(this)); vm.expectRevert(); other.bindEvidenceSource(ISentinelEvaluationSource(hook));
 }
 function testExactFlatSetupDigestAndExpiredHigherPacketNoAdvance() public {
  mirror.bindEvidenceSource(ISentinelEvaluationSource(hook));
  bytes memory prefix=abi.encode(uint256(11155111),address(mirror),address(se),uint32(40161),uint32(40285),bytes32(uint256(uint160(address(source)))),se.lib(),se.lib(),keccak256(se.getConfig(address(mirror),se.lib(),40285,2)),keccak256(se.getConfig(address(mirror),se.lib(),40285,2)),keccak256(se.getConfig(address(mirror),se.lib(),40285,1)),keccak256(mirror.enforcedOptions(40285,2)),address(bnn),MODEL,SCHEMA,hook,address(registry),address(router),pool);
  // abi.encode(dynamic string, static fields): 20-word head, string tail.
  bytes memory domain=abi.encode("SENTINEL_LZ_LOCAL_SETUP_V1");
  bytes memory tail=new bytes(domain.length-32); for(uint i;i<tail.length;i++)tail[i]=domain[i+32];
  bytes32 expected=keccak256(bytes.concat(abi.encode(uint256(20*32)),prefix,tail)); assertEq(mirror.localConfigHash(),expected);
  mirror.finalizeSetup(expected); source.finalizeSetup(source.localConfigHash()); deliver(snapshot(1,488,4000));
  deliverExpectRevert(snapshot(2,303,1000)); (uint64 v,,,,)=mirror.policyState(); assertEq(v,1);
 }
 function testApplicationGraceUsesBlockNumberExpiryAndExactRestore() public {
  vm.roll(100); finalize(); deliver(snapshot(1,488,4000)); bytes32 hash=mirror.localConfigHash();
  se.setGrace(false,se.worker(),110); assertEq(mirror.localConfigHash(),hash); assertFalse(mirror.setupReady()); (uint64 v,,,,)=mirror.policyState(); assertEq(v,0);
  se.setGrace(false,address(0),0); assertTrue(mirror.setupReady()); assertEq(mirror.localConfigHash(),hash);
  se.setGrace(false,se.worker(),110); vm.roll(109); assertFalse(mirror.setupReady()); vm.roll(110); assertTrue(mirror.setupReady());
  vm.warp(50); assertTrue(mirror.setupReady()); // expired block grace cannot become active because timestamp is lower
  he.setGrace(false,he.worker(),120); assertFalse(source.setupReady()); vm.roll(120); assertTrue(source.setupReady());
 }
 function testInheritedDefaultGraceUsesEffectiveTimeoutAndRestore() public {
  vm.roll(100); se.setReceiveInherited(true); he.setReceiveInherited(true); finalize(); bytes32 hash=mirror.localConfigHash();
  se.setGrace(true,se.worker(),110); assertFalse(mirror.setupReady()); assertEq(mirror.localConfigHash(),hash);
  se.setGrace(true,address(0),0); assertTrue(mirror.setupReady());
  se.setGrace(false,se.worker(),120); assertTrue(mirror.setupReady()); // app timeout is irrelevant for inherited receive library
  se.setGrace(true,se.worker(),110); vm.roll(110); assertTrue(mirror.setupReady());
  he.setGrace(true,he.worker(),120); assertFalse(source.setupReady()); vm.roll(120); assertTrue(source.setupReady());
 }
 function testAdditionalPeerEidCannotApplyPolicyWhileSetupUnchanged() public {
  finalize(); deliver(snapshot(1,488,4000)); bytes32 hash=mirror.localConfigHash(); uint32 extra=40101;
  bytes32 peer=bytes32(uint256(uint160(address(source)))); mirror.setPeer(extra,peer); assertTrue(mirror.setupReady()); assertEq(mirror.localConfigHash(),hash);
  bytes memory message=packet(snapshot(2,303,4000)); Origin memory origin=Origin(extra,peer,1); bytes32 guid=bytes32(uint256(777));
  vm.expectRevert(); se.deliver(address(mirror),origin,guid,message);
  (uint64 v,,,,)=mirror.policyState(); assertEq(v,1); assertEq(mirror.policySnapshotHashes(guid),0);
  deliver(snapshot(2,303,4000)); (v,,,,)=mirror.policyState(); assertEq(v,2);
 }
 function testAdditionalPeerEidCannotStoreEvidenceWhileSetupUnchanged() public {
  finalize(); deliver(snapshot(1,303,4000)); bytes32 x=admit(); bytes32 id=mirror.recordRejectedEvaluation(x,1,bytes32(uint256(7))); mirror.sendEvidence{value:7}(id,"");
  bytes32 hash=source.localConfigHash(); uint32 extra=40101; bytes32 peer=bytes32(uint256(uint160(address(mirror)))); source.setPeer(extra,peer); assertTrue(source.setupReady()); assertEq(source.localConfigHash(),hash);
  Origin memory origin=Origin(extra,peer,1); bytes32 guid=bytes32(uint256(778)); bytes memory message=se.lastMessage();
  vm.expectRevert(); he.deliver(address(source),origin,guid,message); vm.expectRevert(); source.getReceivedEvidence(guid);
  he.deliver(address(source),Origin(40161,peer,1),guid,message); (,T.EvaluationEvidence memory e)=source.getReceivedEvidence(guid); assertEq(e.evidenceId,id);
 }
 function testInvalid65DuplicateBadIdentityCutoffTtl() public {
  T.PolicySnapshot memory p=snapshot(1,489,4000); vm.expectRevert(); source.commitPolicy(p);
  p=snapshot(1,488,1000); vm.expectRevert(); source.commitPolicy(p);
  p=snapshot(1,488,4000); p.blocked=new T.BlockedSubject[](65); vm.expectRevert(); source.commitPolicy(p);
  p.blocked=new T.BlockedSubject[](2); p.blocked[0]=T.BlockedSubject(296,1,bytes32(uint256(1))); p.blocked[1]=p.blocked[0]; vm.expectRevert(); source.commitPolicy(p);
  p.blocked=new T.BlockedSubject[](1); p.blocked[0]=T.BlockedSubject(296,1,bytes32(type(uint256).max)); vm.expectRevert(); source.commitPolicy(p);
 }
}
