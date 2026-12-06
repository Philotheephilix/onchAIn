import {ethers} from './ethers.mjs';
const endpointInterface=new ethers.Interface(['function setSendLibrary(address,uint32,address)','function setReceiveLibrary(address,uint32,address,uint256)','function setConfig(address,address,(uint32 eid,uint32 configType,bytes config)[])']);
const oappInterface=new ethers.Interface(['function setPeer(uint32,bytes32)','function setEnforcedOptions((uint32 eid,uint16 msgType,bytes options)[])','function finalizeSetup(bytes32)']);
// Caller supplies independently reviewed raw endpoint configs and official OptionsBuilder bytes.
// This creates unsigned calldata only. It does not claim service readiness or valid funds.
export function prepareWire({app,endpoint,remoteEid,peer,sendLibrary,receiveLibrary,sendUln,receiveUln,executor,enforcedOptions,msgType}){
 for(const a of [app,endpoint,peer,sendLibrary,receiveLibrary])if(!ethers.isAddress(a)||a===ethers.ZeroAddress)throw Error('nonzero public config addresses required');
 if(![40161,40285].includes(remoteEid)||msgType!==(remoteEid===40161?1:2))throw Error('fixed pathway/type required');
 for(const b of [sendUln,receiveUln,executor,enforcedOptions])if(!ethers.isHexString(b)||b==='0x')throw Error('reviewed nonempty effective config required');
 const tx=(to,name,args)=>({to,data:(to===endpoint?endpointInterface:oappInterface).encodeFunctionData(name,args)});
 return {mode:'unsigned_config_dry_run',broadcast:false,signing:false,transactions:[tx(endpoint,'setSendLibrary',[app,remoteEid,sendLibrary]),tx(endpoint,'setReceiveLibrary',[app,remoteEid,receiveLibrary,0]),tx(endpoint,'setConfig',[app,sendLibrary,[{eid:remoteEid,configType:2,config:sendUln},{eid:remoteEid,configType:1,config:executor}]]),tx(endpoint,'setConfig',[app,receiveLibrary,[{eid:remoteEid,configType:2,config:receiveUln}]]),tx(app,'setPeer',[remoteEid,ethers.zeroPadValue(peer,32)]),tx(app,'setEnforcedOptions',[[{eid:remoteEid,msgType,options:enforcedOptions}]])],finalization:'separate reviewed actual localConfigHash after validated binding and complete readback'};
}
export function prepareFinalization(app,approvedActualHash){if(!ethers.isAddress(app)||!ethers.isHexString(approvedActualHash,32)||approvedActualHash===ethers.ZeroHash)throw Error('actual approved config digest required');return {to:app,data:oappInterface.encodeFunctionData('finalizeSetup',[approvedActualHash]),broadcast:false,signing:false};}
