// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ISentinelPolicy} from "sentinel/interfaces/ISentinelPolicy.sol";
contract MockPolicy is ISentinelPolicy {
    address public immutable owner;
    uint64 public version=1;
    uint64 public validUntil;
    uint16 public allowCutoff=488;
    bytes32 public modelHash;
    bytes32 public schemaHash;
    mapping(bytes32=>bool) private _blocked;
    constructor(bytes32 m,bytes32 s) { owner=msg.sender; modelHash=m; schemaHash=s; validUntil=uint64(block.timestamp+7 days); }
    function setState(uint64 v,uint64 until,uint16 cutoff,bytes32 m,bytes32 s) external { require(msg.sender==owner); version=v; validUntil=until; allowCutoff=cutoff; modelHash=m; schemaHash=s; }
    function setBlocked(uint256 chain,uint8 kind,bytes32 id,bool blocked) external { require(msg.sender==owner); _blocked[keccak256(abi.encode(chain,kind,id))]=blocked; }
    function policyState() external view returns(uint64,uint64,uint16,bytes32,bytes32) { return(version,validUntil,allowCutoff,modelHash,schemaHash); }
    function isBlocked(uint256 chain,uint8 kind,bytes32 id) external view returns(bool) { return _blocked[keccak256(abi.encode(chain,kind,id))]; }
}
