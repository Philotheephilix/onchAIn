// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {MirrorView} from "../modular/MirrorInterfaces.sol";
interface IMirrorFacadeRead {function endpoint() external view returns(address);function bnn() external view returns(address);function localEid() external view returns(uint32);function remoteEid() external view returns(uint32);function outboundType() external view returns(uint16);function peers(uint32) external view returns(bytes32);function enforcedOptions(uint32,uint16) external view returns(bytes memory);}
library MirrorStorage {
 bytes32 internal constant SLOT=bytes32(uint256(keccak256("onchain.sentinel.sepolia.modular-mirror.storage.v1"))-1);
 struct Store {bytes32 finalizedHash;uint256 finalized;uint256 source;uint256 registry;uint256 router;bytes32 pool;bytes32 modelHash;bytes32 schemaHash;uint256 version;uint256 validUntil;uint256 cutoff;bytes snapshot;bytes32[] activeKeys;mapping(bytes32=>bool) blocked;mapping(bytes32=>bytes) rejected;mapping(bytes32=>bytes32) guidIdentity;mapping(bytes32=>bytes) origins;mapping(bytes32=>bytes32) bodyHashes;}
 function state() internal pure returns(Store storage s){bytes32 slot=SLOT;assembly("memory-safe"){s.slot:=slot}}
 function context() internal view returns(MirrorView memory v){IMirrorFacadeRead app=IMirrorFacadeRead(address(this));Store storage s=state();uint32 local=app.localEid();uint32 remote=app.remoteEid();uint16 kind=app.outboundType();require(local==40161&&remote==40285&&kind==2);v=MirrorView(address(this),app.endpoint(),app.bnn(),local,remote,kind,app.peers(remote),app.enforcedOptions(remote,kind),address(uint160(s.source)),address(uint160(s.registry)),address(uint160(s.router)),s.pool);}
}
