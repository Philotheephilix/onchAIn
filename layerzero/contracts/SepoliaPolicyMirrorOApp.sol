// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelOApp} from "./SentinelOApp.sol";
import {Origin,MessagingFee,MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
import {ISentinelPolicy} from "canonical/interfaces/ISentinelPolicy.sol";
import {ISentinelContextRegistry} from "canonical/interfaces/ISentinelContextRegistry.sol";
import {ISentinelEvaluationSource} from "canonical/interfaces/ISentinelEvaluationSource.sol";
interface IHookBinding {
 function policy() external view returns(address); function bnn() external view returns(address); function registry() external view returns(address);
 function authorizedRouter() external view returns(address); function poolId() external view returns(bytes32); function poolManager() external view returns(address);
 function allowedEvidenceId(bytes32) external view returns(bytes32);
}
interface IRouterBinding {
 function hook() external view returns(address); function manager() external view returns(address); function bnn() external view returns(address); function registry() external view returns(address);
 function poolKey() external view returns(address,address,uint24,int24,address);
}
contract SepoliaPolicyMirrorOApp is SentinelOApp,ISentinelPolicy {
    address public immutable reporter;
    ISentinelEvaluationSource public evidenceSource;
    ISentinelContextRegistry public registry;
    address public router;
    bytes32 public poolId;
    mapping(bytes32=>T.EvaluationEvidence) private _rejected;
    mapping(bytes32=>bytes32) private _policyGuidHash;
    mapping(bytes32=>Origin) public policyOrigins;
    mapping(bytes32=>bytes32) public policySnapshotHashes;
    event PolicyApplied(bytes32 indexed guid,uint64 version,bytes32 snapshotHash);
    event StalePolicyIgnored(bytes32 indexed guid,uint64 version);
    event EvidenceSourceBound(address source,address registry,address router,bytes32 poolId);
    event RejectedEvaluationRecorded(bytes32 indexed evidenceId,bytes32 indexed contextId,uint64 version);
    event EvidenceSent(bytes32 indexed guid,bytes32 indexed evidenceId);
    error InvalidBinding(); error UnknownEvidence(); error UnauthorizedReporter();
    modifier onlyReporter() { if(msg.sender!=reporter) revert UnauthorizedReporter(); _; }
    constructor(address ep,address admin,ISentinelBNN b,address reporter_) SentinelOApp(ep,admin,b,40161,40285,2) { if(reporter_==address(0)) revert InvalidBinding(); reporter=reporter_; }
    function isBlocked(uint256 chain,uint8 kind,bytes32 id) public view override(PolicyState,ISentinelPolicy) returns(bool) { return super.isBlocked(chain,kind,id); }
    function policyState() external view returns(uint64,uint64,uint16,bytes32,bytes32) { return(setupReady()?_policy.version:0,_policy.validUntil,_policy.allowCutoff,_policy.modelHash,_policy.schemaHash); }
    function _binding() internal view override returns(address,address,address,bytes32) { return(address(evidenceSource),address(registry),router,poolId); }
    function _validateBinding(address source) private view returns(address reg,address r,bytes32 pool) {
        if(source.code.length==0 || (uint160(source)&0x3fff)!=0x80) revert InvalidBinding();
        IHookBinding h=IHookBinding(source); reg=h.registry(); r=h.authorizedRouter(); pool=h.poolId();
        if(h.policy()!=address(this) || h.bnn()!=address(bnn) || reg.code.length==0 || r.code.length==0 || pool==0 || h.poolManager().code.length==0) revert InvalidBinding();
        IRouterBinding route=IRouterBinding(r);
        (address c0,address c1,uint24 fee,int24 spacing,address hook)=route.poolKey();
        if(route.hook()!=source || hook!=source || route.manager()!=h.poolManager() || route.bnn()!=address(bnn) || route.registry()!=reg || c0!=0xC04f6190345e1Bf74f357cb5623D1D7A4E378861 || c1!=0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b || c0.code.length==0 || c1.code.length==0 || fee!=3000 || spacing!=60 || pool!=keccak256(abi.encode(c0,c1,fee,spacing,hook))) revert InvalidBinding();
    }
    function _bindingValid() internal view override returns(bool) {
        if(address(evidenceSource)==address(0)) return false;
        (address reg,address r,bytes32 pool)=_validateBinding(address(evidenceSource)); return reg==address(registry) && r==router && pool==poolId;
    }
    function bindEvidenceSource(ISentinelEvaluationSource source) external onlyOwner {
        if(address(evidenceSource)!=address(0)) revert InvalidBinding();
        (address reg,address r,bytes32 pool)=_validateBinding(address(source)); evidenceSource=source; registry=ISentinelContextRegistry(reg); router=r; poolId=pool;
        emit EvidenceSourceBound(address(source),reg,r,pool);
    }
    function _lzReceive(Origin calldata origin,bytes32 guid,bytes calldata message,address,bytes calldata) internal override {
        if(origin.srcEid!=remoteEid) revert InvalidPacket();
        _ready(); bytes memory body=_body(message,1); T.PolicySnapshot memory p=abi.decode(body,(T.PolicySnapshot));
        if(keccak256(body)!=keccak256(abi.encode(p))) revert InvalidPacket();
        // Validate identities, bounds and subject shape even for stale delivery, but stale TTL may expire.
        T.PolicySnapshot memory structural=p; uint64 ttl=p.validUntil; structural.validUntil=uint64(block.timestamp+1); _validate(structural); p.validUntil=ttl;
        bytes32 hash=keccak256(message); bytes32 identity=keccak256(abi.encode(origin,hash));
        if(_policyGuidHash[guid]!=0) { if(_policyGuidHash[guid]!=identity) revert InvalidPacket(); return; }
        if(p.version>_policy.version) { if(p.validUntil<=block.timestamp) revert InvalidPolicy(); _replaceValidated(p); emit PolicyApplied(guid,p.version,keccak256(body)); } else emit StalePolicyIgnored(guid,p.version);
        _policyGuidHash[guid]=identity; policyOrigins[guid]=origin; policySnapshotHashes[guid]=keccak256(body);
    }
    function _context(bytes32 id) private view returns(T.Context memory c) {
        c=registry.getContext(id);
        if(c.chainId!=block.chainid || c.actor==address(0) || c.adapter!=router || c.venueId!=poolId || c.modelHash!=bnn.modelHash() || c.schemaHash!=bnn.schemaHash() || c.amountIn==0 || c.amountIn>uint256(uint128(type(int128).max)) || c.minAmountOut==0) revert InvalidBinding();
    }
    function recordRejectedEvaluation(bytes32 contextId,uint64 expectedVersion,bytes32 failedTxHash) external onlyReporter returns(bytes32) {
        _ready(); T.Context memory c=_context(contextId);
        if(failedTxHash==0 || c.expiresAt<=block.timestamp || registry.consumed(contextId) || registry.revoked(contextId)) revert InvalidBinding();
        if(_policy.version==0 || _policy.version!=expectedVersion || _policy.validUntil<=block.timestamp || _policy.allowCutoff>488 || _policy.modelHash!=c.modelHash || _policy.schemaHash!=c.schemaHash || isBlocked(block.chainid,1,bytes32(uint256(uint160(c.actor)))) || isBlocked(block.chainid,2,poolId)) revert InvalidPolicy();
        (int32 margin,uint16 score)=bnn.evaluate(c.words); if(score<=_policy.allowCutoff) revert InvalidPolicy();
        T.EvaluationEvidence memory e=T.EvaluationEvidence(0,contextId,keccak256(abi.encode(c.words)),c.modelHash,c.schemaHash,expectedVersion,c.actor,margin,score,2,2,failedTxHash);
        e.evidenceId=_id(e); _validEvidence(e); _rejected[e.evidenceId]=e;
        emit RejectedEvaluationRecorded(e.evidenceId,contextId,expectedVersion); return e.evidenceId;
    }
    function _evidence(bytes32 id) private view returns(T.EvaluationEvidence memory e) {
        _ready(); e=_rejected[id];
        if(e.evidenceId==0) { try evidenceSource.getEvidence(id) returns(T.EvaluationEvidence memory saved) { e=saved; } catch { revert UnknownEvidence(); }
            if(e.status!=1 || e.provenance!=1 || IHookBinding(address(evidenceSource)).allowedEvidenceId(e.contextId)!=id || !registry.consumed(e.contextId)) revert InvalidPacket();
        }
        if(e.evidenceId!=id) revert InvalidPacket(); _validEvidence(e);
        T.Context memory c=_context(e.contextId); (int32 margin,uint16 score)=bnn.evaluate(c.words);
        if(e.inputHash!=keccak256(abi.encode(c.words)) || e.actor!=c.actor || e.modelHash!=c.modelHash || e.schemaHash!=c.schemaHash || e.margin!=margin || e.score!=score) revert InvalidPacket();
    }
    function getRejectedEvidence(bytes32 id) external view returns(T.EvaluationEvidence memory) { if(_rejected[id].evidenceId==0) revert UnknownEvidence(); return _rejected[id]; }
    function quoteEvidence(bytes32 id,bytes calldata options) external view returns(MessagingFee memory) { return _price(_envelope(2,abi.encode(_evidence(id))),options); }
    function sendEvidence(bytes32 id,bytes calldata options) external payable onlyReporter returns(MessagingReceipt memory receipt) { receipt=_dispatch(_envelope(2,abi.encode(_evidence(id))),options); emit EvidenceSent(receipt.guid,id); }
}
import {PolicyState} from "./PolicyState.sol";
