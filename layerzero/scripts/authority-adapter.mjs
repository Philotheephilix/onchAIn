// Consumes reviewed shared v2 authority only. Never migrates/opens journals during planning.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {ethers} from './ethers.mjs';
import {openTestnetAuthorityJournal,sendBounded,planSolvency,authoritySourceManifest,authorityEvidenceFiles} from '../../scripts/live-demo-coordinator.mjs';
import {ROOT,sourceSnapshot,validateReview,requireSingleWireProvider} from './live-adapter.mjs';
import {authoritativeLedgerSnapshot,assertLedgerBinding,AUTHORITATIVE_STATE_DIR} from './lib/ledger-identity.mjs';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export function validateGasEnvelope(gas,evidence){if(typeof gas!=='bigint'||gas<=0n||![296,11155111].includes(evidence.chainId)||!/^\d+$/.test(evidence.totalGasLimit??'')||! /^[a-f0-9]{64}$/.test(evidence.sha256??''))throw Error('actual network gas evidence required');if(gas>BigInt(evidence.totalGasLimit))throw Error('actual network total gas limit exceeded');return gas;}
export function authorityOperation({label,address,request}){return {chainId:request.chainId,label,address,nonce:request.nonce,gasLimit:String(request.gasLimit),valueWei:String(request.value),feeCeiling:String(request.gasPrice??request.maxFeePerGas),request};}
export function stageSolvency({chainId,...input}){return planSolvency({...input,heldAddresses:chainId===296?[input.address,'0x87f420a508a3A21e1d59726ba048cC46184f95D5']:[input.address]});}
export async function prepareAuthorityTransaction({provider,address,chainId,label,request,protocolEvidence,gasLimit=null,expectedRevert=false}){
 if(!protocolEvidence)throw Error('actual network gas evidence required');requireSingleWireProvider(provider);if(protocolEvidence.chainId!==chainId||BigInt(await provider.send('eth_chainId',[]))!==BigInt(chainId))throw Error('wrong chain');
 address=ethers.getAddress(address);const latest=await provider.getTransactionCount(address,'latest'),pending=await provider.getTransactionCount(address,'pending');if(latest!==pending)throw Error('exclusive latest/pending nonce required');
 const block=await provider.getBlock('latest');if(BigInt(protocolEvidence.totalGasLimit)>block.gasLimit)throw Error('network block gas limit drift');const fee=await provider.getFeeData(),feeCeiling=chainId===296?fee.gasPrice:fee.maxFeePerGas;if(!feeCeiling)throw Error('actual fee unavailable');if(expectedRevert&&!gasLimit)throw Error('measured revert gas required');
 const gas=gasLimit??(await provider.estimateGas({...request,from:address}))*6n/5n+10000n;validateGasEnvelope(gas,protocolEvidence);
 const tx={...request,to:request.to??null,chainId,nonce:latest,type:chainId===296?0:2,gasLimit:String(gas),value:String(request.value??0n),data:request.data??'0x'};delete tx.from;if(chainId===296)tx.gasPrice=String(feeCeiling);else{tx.maxFeePerGas=String(feeCeiling);tx.maxPriorityFeePerGas=String(fee.maxPriorityFeePerGas??0n);tx.accessList=[];}
 const state=JSON.parse(fs.readFileSync(path.join(AUTHORITATIVE_STATE_DIR,'budget.json'))),records=state.chains[chainId].records,operation=authorityOperation({label,address,request:tx});
 const solvency=stageSolvency({chainId,address,balanceWei:await provider.getBalance(address,'pending'),records,remainingOperations:[operation],protocolGasLimit:protocolEvidence.totalGasLimit});
 return {version:1,kind:'layerzero_authority_transaction',authorityMode:'reviewed_plan_balance',chainId,address,label,nonce:latest,request:tx,gasLimit:String(gas),maxFeePerGas:String(feeCeiling),expectedRevert,sourceSnapshot:sourceSnapshot(),ledgerBinding:authoritativeLedgerSnapshot(),protocolEvidence,authorityOperation:operation,solvency,preparedAt:new Date().toISOString()};
}
export function assertCurrentSource(plan){if(JSON.stringify(sourceSnapshot())!==JSON.stringify(plan.sourceSnapshot))throw Error('current source snapshot drift; fresh review required');}
export function bindSourceSafetyHooks(plan,hooks){if(['verifyBeforeSigning','verifyBeforeBroadcast','verifyReceipt'].some(k=>typeof hooks?.[k]!=='function'))throw Error('mandatory hooks required');return {verifyBeforeSigning:async(...args)=>{assertCurrentSource(plan);return hooks.verifyBeforeSigning(...args);},verifyBeforeBroadcast:async(...args)=>{assertCurrentSource(plan);return hooks.verifyBeforeBroadcast(...args);},verifyReceipt:hooks.verifyReceipt};}
export function sharedAuthorityDescriptor(plan,state,{budgetSha256,sourceSha256,protocolRelative}){const c=state.chains[plan.chainId];return {chainId:plan.chainId,authorityMode:'reviewed_plan_balance',authoritySha256:'0x'+sha(JSON.stringify(c.authority)),sourceSha256:{'scripts/live-demo-coordinator.mjs':'0x'+sourceSha256},evidenceSha256:{'budget.json':'0x'+budgetSha256,[protocolRelative]:'0x'+plan.protocolEvidence.sha256},protocolEvidenceSha256:'0x'+plan.protocolEvidence.sha256,protocolGasLimit:plan.protocolEvidence.totalGasLimit,initialRecordCount:c.records.length,initialRecordsSha256:'0x'+sha(JSON.stringify(c.records)),authorityOperations:[plan.authorityOperation]};}
export async function buildSharedAuthorityPlan(plan,{protocolEvidenceRelativePath}){
 const budgetFile=path.join(AUTHORITATIVE_STATE_DIR,'budget.json'),bytes=fs.readFileSync(budgetFile),state=JSON.parse(bytes),authority=state.chains[plan.chainId]?.authority;
 if(state.version!==2||authority?.mode!=='reviewed_plan_balance')throw Error('main must execute reviewed authority migration before capability preparation');
 if(!protocolEvidenceRelativePath||path.basename(protocolEvidenceRelativePath)!==protocolEvidenceRelativePath)throw Error('direct private protocol evidence filename required');
 const evidenceFile=path.resolve(AUTHORITATIVE_STATE_DIR,protocolEvidenceRelativePath);if(sha(fs.readFileSync(evidenceFile))!==plan.protocolEvidence.sha256)throw Error('main must supply matching private protocol evidence file');
 const evidence=JSON.parse(fs.readFileSync(evidenceFile)),age=Date.now()-Date.parse(evidence.observedAt);if(evidence.chainId!==plan.chainId||evidence.network!=='testnet'||String(evidence.gasLimit)!==plan.protocolEvidence.totalGasLimit||!(age>=0&&age<=3600000))throw Error('actual protocol evidence chain/network/limit/freshness required');
 const descriptor=sharedAuthorityDescriptor(plan,state,{budgetSha256:sha(bytes),sourceSha256:sha(fs.readFileSync(path.resolve(ROOT,'../scripts/live-demo-coordinator.mjs'))),protocolRelative:protocolEvidenceRelativePath});descriptor.lane='layerzero-authority';descriptor.protocolEvidenceFile=protocolEvidenceRelativePath;descriptor.sourceSha256=await authoritySourceManifest(descriptor.lane);descriptor.evidenceSha256=Object.fromEntries(authorityEvidenceFiles(descriptor).map(name=>[name,'0x'+sha(fs.readFileSync(path.join(AUTHORITATIVE_STATE_DIR,name)))]));return descriptor;
}
// Caller invokes after migration and exact source/financial plan PASS. Returned handle reused.
export async function openReviewedAuthoritySession({provider,plan,review,capability}){
 validateReview(review,plan);assertCurrentSource(plan);requireSingleWireProvider(provider);assertLedgerBinding(plan.ledgerBinding,AUTHORITATIVE_STATE_DIR);
 if(capability.plan.authorityOperations.length!==1||JSON.stringify(capability.plan.authorityOperations[0])!==JSON.stringify(plan.authorityOperation))throw Error('exact one-stage authority capability required');
 const boundCapability={...capability,provider,hooks:bindSourceSafetyHooks(plan,capability.hooks)};
 const journal=await openTestnetAuthorityJournal({stateDir:AUTHORITATIVE_STATE_DIR,chainId:plan.chainId,address:plan.address,maxFeePerGas:BigInt(plan.maxFeePerGas),maxGasPerTx:BigInt(plan.protocolEvidence.totalGasLimit),allowExpectedReverts:plan.expectedRevert},boundCapability);
 // Shared open atomically rewrites inode. Bind resulting snapshot before final execution review.
 return {provider,journal,capability:boundCapability,openedLedgerBinding:authoritativeLedgerSnapshot(),plan};
}
export function rebindOpenedSession(session){return {...session.plan,ledgerBinding:session.openedLedgerBinding};}
export async function executeAuthorityTransaction({session,signer,plan,review}){
 validateReview(review,plan);assertCurrentSource(plan);assertLedgerBinding(plan.ledgerBinding,session.journal.stateDir);requireSingleWireProvider(session.provider);
 if(JSON.stringify(plan.request)!==JSON.stringify(session.capability.plan.authorityOperations[0].request))throw Error('authority exact intent drift');
 return sendBounded({provider:session.provider,signer,journal:session.journal,label:plan.label,request:plan.request,gasLimit:BigInt(plan.gasLimit),expectedNonce:plan.nonce,expectedRevert:plan.expectedRevert,...session.capability.hooks});
}
