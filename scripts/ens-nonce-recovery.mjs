#!/usr/bin/env node
// Inert import. Exact ENS nonce-51 fence and operations15..27; no deployments, EAC or Hedera sends.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {ethers} from '../uniswap/deploy/live-demo.mjs';
import {ROOT,atomicPrivate,claimPrivate,openEnsRecoveryJournal,withNonceLane,exactTransaction,assertRawChain,GAS_CAPS,loadRootEnv} from './live-demo-coordinator.mjs';
const OWNER='0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305',STATE=path.join(ROOT,'.state/live-demo');
const PIN='f7cc08781601c2ebc698db0f63977a3acb441134e9359726685580a2e1fbae30';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const need=(v,m)=>{if(!v)throw Error(m);};const eq=(a,b,m)=>need(String(a).toLowerCase()===String(b).toLowerCase(),m);
export function remainingOperations(operations,checkpoint){
 need(operations.length===28&&checkpoint.receipts.length===15&&checkpoint.nextOperation===15&&!checkpoint.complete,'Completed operation prefix required');
 checkpoint.receipts.forEach((r,i)=>need(r.index===i&&r.nonce===36+i&&Number(r.status)===1,'Completed operation prefix mismatch'));
 need(operations.every((o,i)=>o.index===i&&o.valueWei==='0'&&ethers.isAddress(o.to)&&ethers.isHexString(o.data)),'Operation identity required');
 return operations.slice(15).map(operation=>({operation,nonce:operation.index+37}));
}
export async function verifyActualRecords({directory,candidate,checkpoint,readRecord}){
 need(JSON.stringify(directory.context)===JSON.stringify(candidate.directory),'Actual root context mismatch');
 const checks=[];
 for(const before of checkpoint.rootBefore){const actual=await readRecord(before.name,'text',before.key,directory.blockNumber);eq(actual.value,before.value,'Unrelated root record changed');checks.push({name:before.name,key:before.key,preserved:true});}
 for(const p of candidate.recordPlans){for(const [key,value]of Object.entries(p.records)){const actual=await readRecord(p.name,'text',key,directory.blockNumber);eq(actual.value,value,'Actual child text mismatch');eq(actual.resolver,p.resolver,'Actual child resolver mismatch');checks.push({name:p.name,key,verified:true});}for(const [chain,address]of Object.entries(p.addresses)){const actual=await readRecord(p.name,'addr',chain,directory.blockNumber);eq(actual.value,address,'Actual child address mismatch');eq(actual.resolver,p.resolver,'Actual address resolver mismatch');checks.push({name:p.name,chainId:chain,address:actual.value,verified:true});}}
 return checks;
}
export function verifyFence({raw,expected,sender,rpcTx,receipt,block,postNonces}){
 need(expected.chainId===11155111&&expected.nonce===51&&expected.type===2&&BigInt(expected.value)===0n&&expected.data==='0x'&&ethers.getAddress(expected.to)===sender,'Fence intent required');
 const signed=ethers.Transaction.from(raw);exactTransaction(signed,expected,sender,true);const hash=ethers.keccak256(raw);
 exactTransaction(ethers.Transaction.from(rpcTx),expected,sender,true);eq(rpcTx.hash,hash,'Canonical winner mismatch');eq(receipt.hash,hash,'Fence receipt hash');
 eq(receipt.from,sender,'Fence receipt sender');eq(receipt.to,sender,'Fence receipt recipient');need(Number(receipt.status)===1,'Failed fence');
 need(BigInt(receipt.gasUsed)>0n&&BigInt(receipt.gasUsed)<=BigInt(expected.gasLimit)&&BigInt(receipt.gasPrice)>0n&&BigInt(receipt.gasPrice)<=BigInt(expected.maxFeePerGas),'Fence fee bounds');
 eq(block.number,receipt.blockNumber,'Fence block number');eq(block.hash,receipt.blockHash,'Fence canonical block');need(block.transactions.includes(hash),'Fence absent from canonical block');
 need(postNonces.chainId===11155111&&postNonces.latest===52&&postNonces.pending===52,'Fence post nonce mismatch');
 return {hash,nextNonce:52,blockHash:block.hash,blockNumber:receipt.blockNumber,actualWei:String(BigInt(receipt.gasUsed)*BigInt(receipt.gasPrice)),historicalSubmission:'unknown'};
}
export function recoveryJournal({stateDir,address,maxFeePerGas,mode,fenceHash,operations}){return openEnsRecoveryJournal({stateDir,chainId:11155111,address,maxFeePerGas,maxGasPerTx:GAS_CAPS[11155111]},{mode,fenceHash,operations});}
export function validateRecoveryApproval(review,mode){
 need(review.verdict==='PASS'&&review.role==='independent-spec-review'&&/^Fable\b/i.test(review.reviewer??'')&&review.lane==='ens-nonce-recovery','Fresh independent recovery review required');
 const age=Date.now()-Date.parse(review.reviewedAt);need(age>=0&&age<86400000,'Fresh independent recovery review required');
 const allowed=mode==='remaining'?Array.from({length:13},(_,i)=>`ens:recovery:${15+i}`):mode==='reconcile'?['ens:nonce-fence:51:reconcile']:['ens:nonce-fence:51'];
 need(review.mode===mode&&JSON.stringify(review.allowedOperations)===JSON.stringify(allowed),'Explicit recovery mode/operation approval required');
}
export function finalRecoveryReview({reviewPath,review,mode}){const current=read(reviewPath);validateRecoveryApproval(current,mode);need(JSON.stringify(current)===JSON.stringify(review),'Review context changed after signing');frozenReconcileSources(current);}
export function checkRecoveryBinding({reviewPath,stateDir=STATE,mode}){
 const review=read(reviewPath);validateRecoveryApproval(review,mode??review.mode);need(['fence','remaining','reconcile'].includes(mode??review.mode),'Explicit reviewed recovery mode required');
 need(Object.keys(review.sourceSha256??{}).length>=5,'Recovery source bindings required');
 for(const name of ['scripts/live-demo-coordinator.mjs','scripts/durable-sender.test.mjs','scripts/durable-transport.test.mjs','scripts/ens-nonce-recovery.mjs','scripts/ens-nonce-recovery.test.mjs'])eq(sha(fs.readFileSync(path.join(ROOT,name))),review.sourceSha256[name],'Recovery source changed');
 const candidate=read(path.join(stateDir,'ens-publication-candidate-url-rebind.json'));need(Object.keys(candidate.sourceHashes).length===14&&Object.keys(review.publicationSourceSha256??{}).length===14,'Fresh fourteen-source publication gate required');
 for(const name of Object.keys(candidate.sourceHashes))eq(sha(fs.readFileSync(path.join(ROOT,name))),review.publicationSourceSha256[name],'Publication source changed');
 const operations=read(path.join(stateDir,'ens-url-rebind-operations.json'));eq(sha(JSON.stringify(operations)),PIN,'Exact reviewed operations changed');eq(review.operationsSha256,PIN,'Recovery operation pin');
 const checkpoint=read(path.join(stateDir,'ens-execution-checkpoint.json'));const remaining=remainingOperations(operations,checkpoint);
 for(const name of ['ens-execution-checkpoint.json','ens-url-rebind-operations.json','ens-publication-candidate-url-rebind.json','budget.json'])eq(sha(fs.readFileSync(path.join(stateDir,name))),review.evidenceSha256?.[name],'Recovery evidence changed');
 need(BigInt(review.maxFeePerGas)>0n&&BigInt(review.maxFeePerGas)<=1000000000n,'Reviewed fee bound required');
 need(BigInt(review.maxFenceGas)>=21000n&&BigInt(review.maxFenceGas)<=50000n,'Reviewed fence gas bound');
 return {review,operations,checkpoint,remaining};
}
async function fenceEvidence(provider,cp,stateDir){
 await assertRawChain(provider,11155111);const intent=read(path.join(stateDir,'signed-intents',cp.hash+'.json'));eq(intent.hash,cp.hash,'Persisted signed identity');
 const rpcTx=await provider.getTransaction(cp.hash),receipt=await provider.getTransactionReceipt(cp.hash);need(rpcTx&&receipt,'Fence receipt unavailable; no retry');
 const block=await provider.getBlock(receipt.blockNumber);const postNonces={chainId:11155111,latest:await provider.getTransactionCount(OWNER,'latest'),pending:await provider.getTransactionCount(OWNER,'pending')};
 return verifyFence({raw:intent.raw,expected:cp.expected,sender:OWNER,rpcTx,receipt,block,postNonces});
}
function validateFenceCheckpoint(cp,review){const expected={to:OWNER,chainId:11155111,nonce:51,type:2,value:0n,data:'0x',gasLimit:BigInt(review.maxFenceGas),maxFeePerGas:BigInt(review.maxFeePerGas),maxPriorityFeePerGas:BigInt(review.maxFeePerGas)/10n,accessList:[]};exactTransaction(cp.expected,expected,OWNER);}
function frozenReconcileSources(review){for(const [name,h]of Object.entries({...review.publicationSourceSha256,...review.sourceSha256}))eq(sha(fs.readFileSync(path.join(ROOT,name))),h,'Recovery source changed');}
export async function executeRecovery({provider,signer,reviewPath,stateDir=STATE,mode}){
 need(['fence','reconcile','remaining'].includes(mode),'Explicit fence, reconcile or remaining mode required');
 const bound=checkRecoveryBinding({reviewPath,stateDir,mode}),cpPath=path.join(stateDir,'ens-nonce-recovery-checkpoint.json');
 if(mode==='reconcile'){
  const cp=read(cpPath);validateFenceCheckpoint(cp,bound.review);need(['reserved','mined_unverified','canonical_fence'].includes(cp.stage),'Recovery reconcile stage');
  const state=read(path.join(stateDir,'budget.json'));const entry=state.chains[11155111].records.find(r=>r.label==='ens:nonce-fence:51');need(entry?.transactionHash&&entry.signedIntentHash===entry.transactionHash&&['submitted','mined'].includes(entry.state),'Durable original signed fence proof required');
  cp.hash=entry.transactionHash;const proof=await fenceEvidence(provider,cp,stateDir);
  const journal=recoveryJournal({stateDir,address:OWNER,maxFeePerGas:BigInt(bound.review.maxFeePerGas),mode:'fence'});
  return withNonceLane(journal,async()=>{finalRecoveryReview({reviewPath,review:bound.review,mode});if(entry.state==='submitted'){const receipt=await provider.getTransactionReceipt(cp.hash);journal.receipt(state.chains[11155111].records.indexOf(entry),receipt);}cp.proof=proof;cp.stage='canonical_fence';atomicPrivate(cpPath,cp);return {broadcast:false,fenced:true,hash:cp.hash};});
 }
 await assertRawChain(provider,11155111);eq(await signer.getAddress(),OWNER,'Recovery owner');need(signer.provider===provider,'Recovery signer provider');
 const before=read(path.join(stateDir,'budget.json'));const otherChain=JSON.stringify(before.chains[296]);
 const totals=before.chains[11155111].records.reduce((a,r)=>{a[r.state==='mined'?'spent':'pending']+=BigInt(r.state==='mined'?r.actualWei:r.state==='reconciled_not_submitted'?'0':r.worstCaseWei);return a;},{spent:0n,pending:0n});
 if(mode==='fence'){eq(totals.spent,81608596711049n,'Reviewed spent');eq(totals.pending,23902420868n,'Reviewed old liability');need(!fs.existsSync(cpPath),'Existing recovery checkpoint; reconcile, no retry');}
 else need(fs.existsSync(cpPath),'Canonical fence checkpoint required');
 const journal=recoveryJournal({stateDir,address:OWNER,maxFeePerGas:BigInt(bound.review.maxFeePerGas),mode,operations:bound.operations,fenceHash:mode==='remaining'?read(cpPath).hash:undefined});
 const frozenSources=()=>{finalRecoveryReview({reviewPath,review:bound.review,mode});eq(JSON.stringify(read(path.join(stateDir,'budget.json')).chains[296]),otherChain,'Hedera history changed before broadcast');finalRecoveryReview({reviewPath,review:bound.review,mode});};
 return withNonceLane(journal,async send=>{
  // Revalidate bindings after acquiring the shared owner lane.
  checkRecoveryBinding({reviewPath,stateDir,mode});
  if(mode==='fence'){
   for(const tag of ['latest','pending'])eq(await provider.getTransactionCount(OWNER,tag),51,'Nonce51 fence precondition');
   const expected={to:OWNER,chainId:11155111,nonce:51,type:2,value:0n,data:'0x',gasLimit:BigInt(bound.review.maxFenceGas),maxFeePerGas:journal.maxFeePerGas,maxPriorityFeePerGas:journal.maxFeePerGas/10n,accessList:[]};
   eq(await provider.call({from:OWNER,...expected}),'0x','Fence simulation');need(await provider.estimateGas({from:OWNER,...expected})<=expected.gasLimit,'Fence gas cap');
   const cp={version:1,stage:'reserved',expected,receipts:[],complete:false};claimPrivate(cpPath,cp);
   const receipt=await send({provider,signer,journal,label:'ens:nonce-fence:51',request:{to:OWNER,data:'0x',value:0n},gasLimit:expected.gasLimit,expectedNonce:51,verifyBeforeBroadcast:frozenSources});
   cp.hash=receipt.hash;cp.stage='mined_unverified';atomicPrivate(cpPath,cp);cp.proof=await fenceEvidence(provider,cp,stateDir);cp.stage='canonical_fence';atomicPrivate(cpPath,cp);return {fenced:true,hash:cp.hash,complete:false};
  }
  const cp=read(cpPath);validateFenceCheckpoint(cp,bound.review);need(cp.stage==='canonical_fence'&&cp.receipts.length===0,'Existing continuation; reconcile, no retry');cp.proof=await fenceEvidence(provider,cp,stateDir);
  // Review is immutable through this invocation; a restart requires fresh evidence review and no automatic replay.
  cp.stage='remaining_started';atomicPrivate(cpPath,cp);
  for(const {operation:o,nonce}of bound.remaining){
   for(const tag of ['latest','pending'])eq(await provider.getTransactionCount(OWNER,tag),nonce,'Remaining nonce drift');
   await assertRawChain(provider,11155111);const block=await provider.getBlock('latest');need(block.baseFeePerGas+journal.maxFeePerGas/10n<=journal.maxFeePerGas,'Fee cap exceeded');
   const gas=await provider.estimateGas({from:OWNER,to:o.to,data:o.data,value:0n}),gasLimit=gas*120n/100n+10000n;
   cp.currentOperation=o.index;atomicPrivate(cpPath,cp);
   const receipt=await send({provider,signer,journal,label:`ens:recovery:${o.index}`,request:{to:o.to,data:o.data,value:0n},gasLimit,expectedNonce:nonce,verifyBeforeBroadcast:frozenSources});
   cp.receipts.push({index:o.index,nonce,transactionHash:receipt.hash,status:receipt.status,blockNumber:receipt.blockNumber,blockHash:receipt.blockHash});delete cp.currentOperation;atomicPrivate(cpPath,cp);
  }
  eq(JSON.stringify(read(path.join(stateDir,'budget.json')).chains[296]),otherChain,'Hedera history changed');
  cp.stage='writes_mined_readback_required';atomicPrivate(cpPath,cp);
  const {createResolutionClient,createExecutionClient,inspectAuthority}=await import('../ens/src/infrastructure.mjs');
  const {resolveDirectory,verifyDirectory,readRecord}=await import('../ens/src/resolve.mjs');
  const candidate=read(path.join(stateDir,'ens-publication-candidate-url-rebind.json'));
  const client=createResolutionClient(provider._getConnection().url);
  const authority=await inspectAuthority(client,'onchainai.eth',OWNER,read(path.join(ROOT,'ens/vendor/ETHRegistry.json')));
  for(const k of ['owner','rootResolver','expiry','roles','subregistry'])eq(authority[k],k==='subregistry'?candidate.deployments[2].address:bound.checkpoint.authorityBefore[k],'Final root preservation');
  const directory=await resolveDirectory(client,'onchainai.eth');
  cp.recordChecks=await verifyActualRecords({directory,candidate,checkpoint:bound.checkpoint,readRecord:(name,kind,key,block)=>readRecord(client,name,kind,key,block)});
  const env=loadRootEnv();const verified=await verifyDirectory(client,directory,{'11155111':createExecutionClient(11155111,provider._getConnection().url),'296':createExecutionClient(296,env.HEDERA_TESTNET_RPC_URL||'https://testnet.hashio.io/api')});
  for(const tag of ['latest','pending'])eq(await provider.getTransactionCount(OWNER,tag),65,'Final remaining nonce');
  cp.directory=directory;cp.inference=verified.calls;cp.stage='readback_verified';cp.complete=true;atomicPrivate(cpPath,cp);
  // Public evidence contains only canonical receipt hashes and verified resolution, never rootBefore or private raw.
  const target=path.join(ROOT,'deployments/ens-live-directory.json'),prior=read(target);
  const budget=journal.public();const manifest={...prior,recordPublicationComplete:true,inferenceVerified:true,executionReady:false,eacExecuted:false,hostedFrontendVerified:false,receipts:[...bound.checkpoint.receipts,...cp.receipts],recovery:{fenceHash:cp.hash,fenceBlockHash:cp.proof.blockHash,historicalSubmission:'unknown',oldLiabilityRetainedWei:'23902420868'},recordChecks:cp.recordChecks,universalResolution:{directory,models:verified.snapshots},realCalls:verified.calls,cost:{...prior.cost,cumulativeSpentWei:budget.spentWei,pendingWei:budget.pendingWei,latestNonce:65,pendingNonce:65},nextStep:'EAC actions and hosted frontend remain separately gated.'};
  const tmp=target+'.'+crypto.randomUUID()+'.tmp';const fd=fs.openSync(tmp,'wx',0o644);try{fs.writeFileSync(fd,JSON.stringify(manifest,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(tmp,target);
  return {remainingMined:13,complete:true,recordPublicationComplete:true,fenceHash:cp.hash};
 });
}
async function cli(){const mode=process.argv[2],i=process.argv.indexOf('--review'),reviewPath=i>=0?process.argv[i+1]:null;need(reviewPath,'--review required');if(mode==='check'){checkRecoveryBinding({reviewPath});console.log(JSON.stringify({bindingPASS:true,broadcast:false,remainingOperations:13}));return;}need(['fence','remaining','reconcile'].includes(mode),'Use check, fence, reconcile or remaining');const env=loadRootEnv(),provider=new ethers.JsonRpcProvider(env.SEPOLIA_RPC_URL||env.SEPOLIA_RPC,11155111,{staticNetwork:true,cacheTimeout:-1});try{const signer=new ethers.Wallet(env.PRIVATE_KEY,provider);console.log(JSON.stringify(await executeRecovery({provider,signer,reviewPath,mode})));}finally{provider.destroy();}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(()=>{console.error('ENS recovery stopped; inspect private stage/hash evidence. No retry or directory-complete claim.');process.exitCode=1;});
