// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Origin,MessagingParams,MessagingFee,MessagingReceipt} from "@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol";
interface IReceiver { function lzReceive(Origin calldata,bytes32,bytes calldata,address,bytes calldata) external payable; }
// LOCAL TEST TRANSPORT ONLY. Not worker/config/delivery proof.
contract EndpointStub {
 struct Uln { uint64 confirmations; uint8 requiredDVNCount; uint8 optionalDVNCount; uint8 optionalDVNThreshold; address[] requiredDVNs; address[] optionalDVNs; }
 uint32 public eid; address public lib; address public worker; bool public failConfig; bool public receiveMissing; uint64 public nonce;
 bool public receiveInherited; address public appGraceLib; uint256 public appGraceExpiry; address public defaultGraceLib; uint256 public defaultGraceExpiry;
 bytes public lastMessage; bytes public lastOptions; uint256 public lastValue;
 bytes private _uln; bytes private _executor;
 constructor(uint32 id) { eid=id; lib=address(new LibraryStub()); worker=address(new LibraryStub()); address[] memory dvns=new address[](1); dvns[0]=worker; _uln=abi.encode(Uln(1,1,0,0,dvns,new address[](0))); _executor=abi.encode(uint32(16384),worker); }
 function setDelegate(address) external {}
 function setFailure(bool f) external { failConfig=f; }
 function setReceiveMissing(bool f) external { receiveMissing=f; }
 function setReceiveInherited(bool inherited) external { receiveInherited=inherited; }
 function setGrace(bool inherited,address old,uint256 expiry) external { if(inherited) { defaultGraceLib=old; defaultGraceExpiry=expiry; } else { appGraceLib=old; appGraceExpiry=expiry; } }
 function setUln(bytes calldata raw) external { _uln=raw; }
 function setExecutor(bytes calldata raw) external { _executor=raw; }
 function getSendLibrary(address,uint32) external view returns(address) { return lib; }
 function getReceiveLibrary(address,uint32) external view returns(address,bool) { return(receiveMissing?address(0):lib,receiveInherited); }
 function getConfig(address,address,uint32,uint32 kind) external view returns(bytes memory) { require(!failConfig); return kind==2?_uln:_executor; }
 function isRegisteredLibrary(address a) external view returns(bool) { return a==lib; }
 function isValidReceiveLibrary(address,uint32,address a) external view returns(bool) { return a==lib; }
 function receiveLibraryTimeout(address,uint32) external view returns(address,uint256) { return(appGraceLib,appGraceExpiry); }
 function defaultReceiveLibraryTimeout(uint32) external view returns(address,uint256) { return(defaultGraceLib,defaultGraceExpiry); }
 function quote(MessagingParams calldata,address) external pure returns(MessagingFee memory) { return MessagingFee(7,0); }
 function send(MessagingParams calldata p,address) external payable returns(MessagingReceipt memory) { require(msg.value==7 && !p.payInLzToken); lastMessage=p.message; lastOptions=p.options; lastValue=msg.value; return MessagingReceipt(keccak256(abi.encode(msg.sender,++nonce,p.message)),nonce,MessagingFee(7,0)); }
 function deliver(address receiver,Origin calldata origin,bytes32 guid,bytes calldata message) external { IReceiver(receiver).lzReceive(origin,guid,message,address(this),""); }
}
contract LibraryStub { function isSupportedEid(uint32) external pure returns(bool) { return true; } }
