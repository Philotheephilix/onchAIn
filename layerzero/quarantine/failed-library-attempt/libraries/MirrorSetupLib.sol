// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {MirrorView} from "../modular/MirrorInterfaces.sol";
import {MirrorStorage as S} from "./MirrorStorage.sol";
import {ILayerZeroEndpointV2} from "@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
interface IModuleEid { function eid() external view returns(uint32); }
interface IModuleLib { function isSupportedEid(uint32) external view returns(bool); }
interface IModuleHook {function policy() external view returns(address);function bnn() external view returns(address);function registry() external view returns(address);function authorizedRouter() external view returns(address);function poolId() external view returns(bytes32);function poolManager() external view returns(address);function allowedEvidenceId(bytes32) external view returns(bytes32);}
interface IModuleRouter {function hook() external view returns(address);function manager() external view returns(address);function bnn() external view returns(address);function registry() external view returns(address);function poolKey() external view returns(address,address,uint24,int24,address);}
library MirrorSetupLib {
 address private constant SELF=address(0x2222222222222222222222222222222222222222);
 error InvalidSetup();error InvalidBinding();
 event SetupFinalized(bytes32 indexed localConfigHash);event EvidenceSourceBound(address source,address registry,address router,bytes32 poolId);
 function _guard() private view {if(address(this)==SELF)revert InvalidSetup();}
 struct Uln { uint64 confirmations; uint8 requiredDVNCount; uint8 optionalDVNCount; uint8 optionalDVNThreshold; address[] requiredDVNs; address[] optionalDVNs; }
 struct Executor { uint32 maxMessageSize; address executor; }
 struct DigestFields { uint256 chain; address app; address ep; uint32 local; uint32 remote; bytes32 peer; address sendLib; address receiveLib; bytes32 sendUln; bytes32 receiveUln; bytes32 executor; bytes32 options; address model; bytes32 modelHash; bytes32 schemaHash; address source; address registry; address router; bytes32 pool; }
 error InvalidPacket();
 function _uln(bytes memory raw) private view returns(bool){Uln memory u=abi.decode(raw,(Uln));if(u.confirmations==0||u.requiredDVNCount!=u.requiredDVNs.length||u.optionalDVNCount!=u.optionalDVNs.length||u.requiredDVNCount==255||u.optionalDVNCount==255||u.optionalDVNThreshold>u.optionalDVNCount||(u.requiredDVNCount==0&&u.optionalDVNThreshold==0)||(u.optionalDVNCount!=0&&u.optionalDVNThreshold==0))return false;
 for(uint i;i<u.requiredDVNs.length;i++)if(u.requiredDVNs[i].code.length==0||(i!=0&&u.requiredDVNs[i]<=u.requiredDVNs[i-1]))return false;
 for(uint i;i<u.optionalDVNs.length;i++){if(u.optionalDVNs[i].code.length==0||(i!=0&&u.optionalDVNs[i]<=u.optionalDVNs[i-1]))return false;for(uint j;j<u.requiredDVNs.length;j++)if(u.optionalDVNs[i]==u.requiredDVNs[j])return false;}return true;}
 function _options(bytes memory o) private pure returns(bool){if(o.length!=22||uint8(o[0])!=0||uint8(o[1])!=3||uint8(o[2])!=1||uint8(o[3])!=0||uint8(o[4])!=17||uint8(o[5])!=1)return false;uint128 receiveGas;assembly("memory-safe"){receiveGas:=shr(128,mload(add(o,38)))}return receiveGas!=0;}
 function _transport(MirrorView memory v) private view returns(bool){ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);address sl=ep.getSendLibrary(v.app,v.remoteEid);(address rl,bool defaultLib)=ep.getReceiveLibrary(v.app,v.remoteEid);
 if(v.endpoint.code.length==0||IModuleEid(v.endpoint).eid()!=v.localEid||v.peer==0||uint256(v.peer)>type(uint160).max||sl.code.length==0||rl.code.length==0||!ep.isRegisteredLibrary(sl)||!ep.isRegisteredLibrary(rl)||!IModuleLib(sl).isSupportedEid(v.remoteEid)||!IModuleLib(rl).isSupportedEid(v.remoteEid)||!ep.isValidReceiveLibrary(v.app,v.remoteEid,rl))return false;
 (address old,uint expiry)=defaultLib?ep.defaultReceiveLibraryTimeout(v.remoteEid):ep.receiveLibraryTimeout(v.app,v.remoteEid);if(old!=address(0)&&expiry>block.number)return false;
 if(!_uln(ep.getConfig(v.app,sl,v.remoteEid,2))||!_uln(ep.getConfig(v.app,rl,v.remoteEid,2)))return false;Executor memory ex=abi.decode(ep.getConfig(v.app,sl,v.remoteEid,1),(Executor));return ex.executor.code.length!=0&&ex.maxMessageSize>=6528&&_options(v.options);}
 function _digest(MirrorView memory v) private view returns(bytes32){ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);address sl=ep.getSendLibrary(v.app,v.remoteEid);(address rl,)=ep.getReceiveLibrary(v.app,v.remoteEid);ISentinelBNN b=ISentinelBNN(v.bnn);DigestFields memory d;
 d.chain=block.chainid;d.app=v.app;d.ep=v.endpoint;d.local=v.localEid;d.remote=v.remoteEid;d.peer=v.peer;d.sendLib=sl;d.receiveLib=rl;d.sendUln=keccak256(ep.getConfig(v.app,sl,v.remoteEid,2));d.receiveUln=keccak256(ep.getConfig(v.app,rl,v.remoteEid,2));d.executor=keccak256(ep.getConfig(v.app,sl,v.remoteEid,1));d.options=keccak256(v.options);d.model=v.bnn;d.modelHash=b.modelHash();d.schemaHash=b.schemaHash();d.source=v.source;d.registry=v.registry;d.router=v.router;d.pool=v.poolId;return keccak256(abi.encode("SENTINEL_LZ_LOCAL_SETUP_V1",d));}
 function _cap(MirrorView memory v,uint256 length) private view {ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);Executor memory ex=abi.decode(ep.getConfig(v.app,ep.getSendLibrary(v.app,v.remoteEid),v.remoteEid,1),(Executor));if(length>ex.maxMessageSize||length>16384)revert InvalidPacket();}
 function _binding(address app,address bnn,address source) private view returns(address reg,address r,bytes32 pool){if(source.code.length==0||(uint160(source)&0x3fff)!=0x80)revert InvalidBinding();IModuleHook h=IModuleHook(source);reg=h.registry();r=h.authorizedRouter();pool=h.poolId();if(h.policy()!=app||h.bnn()!=bnn||reg.code.length==0||r.code.length==0||pool==0||h.poolManager().code.length==0)revert InvalidBinding();IModuleRouter route=IModuleRouter(r);(address c0,address c1,uint24 fee,int24 spacing,address hook)=route.poolKey();if(route.hook()!=source||hook!=source||route.manager()!=h.poolManager()||route.bnn()!=bnn||route.registry()!=reg||c0!=0xC04f6190345e1Bf74f357cb5623D1D7A4E378861||c1!=0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b||c0.code.length==0||c1.code.length==0||fee!=3000||spacing!=60||pool!=keccak256(abi.encode(c0,c1,fee,spacing,hook)))revert InvalidBinding();}
 function _valid(MirrorView memory v) private view returns(bool){if(!_transport(v)||v.source==address(0))return false;(address reg,address r,bytes32 pool)=_binding(v.app,v.bnn,v.source);return reg==v.registry&&r==v.router&&pool==v.poolId;}
 function localConfigHash() external view returns(bytes32){_guard();return _digest(S.context());}
 function validateLocalSetup() external view returns(bool){_guard();return _valid(S.context());}
 function checkCap(uint256 length) external view {_guard();_cap(S.context(),length);}
 function bindEvidenceSource(address source) external {_guard();S.Store storage s=S.state();if(s.source!=0)revert InvalidBinding();MirrorView memory v=S.context();(address reg,address r,bytes32 pool)=_binding(v.app,v.bnn,source);s.source=uint160(source);s.registry=uint160(reg);s.router=uint160(r);s.pool=pool;emit EvidenceSourceBound(source,reg,r,pool);}
 function finalizeSetup(bytes32 approved) external {_guard();S.Store storage s=S.state();MirrorView memory v=S.context();if(s.finalized!=0||approved==0||!_valid(v)||approved!=_digest(v))revert InvalidSetup();s.finalized=1;s.finalizedHash=approved;emit SetupFinalized(approved);}
}
