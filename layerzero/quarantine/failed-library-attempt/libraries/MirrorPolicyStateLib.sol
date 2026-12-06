// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {MirrorStorage as S,IMirrorFacadeRead} from "./MirrorStorage.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
import {Origin} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
library MirrorPolicyStateLib {
 address private constant SELF=address(0x1111111111111111111111111111111111111111);
 error InvalidSetup();error InvalidPolicy();error InvalidPacket();
 event PolicyApplied(bytes32 indexed guid,uint64 version,bytes32 snapshotHash);event StalePolicyIgnored(bytes32 indexed guid,uint64 version);
 function _guard() private view {if(address(this)==SELF)revert InvalidSetup();}
 function policyOrigin(bytes32 guid) external view returns(uint32,bytes32,uint64){_guard();bytes memory raw=S.state().origins[guid];if(raw.length==0)return(0,0,0);Origin memory o=abi.decode(raw,(Origin));return(o.srcEid,o.sender,o.nonce);}
 function applyPolicy(Origin calldata origin,bytes32 guid,bytes calldata packet) external {
 _guard();if(origin.srcEid!=40285)revert InvalidPacket();if(packet.length>16384)revert InvalidPacket();(uint16 version,uint16 kind,bytes memory body)=abi.decode(packet,(uint16,uint16,bytes));if(version!=1||kind!=1||keccak256(packet)!=keccak256(abi.encode(version,kind,body)))revert InvalidPacket();T.PolicySnapshot memory p=abi.decode(body,(T.PolicySnapshot));if(keccak256(body)!=keccak256(abi.encode(p)))revert InvalidPacket();
 ISentinelBNN b=ISentinelBNN(IMirrorFacadeRead(address(this)).bnn());if(p.version==0||p.allowCutoff>488||p.modelHash!=b.modelHash()||p.schemaHash!=b.schemaHash()||p.blocked.length>64)revert InvalidPolicy();bytes32[] memory keys=new bytes32[](p.blocked.length);
 for(uint i;i<p.blocked.length;i++){T.BlockedSubject memory s=p.blocked[i];if((s.targetChainId!=296&&s.targetChainId!=11155111)||s.subjectId==0||(s.subjectType!=1&&s.subjectType!=2)||(s.subjectType==1&&uint256(s.subjectId)>type(uint160).max))revert InvalidPolicy();keys[i]=keccak256(abi.encode(s.targetChainId,s.subjectType,s.subjectId));for(uint j;j<i;j++)if(keys[i]==keys[j])revert InvalidPolicy();}
 S.Store storage s=S.state();bytes32 identity=keccak256(abi.encode(origin,keccak256(packet)));if(s.guidIdentity[guid]!=0){if(s.guidIdentity[guid]!=identity)revert InvalidPacket();return;}
 if(p.version>s.version){if(p.validUntil<=block.timestamp)revert InvalidPolicy();bytes memory snapshot=abi.encode(p);for(uint i;i<s.activeKeys.length;i++)delete s.blocked[s.activeKeys[i]];delete s.activeKeys;for(uint i;i<keys.length;i++){s.activeKeys.push(keys[i]);s.blocked[keys[i]]=true;}s.snapshot=snapshot;s.modelHash=p.modelHash;s.schemaHash=p.schemaHash;s.version=p.version;s.validUntil=p.validUntil;s.cutoff=p.allowCutoff;emit PolicyApplied(guid,p.version,keccak256(body));}else emit StalePolicyIgnored(guid,p.version);
 s.guidIdentity[guid]=identity;s.origins[guid]=abi.encode(origin);s.bodyHashes[guid]=keccak256(body);
 }
}
