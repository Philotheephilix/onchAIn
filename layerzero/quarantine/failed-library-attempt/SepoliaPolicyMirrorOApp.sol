// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {OApp,Origin,MessagingFee,MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {OAppOptionsType3} from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OAppOptionsType3.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
import {ISentinelPolicy} from "canonical/interfaces/ISentinelPolicy.sol";
import {ISentinelContextRegistry} from "canonical/interfaces/ISentinelContextRegistry.sol";
import {ISentinelEvaluationSource} from "canonical/interfaces/ISentinelEvaluationSource.sol";
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
import {MirrorStorage as S} from "./libraries/MirrorStorage.sol";
import {MirrorPolicyStateLib as Policy} from "./libraries/MirrorPolicyStateLib.sol";
import {MirrorSetupLib as Setup} from "./libraries/MirrorSetupLib.sol";
import {MirrorEvidenceLib as Evidence} from "./libraries/MirrorEvidenceLib.sol";
import {MirrorModulePins as Pins} from "./modular/MirrorModulePins.sol";
interface IMirrorEid {function eid() external view returns(uint32);}
contract SepoliaPolicyMirrorOApp is OApp,OAppOptionsType3,ISentinelPolicy {
 ISentinelBNN public immutable bnn;
 address public immutable reporter;
 uint32 public immutable localEid;uint32 public immutable remoteEid;uint16 public immutable outboundType;
 address private immutable _transport;address private immutable _codec;address private immutable _evidence;
 bytes32 private immutable _transportHash;bytes32 private immutable _codecHash;bytes32 private immutable _evidenceHash;
 error SetupNotReady();error InvalidSetup();error EmptyOptionsRequired();error InvalidBinding();error UnknownEvidence();error UnauthorizedReporter();error InvalidPolicy();error InvalidPacket();
 event SetupFinalized(bytes32 indexed localConfigHash);event PolicyApplied(bytes32 indexed guid,uint64 version,bytes32 snapshotHash);event StalePolicyIgnored(bytes32 indexed guid,uint64 version);event EvidenceSourceBound(address source,address registry,address router,bytes32 poolId);event RejectedEvaluationRecorded(bytes32 indexed evidenceId,bytes32 indexed contextId,uint64 version);event EvidenceSent(bytes32 indexed guid,bytes32 indexed evidenceId);
 constructor(address ep,address admin,ISentinelBNN b,address reporter_) OApp(ep,admin) Ownable(admin){if(address(b).code.length==0)revert InvalidPolicy();if(ep.code.length==0||IMirrorEid(ep).eid()!=40161)revert InvalidSetup();if(reporter_==address(0))revert InvalidBinding();bnn=b;reporter=reporter_;localEid=40161;remoteEid=40285;outboundType=2;_transport=Pins.TRANSPORT;_codec=Pins.POLICY;_evidence=Pins.EVIDENCE;_transportHash=Pins.TRANSPORT_HASH;_codecHash=Pins.POLICY_HASH;_evidenceHash=Pins.EVIDENCE_HASH;_pins();}
 function _s() private pure returns(S.Store storage s){return S.state();}
 function _pin(address module,bytes32 expected) private view {if(module.code.length==0||module.codehash!=expected)revert InvalidSetup();}
 function _pins() private view {_pin(_transport,_transportHash);_pin(_codec,_codecHash);_pin(_evidence,_evidenceHash);}
 
 function evidenceSource() public view returns(ISentinelEvaluationSource){return ISentinelEvaluationSource(address(uint160(_s().source)));}
 function registry() public view returns(ISentinelContextRegistry){return ISentinelContextRegistry(address(uint160(_s().registry)));}
 function router() public view returns(address){return address(uint160(_s().router));}
 function poolId() public view returns(bytes32){return _s().pool;}
 function finalizedLocalConfigHash() public view returns(bytes32){return _s().finalizedHash;}
 function policySnapshotHashes(bytes32 guid) public view returns(bytes32){return _s().bodyHashes[guid];}
 function policyOrigins(bytes32 guid) public view returns(uint32 srcEid,bytes32 sender,uint64 nonce){_pin(_codec,_codecHash);return Policy.policyOrigin(guid);}
 function policyState() external view returns(uint64,uint64,uint16,bytes32,bytes32){S.Store storage s=_s();return(setupReady()?uint64(s.version):0,uint64(s.validUntil),uint16(s.cutoff),s.modelHash,s.schemaHash);}
 function isBlocked(uint256 chain,uint8 kind,bytes32 id) public view returns(bool){return _s().blocked[keccak256(abi.encode(chain,kind,id))];}
 function localConfigHash() public view returns(bytes32){_pin(_transport,_transportHash);return Setup.localConfigHash();}
 function validateLocalSetup() external view returns(bool){_pins();return Setup.validateLocalSetup();}
 function finalizeSetup(bytes32 approved) external onlyOwner {_pins();Setup.finalizeSetup(approved);}
 function setupReady() public view returns(bool){S.Store storage s=_s();if(s.finalized==0)return false;try this.validateLocalSetup() returns(bool valid){if(!valid)return false;}catch{return false;}try this.localConfigHash() returns(bytes32 current){return current==s.finalizedHash;}catch{return false;}}
 function _ready() private view {if(!setupReady())revert SetupNotReady();}
 function bindEvidenceSource(ISentinelEvaluationSource source) external onlyOwner{_pins();Setup.bindEvidenceSource(address(source));}
 function _lzReceive(Origin calldata origin,bytes32 guid,bytes calldata message,address,bytes calldata) internal override{if(origin.srcEid!=remoteEid)revert InvalidPacket();_ready();_pins();Policy.applyPolicy(origin,guid,message);}
 modifier onlyReporter(){if(msg.sender!=reporter)revert UnauthorizedReporter();_;}
 function recordRejectedEvaluation(bytes32 contextId,uint64 expectedVersion,bytes32 failedTxHash) external onlyReporter returns(bytes32){_ready();_pins();return Evidence.recordRejected(contextId,expectedVersion,failedTxHash);}
 function getRejectedEvidence(bytes32 id) external view returns(T.EvaluationEvidence memory){_pin(_evidence,_evidenceHash);return Evidence.getRejected(id);}
 function _payload(bytes32 id) private view returns(bytes memory){_ready();_pin(_evidence,_evidenceHash);return Evidence.payload(id);}
 function _options(bytes calldata options,uint length) private view returns(bytes memory){_ready();if(options.length!=0)revert EmptyOptionsRequired();_pin(_transport,_transportHash);Setup.checkCap(length);return combineOptions(remoteEid,outboundType,options);}
 function quoteEvidence(bytes32 id,bytes calldata options) external view returns(MessagingFee memory){bytes memory payload=_payload(id);return _quote(remoteEid,payload,_options(options,payload.length),false);}
 function sendEvidence(bytes32 id,bytes calldata options) external payable onlyReporter returns(MessagingReceipt memory receipt){bytes memory payload=_payload(id);bytes memory combined=_options(options,payload.length);MessagingFee memory fee=_quote(remoteEid,payload,combined,false);receipt=_lzSend(remoteEid,payload,combined,MessagingFee(fee.nativeFee,0),payable(owner()));emit EvidenceSent(receipt.guid,id);}
}
