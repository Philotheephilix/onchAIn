import {ethers} from './ethers.mjs';
import {checkedOAppArtifact,prepareTransaction,preparePacket,executeTransaction,assertPacketCurrent} from './live-adapter.mjs';
export function nextStage(s){
 if(!s.baseline&&(s.y||s.reverseY||s.update||s.denied))throw Error('baseline must precede real trade/evidence');
 if(!s.setup?.verified)return 'setup';if(!s.provisionalReverse||s.provisionalReverse.kind!=='representative_endpoint_only_no_evidence_record')return 'provisionalReverse';
 const delivery=p=>p?.status===1&&p.destinationStatus===1&&p.unitsReconciled===true&&ethers.isHexString(p.guid,32);
 if(!delivery(s.baseline))return 'baseline';if(!s.y)return 'realY';
 if(s.y.source!=='successful_hook_storage'||s.y.receiptStatus!==1||s.y.evidenceStatus!==1||s.y.provenance!==1||!s.y.consumed||!ethers.isHexString(s.y.evidenceId,32))throw Error('real Y successful trade and durable hook evidence required');
 if(!delivery(s.reverseY))return 'reverseY';if(!s.xBaseline?.fullRouterCallSuccess||!s.xBaseline.unconsumed||s.xBaseline.score!==304)return 'xBaseline';
 if(!delivery(s.update))return 'update';if(!s.denied)return 'deniedX';
 if(s.denied.receiptStatus!==0||s.denied.logs!==0||s.denied.reason!=='RiskDenied'||s.denied.score!==304||!s.denied.sameRequest||!s.denied.unconsumed||!ethers.isHexString(s.denied.failedTxHash,32))throw Error('real identical X risk-denial receipt/cause/rollback required');
 if(!s.recomputed?.workerAttested||!ethers.isHexString(s.recomputed.evidenceId,32))return 'recordRejected';if(!delivery(s.reverseX))return 'reverseX';return 'hcs_dependency_pending';
}
export async function preparePolicyCommit({provider,address,app,snapshot}){
 const a=checkedOAppArtifact('HederaPolicySourceOApp').artifact,c=new ethers.Contract(app,a.abi,provider);const request={to:app,data:c.interface.encodeFunctionData('commitPolicy',[snapshot])};await provider.call({...request,from:address});return prepareTransaction({provider,address,chainId:296,label:'lz:commit:'+String(snapshot.version),request});
}
export async function executePacket(options){await assertPacketCurrent(options.provider,options.plan);const verify=options.verifyState;return executeTransaction({...options,verifyState:async plan=>{await assertPacketCurrent(options.provider,plan);await verify(plan);}});}
export {preparePacket};
// Caller supplies independently found destination tx hash. No Scan status substituted for receipt.
export async function verifyDelivery({provider,app,kind,proof}){
 if(!proof?.destinationHash||!ethers.isHexString(proof.destinationHash,32)||!proof.guid)throw Error('destination receipt identity required');
 const receipt=await provider.getTransactionReceipt(proof.destinationHash);if(!receipt||Number(receipt.status)!==1)throw Error('destination pending/failed');const block=await provider.getBlock(receipt.blockNumber);if(block?.hash!==receipt.blockHash)throw Error('destination reorg');
 const a=checkedOAppArtifact(kind==='policy'?'SepoliaPolicyMirrorOApp':'HederaPolicySourceOApp').artifact,c=new ethers.Contract(app,a.abi,provider),at={blockTag:receipt.blockNumber};
 const eventName=kind==='policy'?'PolicyApplied':'VerdictReceived';const events=receipt.logs.filter(l=>l.address.toLowerCase()===app.toLowerCase()).map(l=>{try{return c.interface.parseLog(l)}catch{return null}}).filter(l=>l?.name===eventName&&l.args.guid===proof.guid);if(events.length!==1)throw Error('authenticated application destination event missing');
 let origin;
 if(kind==='policy'){origin=await c.policyOrigins(proof.guid,at);if(await c.policySnapshotHashes(proof.guid,at)!==proof.snapshotHash||String(events[0].args.version)!==String(proof.version))throw Error('stored policy body/version mismatch');}
 else{const [o,e]=await c.getReceivedEvidence(proof.guid,at);origin=o;const body=c.interface.getFunction('getReceivedEvidence').outputs[1];if(ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode([body],[e]))!==proof.evidenceHash||e.evidenceId!==proof.evidenceId)throw Error('stored evidence body mismatch');}
 if(Number(origin.srcEid)!==proof.srcEid||origin.sender!==ethers.zeroPadValue(proof.peer,32)||String(origin.nonce)!==String(proof.originNonce))throw Error('destination Origin/peer/nonce mismatch');
 return {destinationStatus:1,destinationHash:receipt.hash,blockNumber:receipt.blockNumber,blockHash:receipt.blockHash,guid:proof.guid,origin:{srcEid:Number(origin.srcEid),sender:origin.sender,nonce:String(origin.nonce)},liveDeliveryVerified:true};
}
export async function prepareRejected({provider,address,app,contextId,version,failedTxHash}){
 if(!ethers.isHexString(failedTxHash,32)||failedTxHash===ethers.ZeroHash)throw Error('actual failed transaction hash required');
 const failed=await provider.getTransactionReceipt(failedTxHash);if(!failed||Number(failed.status)!==0||failed.logs.length!==0)throw Error('real reverted receipt required');
 const c=new ethers.Contract(app,checkedOAppArtifact('SepoliaPolicyMirrorOApp').artifact.abi,provider);const request={to:app,data:c.interface.encodeFunctionData('recordRejectedEvaluation',[contextId,version,failedTxHash])};await provider.call({...request,from:address});
 return {...await prepareTransaction({provider,address,chainId:11155111,label:'lz:record:'+contextId,request}),provenance:'worker_attested_historical_hash_current_onchain_recomputation'};
}
