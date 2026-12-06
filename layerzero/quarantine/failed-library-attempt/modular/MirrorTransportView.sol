// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {MirrorView,IMirrorTransportView} from "./MirrorInterfaces.sol";
import {ILayerZeroEndpointV2} from "@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
interface IModuleEid { function eid() external view returns(uint32); }
interface IModuleLib { function isSupportedEid(uint32) external view returns(bool); }
contract MirrorTransportView is IMirrorTransportView {
 struct Uln { uint64 confirmations; uint8 requiredDVNCount; uint8 optionalDVNCount; uint8 optionalDVNThreshold; address[] requiredDVNs; address[] optionalDVNs; }
 struct Executor { uint32 maxMessageSize; address executor; }
 struct DigestFields { uint256 chain; address app; address ep; uint32 local; uint32 remote; bytes32 peer; address sendLib; address receiveLib; bytes32 sendUln; bytes32 receiveUln; bytes32 executor; bytes32 options; address model; bytes32 modelHash; bytes32 schemaHash; address source; address registry; address router; bytes32 pool; }
 error InvalidPacket();
 function _uln(bytes memory raw) private view returns(bool){Uln memory u=abi.decode(raw,(Uln));if(u.confirmations==0||u.requiredDVNCount!=u.requiredDVNs.length||u.optionalDVNCount!=u.optionalDVNs.length||u.requiredDVNCount==255||u.optionalDVNCount==255||u.optionalDVNThreshold>u.optionalDVNCount||(u.requiredDVNCount==0&&u.optionalDVNThreshold==0)||(u.optionalDVNCount!=0&&u.optionalDVNThreshold==0))return false;
 for(uint i;i<u.requiredDVNs.length;i++)if(u.requiredDVNs[i].code.length==0||(i!=0&&u.requiredDVNs[i]<=u.requiredDVNs[i-1]))return false;
 for(uint i;i<u.optionalDVNs.length;i++){if(u.optionalDVNs[i].code.length==0||(i!=0&&u.optionalDVNs[i]<=u.optionalDVNs[i-1]))return false;for(uint j;j<u.requiredDVNs.length;j++)if(u.optionalDVNs[i]==u.requiredDVNs[j])return false;}return true;}
 function _options(bytes calldata o) private pure returns(bool){if(o.length!=22||uint8(o[0])!=0||uint8(o[1])!=3||uint8(o[2])!=1||uint8(o[3])!=0||uint8(o[4])!=17||uint8(o[5])!=1)return false;uint128 receiveGas;assembly("memory-safe"){receiveGas:=shr(128,calldataload(add(o.offset,6)))}return receiveGas!=0;}
 function validateTransport(MirrorView calldata v) external view returns(bool){ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);address sl=ep.getSendLibrary(v.app,v.remoteEid);(address rl,bool defaultLib)=ep.getReceiveLibrary(v.app,v.remoteEid);
 if(v.endpoint.code.length==0||IModuleEid(v.endpoint).eid()!=v.localEid||v.peer==0||uint256(v.peer)>type(uint160).max||sl.code.length==0||rl.code.length==0||!ep.isRegisteredLibrary(sl)||!ep.isRegisteredLibrary(rl)||!IModuleLib(sl).isSupportedEid(v.remoteEid)||!IModuleLib(rl).isSupportedEid(v.remoteEid)||!ep.isValidReceiveLibrary(v.app,v.remoteEid,rl))return false;
 (address old,uint expiry)=defaultLib?ep.defaultReceiveLibraryTimeout(v.remoteEid):ep.receiveLibraryTimeout(v.app,v.remoteEid);if(old!=address(0)&&expiry>block.number)return false;
 if(!_uln(ep.getConfig(v.app,sl,v.remoteEid,2))||!_uln(ep.getConfig(v.app,rl,v.remoteEid,2)))return false;Executor memory ex=abi.decode(ep.getConfig(v.app,sl,v.remoteEid,1),(Executor));return ex.executor.code.length!=0&&ex.maxMessageSize>=6528&&_options(v.options);}
 function localConfigHash(MirrorView calldata v) external view returns(bytes32){ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);address sl=ep.getSendLibrary(v.app,v.remoteEid);(address rl,)=ep.getReceiveLibrary(v.app,v.remoteEid);ISentinelBNN b=ISentinelBNN(v.bnn);DigestFields memory d;
 d.chain=block.chainid;d.app=v.app;d.ep=v.endpoint;d.local=v.localEid;d.remote=v.remoteEid;d.peer=v.peer;d.sendLib=sl;d.receiveLib=rl;d.sendUln=keccak256(ep.getConfig(v.app,sl,v.remoteEid,2));d.receiveUln=keccak256(ep.getConfig(v.app,rl,v.remoteEid,2));d.executor=keccak256(ep.getConfig(v.app,sl,v.remoteEid,1));d.options=keccak256(v.options);d.model=v.bnn;d.modelHash=b.modelHash();d.schemaHash=b.schemaHash();d.source=v.source;d.registry=v.registry;d.router=v.router;d.pool=v.poolId;return keccak256(abi.encode("SENTINEL_LZ_LOCAL_SETUP_V1",d));}
 function checkCap(MirrorView calldata v,uint256 length) external view {ILayerZeroEndpointV2 ep=ILayerZeroEndpointV2(v.endpoint);Executor memory ex=abi.decode(ep.getConfig(v.app,ep.getSendLibrary(v.app,v.remoteEid),v.remoteEid,1),(Executor));if(length>ex.maxMessageSize||length>16384)revert InvalidPacket();}
}
