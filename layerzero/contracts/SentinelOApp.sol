// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {OApp,Origin,MessagingFee,MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {OAppOptionsType3} from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OAppOptionsType3.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {PolicyState} from "./PolicyState.sol";
import {ISentinelBNN} from "canonical/interfaces/ISentinelBNN.sol";
interface IEid { function eid() external view returns(uint32); }
interface ILibSupport { function isSupportedEid(uint32) external view returns(bool); }
abstract contract SentinelOApp is OApp,OAppOptionsType3,PolicyState {
    uint32 public immutable localEid;
    uint32 public immutable remoteEid;
    uint16 public immutable outboundType;
    bytes32 public finalizedLocalConfigHash;
    bool private _finalized;
    error SetupNotReady();
    error InvalidSetup();
    error EmptyOptionsRequired();
    event SetupFinalized(bytes32 indexed localConfigHash);
    struct Uln { uint64 confirmations; uint8 requiredDVNCount; uint8 optionalDVNCount; uint8 optionalDVNThreshold; address[] requiredDVNs; address[] optionalDVNs; }
    struct Executor { uint32 maxMessageSize; address executor; }
    constructor(address ep,address admin,ISentinelBNN b,uint32 local,uint32 remote,uint16 kind)
        OApp(ep,admin) Ownable(admin) PolicyState(b) {
        if(ep.code.length==0 || IEid(ep).eid()!=local) revert InvalidSetup();
        localEid=local; remoteEid=remote; outboundType=kind;
    }
    function _binding() internal view virtual returns(address,address,address,bytes32);
    function _bindingValid() internal view virtual returns(bool);
    function _ulnValid(bytes memory raw) private view returns(bool) {
        Uln memory u=abi.decode(raw,(Uln));
        if(u.confirmations==0 || u.requiredDVNCount!=u.requiredDVNs.length || u.optionalDVNCount!=u.optionalDVNs.length || u.requiredDVNCount==255 || u.optionalDVNCount==255 || u.optionalDVNThreshold>u.optionalDVNCount || (u.requiredDVNCount==0 && u.optionalDVNThreshold==0) || (u.optionalDVNCount!=0 && u.optionalDVNThreshold==0)) return false;
        for(uint i;i<u.requiredDVNs.length;i++) if(u.requiredDVNs[i].code.length==0 || (i!=0 && u.requiredDVNs[i]<=u.requiredDVNs[i-1])) return false;
        for(uint i;i<u.optionalDVNs.length;i++) { if(u.optionalDVNs[i].code.length==0 || (i!=0 && u.optionalDVNs[i]<=u.optionalDVNs[i-1])) return false; for(uint j;j<u.requiredDVNs.length;j++) if(u.optionalDVNs[i]==u.requiredDVNs[j]) return false; }
        return true;
    }
    function _optionsValid(bytes memory o) private pure returns(bool) {
        // Only one Executor lzReceive option, positive uint128 gas, no native value.
        if(o.length!=22 || uint8(o[0])!=0 || uint8(o[1])!=3 || uint8(o[2])!=1 || uint8(o[3])!=0 || uint8(o[4])!=17 || uint8(o[5])!=1) return false;
        uint128 receiveGas; assembly ("memory-safe") { receiveGas := shr(128,mload(add(o,38))) } return receiveGas!=0;
    }
    struct DigestFields { uint256 chain; address app; address ep; uint32 local; uint32 remote; bytes32 peer; address sendLib; address receiveLib; bytes32 sendUln; bytes32 receiveUln; bytes32 executor; bytes32 options; address model; bytes32 modelHash; bytes32 schemaHash; address source; address registry; address router; bytes32 pool; }
    function localConfigHash() public view returns(bytes32) {
        address sl=endpoint.getSendLibrary(address(this),remoteEid);
        (address rl,)=endpoint.getReceiveLibrary(address(this),remoteEid);
        bytes memory su=endpoint.getConfig(address(this),sl,remoteEid,2);
        bytes memory ru=endpoint.getConfig(address(this),rl,remoteEid,2);
        bytes memory ex=endpoint.getConfig(address(this),sl,remoteEid,1);
        (address source,address registry,address router,bytes32 pool)=_binding();
        DigestFields memory d;
        d.chain=block.chainid; d.app=address(this); d.ep=address(endpoint); d.local=localEid; d.remote=remoteEid; d.peer=peers[remoteEid]; d.sendLib=sl; d.receiveLib=rl;
        d.sendUln=keccak256(su); d.receiveUln=keccak256(ru); d.executor=keccak256(ex); d.options=keccak256(enforcedOptions[remoteEid][outboundType]);
        d.model=address(bnn); d.modelHash=bnn.modelHash(); d.schemaHash=bnn.schemaHash(); d.source=source; d.registry=registry; d.router=router; d.pool=pool;
        // Static tuple encoding is identical to the specified flat fields.
        return keccak256(abi.encode("SENTINEL_LZ_LOCAL_SETUP_V1",d));
    }
    // External self-call allows setupReady to fail closed on any broken dependency getter.
    function validateLocalSetup() external view returns(bool) {
        address sl=endpoint.getSendLibrary(address(this),remoteEid);
        (address rl,bool isDefault)=endpoint.getReceiveLibrary(address(this),remoteEid);
        bytes32 peer=peers[remoteEid];
        if(address(endpoint).code.length==0 || IEid(address(endpoint)).eid()!=localEid || peer==0 || uint256(peer)>type(uint160).max || sl.code.length==0 || rl.code.length==0 || !endpoint.isRegisteredLibrary(sl) || !endpoint.isRegisteredLibrary(rl) || !ILibSupport(sl).isSupportedEid(remoteEid) || !ILibSupport(rl).isSupportedEid(remoteEid) || !endpoint.isValidReceiveLibrary(address(this),remoteEid,rl)) return false;
        // MessageLibManager resolves inherited receive trust and grace in block numbers.
        (address old,uint expiry)=isDefault
            ? endpoint.defaultReceiveLibraryTimeout(remoteEid)
            : endpoint.receiveLibraryTimeout(address(this),remoteEid);
        if(old!=address(0) && expiry>block.number) return false;
        if(!_ulnValid(endpoint.getConfig(address(this),sl,remoteEid,2)) || !_ulnValid(endpoint.getConfig(address(this),rl,remoteEid,2))) return false;
        Executor memory ex=abi.decode(endpoint.getConfig(address(this),sl,remoteEid,1),(Executor));
        if(ex.executor.code.length==0 || ex.maxMessageSize<6528 || !_optionsValid(enforcedOptions[remoteEid][outboundType]) || !_bindingValid()) return false;
        return true;
    }
    function finalizeSetup(bytes32 approved) external onlyOwner {
        if(_finalized || approved==0 || !this.validateLocalSetup() || approved!=localConfigHash()) revert InvalidSetup();
        _finalized=true; finalizedLocalConfigHash=approved; emit SetupFinalized(approved);
    }
    function setupReady() public view returns(bool) {
        if(!_finalized) return false;
        try this.validateLocalSetup() returns(bool valid) { if(!valid) return false; } catch { return false; }
        try this.localConfigHash() returns(bytes32 current) { return current==finalizedLocalConfigHash; } catch { return false; }
    }
    function _ready() internal view { if(!setupReady()) revert SetupNotReady(); }
    function _outOptions(bytes calldata options) internal view returns(bytes memory) {
        _ready(); if(options.length!=0) revert EmptyOptionsRequired(); return combineOptions(remoteEid,outboundType,options);
    }
    function _checkCap(uint length) internal view {
        Executor memory ex=abi.decode(endpoint.getConfig(address(this),endpoint.getSendLibrary(address(this),remoteEid),remoteEid,1),(Executor));
        if(length>ex.maxMessageSize || length>16384) revert InvalidPacket();
    }
    function _dispatch(bytes memory payload,bytes calldata options) internal returns(MessagingReceipt memory) {
        bytes memory combined=_outOptions(options); _checkCap(payload.length);
        MessagingFee memory fee=_quote(remoteEid,payload,combined,false);
        return _lzSend(remoteEid,payload,combined,MessagingFee(fee.nativeFee,0),payable(owner()));
    }
    function _price(bytes memory payload,bytes calldata options) internal view returns(MessagingFee memory) {
        bytes memory combined=_outOptions(options); _checkCap(payload.length); return _quote(remoteEid,payload,combined,false);
    }
    // Hedera's native unit is whole tinybars (10^10 wei); LZ fees are often sub-tinybar and
    // not expressible exactly. Accept any msg.value >= fee and let the endpoint refund excess
    // to the refund address (owner). Preserves the upstream exact-fee intent as a lower bound.
    function _payNative(uint256 _nativeFee) internal view override returns(uint256) {
        if(msg.value<_nativeFee) revert NotEnoughNative(msg.value); return _nativeFee;
    }
}
