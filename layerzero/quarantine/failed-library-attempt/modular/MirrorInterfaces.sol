// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelTypes as T} from "canonical/SentinelTypes.sol";
struct MirrorView { address app; address endpoint; address bnn; uint32 localEid; uint32 remoteEid; uint16 outboundType; bytes32 peer; bytes options; address source; address registry; address router; bytes32 poolId; }
interface IMirrorTransportView { function validateTransport(MirrorView calldata v) external view returns(bool); function localConfigHash(MirrorView calldata v) external view returns(bytes32); function checkCap(MirrorView calldata v,uint256 length) external view; }
interface IMirrorPolicyCodec { function decodePolicy(bytes calldata packet,address bnn) external view returns(T.PolicySnapshot memory,bytes32); function blockedKeys(T.PolicySnapshot calldata p) external pure returns(bytes32[] memory); function envelope(uint16 kind,bytes calldata body) external pure returns(bytes memory); }
interface IMirrorEvidenceView { function validateBinding(address app,address bnn,address source) external view returns(address,address,bytes32); function rejected(MirrorView calldata v,T.PolicySnapshot calldata policy,bytes32 contextId,uint64 expectedVersion,bytes32 failedTxHash) external view returns(T.EvaluationEvidence memory); function evidence(MirrorView calldata v,bytes32 id,bytes calldata savedRejected) external view returns(T.EvaluationEvidence memory); }
