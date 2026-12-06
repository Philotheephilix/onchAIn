// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {IMirrorPolicyCodec} from "./MirrorInterfaces.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
contract MirrorPolicyCodec is IMirrorPolicyCodec {
 error InvalidPolicy();error InvalidPacket();
 function blockedKeys(T.PolicySnapshot calldata p) external pure returns(bytes32[] memory keys){keys=new bytes32[](p.blocked.length);for(uint i;i<keys.length;i++){T.BlockedSubject calldata s=p.blocked[i];keys[i]=keccak256(abi.encode(s.targetChainId,s.subjectType,s.subjectId));}}
 function envelope(uint16 kind,bytes calldata body) external pure returns(bytes memory){return abi.encode(uint16(1),kind,body);}
 function decodePolicy(bytes calldata packet,address bnn) external view returns(T.PolicySnapshot memory p,bytes32 bodyHash){
 if(packet.length>16384)revert InvalidPacket();(uint16 version,uint16 kind,bytes memory body)=abi.decode(packet,(uint16,uint16,bytes));if(version!=1||kind!=1||keccak256(packet)!=keccak256(abi.encode(version,kind,body)))revert InvalidPacket();p=abi.decode(body,(T.PolicySnapshot));if(keccak256(body)!=keccak256(abi.encode(p)))revert InvalidPacket();
 ISentinelBNN b=ISentinelBNN(bnn);if(p.version==0||p.allowCutoff>488||p.modelHash!=b.modelHash()||p.schemaHash!=b.schemaHash()||p.blocked.length>64)revert InvalidPolicy();
 bytes32[] memory keys=new bytes32[](p.blocked.length);for(uint i;i<p.blocked.length;i++){T.BlockedSubject memory s=p.blocked[i];if((s.targetChainId!=296&&s.targetChainId!=11155111)||s.subjectId==0||(s.subjectType!=1&&s.subjectType!=2)||(s.subjectType==1&&uint256(s.subjectId)>type(uint160).max))revert InvalidPolicy();keys[i]=keccak256(abi.encode(s.targetChainId,s.subjectType,s.subjectId));for(uint j;j<i;j++)if(keys[i]==keys[j])revert InvalidPolicy();}bodyHash=keccak256(body);
 }
}
