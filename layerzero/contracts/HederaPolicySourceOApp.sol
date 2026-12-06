// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelOApp} from "./SentinelOApp.sol";
import {Origin,MessagingFee,MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
contract HederaPolicySourceOApp is SentinelOApp {
    struct Delivery { Origin origin; T.EvaluationEvidence evidence; }
    mapping(bytes32=>Delivery) private _received;
    mapping(bytes32=>bytes32) private _guidHashes;
    mapping(bytes32=>bytes32) private _evidenceHashes;
    mapping(bytes32=>bytes32) public firstEvidenceGuid;
    event PolicySent(bytes32 indexed guid,uint64 version,bytes32 snapshotHash);
    event VerdictReceived(bytes32 indexed guid,bytes32 indexed evidenceId,uint32 srcEid,uint64 nonce);
    constructor(address ep,address admin,ISentinelBNN b) SentinelOApp(ep,admin,b,40285,40161,1) {}
    function _binding() internal pure override returns(address,address,address,bytes32) { return(address(0),address(0),address(0),bytes32(0)); }
    function _bindingValid() internal pure override returns(bool) { return true; }
    function commitPolicy(T.PolicySnapshot calldata snapshot) external onlyOwner {
        if(snapshot.version<=_policy.version) revert InvalidPolicy(); _replace(snapshot);
    }
    function policyState() external view returns(uint64,uint64,uint16,bytes32,bytes32) { return(_policy.version,_policy.validUntil,_policy.allowCutoff,_policy.modelHash,_policy.schemaHash); }
    function _payload(uint64 expectedVersion) private view returns(bytes memory) {
        if(expectedVersion!=_policy.version) revert InvalidPolicy(); _validate(_policy); return _envelope(1,abi.encode(_policy));
    }
    function quotePolicy(uint64 expectedVersion,bytes calldata options) external view returns(MessagingFee memory) { return _price(_payload(expectedVersion),options); }
    function sendPolicy(uint64 expectedVersion,bytes calldata options) external payable onlyOwner returns(MessagingReceipt memory receipt) {
        bytes memory payload=_payload(expectedVersion); receipt=_dispatch(payload,options); emit PolicySent(receipt.guid,expectedVersion,keccak256(abi.encode(_policy)));
    }
    function getReceivedEvidence(bytes32 guid) external view returns(Origin memory,T.EvaluationEvidence memory) {
        if(_guidHashes[guid]==0) revert InvalidPacket(); Delivery storage d=_received[guid]; return(d.origin,d.evidence);
    }
    function _lzReceive(Origin calldata origin,bytes32 guid,bytes calldata message,address,bytes calldata) internal override {
        if(origin.srcEid!=remoteEid) revert InvalidPacket();
        _ready(); bytes memory body=_body(message,2); T.EvaluationEvidence memory e=abi.decode(body,(T.EvaluationEvidence));
        if(keccak256(body)!=keccak256(abi.encode(e))) revert InvalidPacket(); _validEvidence(e);
        bytes32 hash=keccak256(message); bytes32 scope=keccak256(abi.encode(origin.srcEid,origin.sender,e.evidenceId));
        if(_guidHashes[guid]!=0) { if(_guidHashes[guid]!=keccak256(abi.encode(origin,hash))) revert InvalidPacket(); return; }
        if(_evidenceHashes[scope]!=0) { if(_evidenceHashes[scope]!=hash) revert InvalidPacket(); return; }
        _guidHashes[guid]=keccak256(abi.encode(origin,hash)); _evidenceHashes[scope]=hash; firstEvidenceGuid[scope]=guid;
        _received[guid]=Delivery(origin,e); emit VerdictReceived(guid,e.evidenceId,origin.srcEid,origin.nonce);
    }
}
