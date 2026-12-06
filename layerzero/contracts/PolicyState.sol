// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
abstract contract PolicyState {
    ISentinelBNN public immutable bnn;
    T.PolicySnapshot internal _policy;
    mapping(bytes32 => bool) private _blocked;
    error InvalidPolicy();
    error InvalidPacket();
    constructor(ISentinelBNN b) { if(address(b).code.length==0) revert InvalidPolicy(); bnn=b; }
    function _key(uint256 chain,uint8 kind,bytes32 id) internal pure returns(bytes32) { return keccak256(abi.encode(chain,kind,id)); }
    function isBlocked(uint256 chain,uint8 kind,bytes32 id) public view virtual returns(bool) { return _blocked[_key(chain,kind,id)]; }
    function _validate(T.PolicySnapshot memory p) internal view {
        if(p.version==0 || p.validUntil<=block.timestamp || p.allowCutoff>488 || p.modelHash!=bnn.modelHash() || p.schemaHash!=bnn.schemaHash() || p.blocked.length>64) revert InvalidPolicy();
        bytes32[] memory keys=new bytes32[](p.blocked.length);
        for(uint i;i<p.blocked.length;i++) {
            T.BlockedSubject memory s=p.blocked[i];
            if((s.targetChainId!=296 && s.targetChainId!=11155111) || s.subjectId==0 || (s.subjectType!=1 && s.subjectType!=2) || (s.subjectType==1 && uint256(s.subjectId)>type(uint160).max)) revert InvalidPolicy();
            keys[i]=_key(s.targetChainId,s.subjectType,s.subjectId);
            for(uint j;j<i;j++) if(keys[i]==keys[j]) revert InvalidPolicy();
        }
    }
    function _replace(T.PolicySnapshot memory p) internal { _validate(p); _replaceValidated(p); }
    function _replaceValidated(T.PolicySnapshot memory p) internal {
        for(uint i;i<_policy.blocked.length;i++) { T.BlockedSubject storage s=_policy.blocked[i]; delete _blocked[_key(s.targetChainId,s.subjectType,s.subjectId)]; }
        delete _policy.blocked;
        _policy.modelHash=p.modelHash; _policy.schemaHash=p.schemaHash; _policy.version=p.version; _policy.validUntil=p.validUntil; _policy.allowCutoff=p.allowCutoff;
        for(uint i;i<p.blocked.length;i++) { _policy.blocked.push(p.blocked[i]); T.BlockedSubject memory s=p.blocked[i]; _blocked[_key(s.targetChainId,s.subjectType,s.subjectId)]=true; }
    }
    function _envelope(uint16 kind,bytes memory body) internal pure returns(bytes memory) { return abi.encode(uint16(1),kind,body); }
    function _body(bytes calldata message,uint16 kind) internal pure returns(bytes memory body) {
        if(message.length>16384) revert InvalidPacket();
        (uint16 v,uint16 k,bytes memory b)=abi.decode(message,(uint16,uint16,bytes));
        if(v!=1 || k!=kind || keccak256(message)!=keccak256(abi.encode(v,k,b))) revert InvalidPacket();
        return b;
    }
    function _id(T.EvaluationEvidence memory e) internal pure returns(bytes32) {
        return keccak256(abi.encode("SENTINEL_EVIDENCE_V1",e.contextId,e.inputHash,e.modelHash,e.schemaHash,e.policyVersion,e.actor,e.margin,e.score,e.status,e.provenance,e.sourceTxHash));
    }
    function _validEvidence(T.EvaluationEvidence memory e) internal view {
        if(e.contextId==0 || e.inputHash==0 || e.actor==address(0) || e.policyVersion==0 || e.score>488 || e.modelHash!=bnn.modelHash() || e.schemaHash!=bnn.schemaHash() || e.evidenceId!=_id(e) || e.evidenceId==0 || !((e.status==1 && e.provenance==1 && e.sourceTxHash==0) || (e.status==2 && e.provenance==2 && e.sourceTxHash!=0))) revert InvalidPacket();
    }
}
