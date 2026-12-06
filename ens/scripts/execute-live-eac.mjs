/** Inert, narrow reviewed ENS EAC executor. No financial gate means no key loading or mutation. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
import * as shared from '../../scripts/live-demo-coordinator.mjs';
import {exactOperations,applyStagedGas,requireOwnerRoles,canonicalChildren,validateRecognizedMirrorAppend} from './prepare-exact-live-eac.mjs';
import {validateProductionEvidenceDomain} from '../src/eac-execution-core.mjs';
import {createResolutionClient,inspectAuthority} from '../src/infrastructure.mjs';
import {readRecord} from '../src/resolve.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const OWNER='0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305';
const MODEL_AGENTS=['0x44564E7BF95F058184DFb6C44B52275B74DE04D1','0x8ed99252ba1ee93C2DcfB5dA9bFA1C57B3C28834'];
const NAMES=['risk-bnn.onchainai.eth','bytechat.onchainai.eth'];
const VERSION=BigInt(ethers.keccak256(ethers.toUtf8Bytes('version')));
const ABI=new ethers.Interface(['function hasRoles(uint256,uint256,address) view returns(bool)','function roles(uint256,address) view returns(uint256)','error EACUnauthorizedAccountRoles(uint256,uint256,address)']);
const sha=b=>'0x'+crypto.createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const eq=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label);};
const need=(v,label)=>{if(!v)throw Error(label);};
const serial=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v);
export function validateCandidate(c){
  need(c?.chainId===11155111&&c.mode==='exact-live-eac-candidate'&&c.broadcast===false&&c.executionApproved===false,'Candidate scope');
  eq(c.authority.owner,OWNER,'Owner');eq(c.agentAddresses,MODEL_AGENTS,'Agents');eq(c.models.map(m=>m.name),NAMES,'Canonical model ordering');eq(c.models.map(m=>m.agent),MODEL_AGENTS,'Model agents');
  const manifest={rootResolver:c.authority.rootResolver,owner:OWNER,children:c.models.map(m=>({name:m.name,resolver:m.resolver}))};
  const expected=c.version===2?applyStagedGas(exactOperations(manifest,MODEL_AGENTS,c.canonicalVersions,c.agentBalancesWei.map(BigInt),BigInt(c.operations[0].maxFeePerGas),BigInt(c.operations[0].maxPriorityFeePerGas)),c.agentBalancesWei.map(BigInt),c.operations.map(o=>o.gasLimit),c.authorityPlan.protocolGasLimit):exactOperations(manifest,MODEL_AGENTS,c.canonicalVersions,c.agentBalancesWei.map(BigInt),BigInt(c.operations[0].maxFeePerGas),BigInt(c.operations[0].maxPriorityFeePerGas));
  eq(c.canonicalVersions,['1','20'],'Canonical versions');eq(c.roleBitmap,'16','Role');eq(c.versionResource,ethers.toBeHex(VERSION,32),'Resource');
  eq(c.operations,expected.operations,'Exact operations');eq(c.checks,expected.checks,'Exact timed checks');need(c.operationCount===12&&c.checks.length===30,'Operation/check count');
  return expected;
}
export function transactionEnvelopes(c,startingNonces){
  validateCandidate(c);const next={...startingNonces};return c.operations.map(o=>{need(Number.isSafeInteger(next[o.from])&&next[o.from]>=0,'Starting nonce');return {from:o.from,to:o.to,data:o.data,value:o.valueWei,chainId:11155111,nonce:next[o.from]++,type:2,gasLimit:o.gasLimit,maxFeePerGas:o.maxFeePerGas,maxPriorityFeePerGas:o.maxPriorityFeePerGas,accessList:[]};});
}
export function decodeDenial(error,check){
  need(error?.code==='CALL_EXCEPTION'&&typeof error.data==='string'&&ethers.isHexString(error.data),'Denial needs exact CALL_EXCEPTION revert data');
  let parsed;try{parsed=ABI.parseError(error.data);}catch{throw Error('Invalid denial error');}
  const resource=BigInt(ethers.keccak256(ethers.toUtf8Bytes(check.protectedKey??'version')));
  need(parsed?.name==='EACUnauthorizedAccountRoles'&&parsed.args[0]===resource&&parsed.args[1]===16n&&ethers.getAddress(parsed.args[2])===ethers.getAddress(check.from),'Wrong denial resource/role/agent');
  return {selector:parsed.selector,error:parsed.name,resource:String(resource),roleBitmap:'16',account:parsed.args[2]};
}
export function remainingCommitment(records,operations,index,currentReserved,{authorityMode=null}={}){
  let spent=0n,held=0n;for(const r of records){const amount=BigInt(r.state==='mined'?r.actualWei:r.state==='reconciled_not_submitted'?'0':r.worstCaseWei);need(amount>=0n,'Invalid budget amount');if(r.state==='mined')spent+=amount;else held+=amount;}
  const remaining=operations.slice(index+(currentReserved?1:0)).reduce((s,o)=>s+BigInt(o.gasLimit)*BigInt(o.maxFeePerGas)+BigInt(o.valueWei),0n);
  const projected=spent+held+remaining;need(authorityMode==='reviewed_plan_balance'||projected<=40000000000000000n,'Mission budget exceeded');return {spentWei:String(spent),heldWei:String(held),remainingUnreservedWei:String(remaining),projectedWei:String(projected)};
}
function baseRecord(o,nonce){return {label:o.label,address:o.from,nonce,gasLimit:o.gasLimit,valueWei:o.valueWei,worstCaseWei:String(BigInt(o.gasLimit)*BigInt(o.maxFeePerGas)+BigInt(o.valueWei)),state:'reserved'};}
export function validateJournalTransition(records,{prefix,operations,nonces,receipts,index},stage){
  eq(records.slice(0,prefix.length),prefix,'Immutable Sepolia prefix');
  const reserved=stage!=='between';need(records.length===prefix.length+index+(reserved?1:0),'Unexpected journal suffix length');
  for(let i=0;i<index;i++)eq(records[prefix.length+i],receipts[i].journalRecord,'Finalized suffix changed');
  if(!reserved)return;
  const r=records.at(-1),base=baseRecord(operations[index],nonces[index]);
  const keys=new Set([...Object.keys(base),'sendStage','preparedIntentHash','signedIntentHash','transactionHash']);need(Object.keys(r).every(k=>keys.has(k)),'Unexpected journal metadata');
  for(const [k,v]of Object.entries(base))eq(r[k],v,`Reservation ${k}`);
  if(stage==='before-signing')need(r.sendStage===undefined&&r.preparedIntentHash===undefined&&r.signedIntentHash===undefined&&r.transactionHash===undefined,'Pre-sign journal stage');
  else{need(stage==='before-broadcast'&&r.sendStage==='signed'&&ethers.isHexString(r.preparedIntentHash,32)&&ethers.isHexString(r.signedIntentHash,32)&&r.transactionHash===r.signedIntentHash,'Pre-broadcast journal stage');}
}
export function requiredPreservation(c,manifest,rootBaseline){
  const identity=r=>({name:r.name,kind:r.kind,key:String(r.key),value:r.value,resolver:ethers.getAddress(r.resolver)}),map=new Map();
  const add=r=>{const p=identity(r),key=serial([p.name,p.kind,p.key]);if(map.has(key))eq(map.get(key),p,'Conflicting canonical record');else map.set(key,p);};
  for(const snapshot of c.snapshots)for(const r of snapshot.records)if(r.key!=='version')add(r);
  for(const model of manifest.universalResolution.models)for(const r of model.records)if(r.key!=='version')add(r);
  for(const r of manifest.universalResolution.directory.records)add(r);
  for(const r of rootBaseline)add(r);
  return [...map.values()].sort((a,b)=>serial([a.name,a.kind,a.key]).localeCompare(serial([b.name,b.kind,b.key])));
}
export function validatePreservation(c,manifest,records,rootBaseline){
  need(Array.isArray(records)&&Array.isArray(rootBaseline),'Complete preservation evidence required');
  const keys=['agent-context','task','kind','version','model-hash','schema','input-schema','output-schema','class','payment-preference'];
  // Root fields not present in the original manifest require an explicit independently pinned snapshot, never omission.
  if(rootBaseline.length){eq([...rootBaseline].map(r=>r.key).sort(),[...keys].sort(),'Exact root baseline keys');need(rootBaseline.every(r=>r.name===c.authority.root&&r.kind==='text'&&ethers.getAddress(r.resolver)===c.authority.rootResolver),'Root snapshot identity');}
  const expected=requiredPreservation(c,manifest,rootBaseline);eq(records,expected,'Exact complete preserved record set');return expected;
}
export function validateDurableBoundary(stateDir,record,envelope){
  const unsigned=ethers.Transaction.from({...envelope,from:undefined}).unsignedHash;eq(record.preparedIntentHash,unsigned,'Prepared unsigned intent hash');
  need(ethers.isHexString(record.signedIntentHash,32)&&record.transactionHash===record.signedIntentHash,'Signed journal identity');
  const file=path.join(stateDir,'signed-intents',record.signedIntentHash+'.json');privateFile(file);const saved=read(file);
  need(saved.version===1&&saved.hash===record.signedIntentHash&&saved.preparedIntentHash===unsigned&&saved.sender===envelope.from&&ethers.keccak256(saved.raw)===saved.hash,'Persisted signed intent identity');
  shared.exactTransaction(ethers.Transaction.from(saved.raw),envelope,envelope.from,true);return saved.hash;
}
export function restorationStatus(status,operation,event){
  if(['positive-write','canonical-restore'].includes(operation.phase)&&event==='attempt')status[operation.model]='unknown';
  if(operation.phase==='canonical-restore'&&event==='verified')status[operation.model]='canonical_verified';
}
export function validateFeeGas(o,{baseFeePerGas,maxFeePerGas},estimate){
  need(baseFeePerGas!==null&&maxFeePerGas!==null&&BigInt(baseFeePerGas)+BigInt(o.maxPriorityFeePerGas)<=BigInt(o.maxFeePerGas)&&BigInt(maxFeePerGas)<=BigInt(o.maxFeePerGas),'Fresh fee exceeds candidate; revision/review required');
  if(o.phase==='fund')need(BigInt(estimate)===21000n&&BigInt(o.gasLimit)===21000n,'Exact EOA funding gas');const gas=o.phase==='fund'?BigInt(estimate):(BigInt(estimate)*120n+99n)/100n+10000n;need(gas<=BigInt(o.gasLimit),'Staged gas exceeds candidate; revision/review required');
}
export async function runTimedChecks(provider,c,index,receipt){
  const result=[];
  for(const check of c.checks.filter(x=>x.afterOperation===index)){
    for(const tag of [ethers.toQuantity(receipt.blockNumber),'latest']){
      const block=await provider.getBlock(tag);need(block&&(!tag.startsWith('0x')||block.hash===receipt.blockHash),'Check canonical block');
      const model=c.models.find(m=>m.name===check.model),wanted=index===1||index===7;
      need(await effective(provider,model.resolver,VERSION,16n,model.agent,ethers.toQuantity(block.number))===wanted,'Timed positive/revoked version role proof missing');
      const request={from:check.from,to:check.to,data:check.calldata};let decoded;
      if(check.expectRevert){let error;try{await provider.call({...request,blockTag:ethers.toQuantity(block.number)});}catch(e){error=e;}need(error,'Expected denial succeeded');decoded=decodeDenial(error,check);}
      else{const raw=await provider.call({...request,blockTag:ethers.toQuantity(block.number)});const value=ABI.decodeFunctionResult('hasRoles',raw)[0];need(value===false,'Protected effective role granted');decoded={hasRoles:false};}
      result.push({model:check.model,phase:check.phase,protectedKey:check.protectedKey??null,afterOperation:index,receiptHash:receipt.hash,from:check.from,to:check.to,calldata:check.calldata,blockNumber:block.number,blockHash:block.hash,versionRoleProof:{resource:String(VERSION),roleBitmap:'16',account:model.agent,hasRoles:wanted},decoded});
    }
  }
  return result;
}
export async function verifyReceipt(provider,receipt,envelope){
  need(receipt&&receipt.status===1&&receipt.from===envelope.from&&receipt.to===envelope.to,'Receipt identity/status');
  const tx=await provider.getTransaction(receipt.hash),block=await provider.getBlock(receipt.blockNumber);need(tx&&block&&block.hash===receipt.blockHash&&block.transactions.includes(receipt.hash),'Canonical receipt inclusion');
  shared.exactTransaction(ethers.Transaction.from(tx),envelope,envelope.from,true);
  need(BigInt(receipt.gasUsed)>0n&&BigInt(receipt.gasUsed)<=BigInt(envelope.gasLimit)&&BigInt(receipt.gasPrice)>0n&&BigInt(receipt.gasPrice)<=BigInt(envelope.maxFeePerGas),'Receipt gas bounds');
  return {hash:receipt.hash,from:receipt.from,to:receipt.to,status:receipt.status,blockNumber:receipt.blockNumber,blockHash:receipt.blockHash,gasUsed:String(receipt.gasUsed),gasPrice:String(receipt.gasPrice),feeWei:String(receipt.gasUsed*receipt.gasPrice),logs:receipt.logs.map(l=>({address:l.address,topics:l.topics,data:l.data}))};
}
function pinnedPath(base,name){need(typeof name==='string'&&!path.isAbsolute(name)&&!name.split('/').includes('..'),'Unsafe pin path');const file=path.join(base,name);need(!fs.lstatSync(file).isSymbolicLink(),'Symlink pin');return file;}
function privateFile(file){const s=fs.lstatSync(file);need(s.isFile()&&!s.isSymbolicLink()&&(s.mode&0o777)===0o600,'Private file permissions');}
const REQUIRED_SOURCES=['ens/EAC-EXECUTION-SPEC.md','ens/scripts/execute-live-eac.mjs','ens/test/execute-live-eac.test.mjs','scripts/live-demo-coordinator.mjs','scripts/durable-sender.test.mjs','scripts/durable-transport.test.mjs','ens/vendor/PermissionedResolverImpl.json','ens/vendor/PermissionedResolverLib.sol','ens/vendor/UserRegistryImpl.json','scripts/ens-nonce-recovery.mjs','scripts/ens-nonce-recovery.test.mjs'];
export function validateRevisionSourceBinding(candidate,review,reviewHash){
  need(candidate.sourceReview?.scope==='ens-eac-revision-source'&&review.verdict==='PASS'&&review.reviewerModel==='fable'&&review.scope==='ens-eac-revision-source','Active revision source review schema');
  eq(candidate.sourceReview.sha256,reviewHash,'Active revision review hash');eq(candidate.sourceHashes,review.sourceHashes,'Active revision source manifest');eq(candidate.revisionSourceHashes,candidate.sourceHashes,'Revision active manifest');
  for(const [name,pin]of Object.entries(candidate.sourceHashes)){eq(sha(fs.readFileSync(pinnedPath(ROOT,name))),pin,`Active revision source ${name}`);}
}
export function validateExecutionBinding(reviewPath,stateDir){
  privateFile(reviewPath);const reviewBytes=fs.readFileSync(reviewPath),review=JSON.parse(reviewBytes),candidateFile=path.join(stateDir,'ens-eac-candidate-revision-2.json');privateFile(candidateFile);const candidateBytes=fs.readFileSync(candidateFile),c=JSON.parse(candidateBytes);validateProductionEvidenceDomain(c);validateCandidate(c);
  need(review.verdict==='PASS'&&review.reviewerModel==='fable'&&review.role==='independent-spec-review'&&review.scope==='ens-eac-financial-execution'&&review.userExecutionAuthorized===true,'Financial gate required');
  const age=Date.now()-Date.parse(review.reviewedAt);need(age>=0&&age<=86400000,'Financial review stale');eq(review.candidateSha256,sha(candidateBytes),'Candidate byte hash');
  for(const name of [...REQUIRED_SOURCES,...Object.keys(c.sourceHashes)]){const digest=sha(fs.readFileSync(pinnedPath(ROOT,name)));eq(digest,review.sourceHashes?.[name],`Source pin ${name}`);if(c.sourceHashes[name])eq(digest,c.sourceHashes[name],`Preparation pin ${name}`);}
  eq(review.allowedOperations,c.operations.map(o=>o.label),'Explicit operations');eq(review.checksSha256,sha(serial(c.checks)),'Timed check binding');eq(review.specSha256,sha(fs.readFileSync(path.join(ROOT,'ens/EAC-EXECUTION-SPEC.md'))),'Spec binding');
  for(const key of ['specReviewFile','implementationReviewFile','sourceReviewFile','forkEvidenceFile','fenceEvidenceFile']){const file=pinnedPath(stateDir,review[key]);eq(sha(fs.readFileSync(file)),review.evidenceHashes?.[review[key]],`Gate evidence ${key}`);}
  const spec=read(pinnedPath(stateDir,review.specReviewFile));need(spec.verdict==='PASS'&&spec.reviewerModel==='fable'&&spec.specSha256===review.specSha256,'Spec PASS');
  const impl=read(pinnedPath(stateDir,review.implementationReviewFile));need(impl.verdict==='PASS'&&impl.independent===true&&impl.localVerification==='PASS'&&impl.sourceHashes?.['ens/scripts/execute-live-eac.mjs']===review.sourceHashes['ens/scripts/execute-live-eac.mjs']&&impl.sourceHashes?.['scripts/live-demo-coordinator.mjs']===review.sourceHashes['scripts/live-demo-coordinator.mjs'],'Implementation/combined review PASS');
  const source=read(pinnedPath(stateDir,review.sourceReviewFile));validateRevisionSourceBinding(c,source,sha(fs.readFileSync(pinnedPath(stateDir,review.sourceReviewFile))));
  const envelopes=transactionEnvelopes(c,review.startingNonces);eq(review.envelopes,envelopes,'Exact approved transaction envelopes');
  const fork=read(pinnedPath(stateDir,review.forkEvidenceFile));need(fork.pass===true&&fork.chainId===11155111&&fork.candidateSha256===review.candidateSha256&&fork.checkCount===30&&fork.operations.length===12,'Staged fork evidence');
  fork.operations.forEach((o,i)=>{eq(o.envelope,envelopes[i],'Fork envelope');validateFeeGas(c.operations[i],{baseFeePerGas:0n,maxFeePerGas:0n},BigInt(o.estimateGas));need(o.status===1,'Fork stage failed');});
  const manifestFile=path.join(ROOT,'deployments/ens-live-directory.json');eq(sha(fs.readFileSync(manifestFile)),c.manifestSha256,'Canonical manifest hash');
  need(Array.isArray(review.rootBaseline)&&review.rootBaseline.length===10,'Complete root snapshot required');validatePreservation(c,read(manifestFile),review.preservedRecords,review.rootBaseline);
  eq(review.preservationSha256,sha(serial({records:review.preservedRecords,rootBaseline:review.rootBaseline})),'Preservation snapshot binding');
  eq(review.originalFencePrefix,c.originalFencePrefix,'Original fence prefix candidate binding');eq(review.originalFencePrefixSha256,c.originalFencePrefixSha256,'Original fence prefix hash binding');eq(review.mirrorAppendProof,c.mirrorAppendProof,'Mirror append proof candidate binding');eq(review.initialSepoliaPrefix,c.initialSepoliaPrefix,'Full execution prefix candidate binding');
  const authority=review.authorityCapability;need(authority?.plan?.authorityMode==='reviewed_plan_balance'&&authority.plan.chainId===11155111&&Array.isArray(authority.plan.authorityOperations)&&authority.plan.authorityOperations.length===12,'Exact v2 ENS authority plan');
  authority.plan.authorityOperations.forEach((op,i)=>{const wanted={...envelopes[i]};delete wanted.from;eq(op.request,wanted,'Authority envelope matches ENS');need(op.address===envelopes[i].from&&op.label===c.operations[i].label,'Authority actor/label');});
  return {review,reviewHash:sha(reviewBytes),candidate:c,envelopes,fenceProof:read(pinnedPath(stateDir,review.fenceEvidenceFile))};
}
async function effective(provider,resolver,resource,bitmap,agent,tag='latest'){return ABI.decodeFunctionResult('hasRoles',await provider.send('eth_call',[{to:resolver,data:ABI.encodeFunctionData('hasRoles',[resource,bitmap,agent])},tag]))[0];}
export async function verifyPreservedRecords(reader,records,block){for(const before of records){const actual=await reader(before,block);need(actual.value===before.value&&ethers.getAddress(actual.resolver)===ethers.getAddress(before.resolver),'Protected/root/address record changed');}}
export async function verifyModelState(provider,reader,c,review,index,block){
  for(const [modelIndex,m]of c.models.entries()){
    const writeIndex=modelIndex===0?2:8,restoreIndex=modelIndex===0?3:9;
    const version=index>writeIndex&&index<=restoreIndex?`eac-live-${m.name.split('.')[0]}`:c.canonicalVersions[modelIndex];const v=await reader({name:m.name,kind:'text',key:'version',resolver:m.resolver},block);need(v.value===version&&ethers.getAddress(v.resolver)===m.resolver,'UR version state');
    const grant=modelIndex===0?1:7,revoke=modelIndex===0?4:10,regrant=modelIndex===0?5:11,wanted=index>grant&&(index<=revoke||index>regrant);
    need(await effective(provider,m.resolver,VERSION,16n,m.agent,ethers.toQuantity(block))===wanted,'Version role state');
    for(const resolver of [c.authority.rootResolver,...c.models.map(x=>x.resolver)])for(const resource of [0n,VERSION,...['model-hash','schema','input-schema','output-schema','class','payment-preference'].map(key=>BigInt(ethers.keccak256(ethers.toUtf8Bytes(key))))]){const raw=ABI.decodeFunctionResult('roles',await provider.send('eth_call',[{to:resolver,data:ABI.encodeFunctionData('roles',[resource,m.agent])},ethers.toQuantity(block)]))[0];need(raw===(resolver===m.resolver&&resource===VERSION&&wanted?16n:0n),'Exact raw agent resource roles');}
  }
  await verifyPreservedRecords(reader,review.preservedRecords,block);
}
async function recordsAndAuthority(provider,client,c,review,index){
  await shared.assertRawChain(provider,11155111);const registry=read(path.join(ROOT,'ens/vendor/ETHRegistry.json'));
  const authority=await inspectAuthority(client,c.authority.root,OWNER,{address:c.authority.registry,abi:registry.abi});need(authority.authorized&&authority.rootResolver===c.authority.rootResolver&&authority.subregistry===c.authority.subregistry,'Current root authority');
  const block=BigInt(authority.blockNumber);
  const userAbi=read(path.join(ROOT,'ens/vendor/UserRegistryImpl.json')).abi,registryContract=new ethers.Contract(c.authority.subregistry,userAbi,provider);
  for(const m of c.models){const label=m.name.split('.')[0];need(ethers.getAddress(await registryContract.findOwner(label,{blockTag:block}))===OWNER&&ethers.getAddress(await registryContract.getResolver(label,{blockTag:block}))===m.resolver,'Child owner/resolver');}
  await requireOwnerRoles(provider,canonicalChildren({rootResolver:c.authority.rootResolver,owner:OWNER,children:c.models}),OWNER,ethers.toQuantity(block));
  for(const m of c.models)need(ethers.keccak256(await provider.send("eth_getCode",[m.resolver,ethers.toQuantity(block)]))===c.snapshots.find(s=>s.name===m.name).codeHash,"Resolver code drift");
  await verifyModelState(provider,(before,b)=>readRecord(client,before.name,before.kind,before.key,b),c,review,index,block);
  return authority;
}
export async function validateInitialExecutionBaseline(provider,records,review){
  eq(records,review.initialSepoliaPrefix,'Initial exact execution prefix');if(records.length===57)return;
  need(records.length===58&&review.originalFencePrefix?.length===57,'Only reviewed57 or exact recognized58 allowed');eq(records.slice(0,57),review.originalFencePrefix,'Original fence history changed');eq(sha(JSON.stringify(review.originalFencePrefix)),review.originalFencePrefixSha256,'Original fence hash');
  const hash='0x07b081c84fd696ade8756ecf5ca8b87d57854f3760d5a13137d52e90b1986e88';const tx=await provider.getTransaction(hash),receipt=await provider.getTransactionReceipt(hash),block=receipt?await provider.getBlock(receipt.blockNumber):null;
  const old={authorityPlan:{initialRecordCount:57,initialRecordsSha256:review.originalFencePrefixSha256}};validateRecognizedMirrorAppend(old,records,{tx,receipt,block});validateRecognizedMirrorAppend(old,records,review.mirrorAppendProof);
}
async function preflight(provider,client,bound,stateDir,index,{initial=false,currentReserved=false}={}){
  const {candidate:c,review,envelopes}=bound;const block=await provider.getBlock('latest');need(block&&block.number>=review.snapshotBlock&&block.number-review.snapshotBlock<=20,'Review snapshot stale');
  const canonical=await provider.getBlock(review.snapshotBlock);need(canonical?.hash===review.snapshotBlockHash,'Review snapshot canonical');const old=await provider.getBlock(Number(c.blockNumber));need(old?.hash===c.authority.blockHash,'Candidate snapshot canonical');
  const records=read(path.join(stateDir,'budget.json')).chains[11155111].records;
  if(initial){eq(sha(fs.readFileSync(path.join(stateDir,'budget.json'))),review.initialBudgetSha256,'Initial entire budget');await validateInitialExecutionBaseline(provider,records,review);}
  const authority=await recordsAndAuthority(provider,client,c,review,index);
  const next={...review.startingNonces};for(const e of envelopes.slice(0,index))next[e.from]++;
  for(const actor of [OWNER,...MODEL_AGENTS])for(const tag of ['latest','pending'])need(await provider.getTransactionCount(actor,tag)===next[actor],'Actor nonce drift');
  if(initial)for(const [i,agent]of MODEL_AGENTS.entries())need(String(await provider.getBalance(agent,'pending'))===c.agentBalancesWei[i],'Initial agent balance drift');
  const remainingOwner=c.operations.slice(index).filter(o=>o.from===OWNER).reduce((s,o)=>s+BigInt(o.gasLimit)*BigInt(o.maxFeePerGas)+BigInt(o.valueWei),0n);need(await provider.getBalance(OWNER,'pending')>=remainingOwner,'Owner solvency including restoration');
  for(const agent of MODEL_AGENTS)need(await provider.getCode(agent,'pending')==='0x','Agent must remain EOA');
  const nextOperation=c.operations[index];if(nextOperation){const pending=await provider.getBlock('pending'),fee=await provider.getFeeData();const request={from:nextOperation.from,to:nextOperation.to,data:nextOperation.data,value:BigInt(nextOperation.valueWei)};validateFeeGas(nextOperation,{baseFeePerGas:pending.baseFeePerGas,maxFeePerGas:fee.maxFeePerGas},await provider.estimateGas(request));await provider.call(request);}
  if(initial)need(!fs.existsSync(path.join(stateDir,'ens-eac-execution-checkpoint.json')),'Existing execution checkpoint; no key loading');
  remainingCommitment(records,c.operations,index,currentReserved,{authorityMode:review.authorityCapability.plan.authorityMode});return authority;
}
function loadAgentSigner(stateDir,index,provider){const dir=path.resolve(stateDir,'../ens-model-agents');need(fs.lstatSync(dir).isDirectory()&&!fs.lstatSync(dir).isSymbolicLink()&&(fs.statSync(dir).mode&0o777)===0o700,'Model key directory');const file=path.join(dir,['risk-bnn.json','bytechat.json'][index]);privateFile(file);const saved=read(file);let wallet;try{wallet=new ethers.Wallet(saved.privateKey,provider);}catch{throw Error('Invalid model key');}need(wallet.address===MODEL_AGENTS[index]&&saved.address===wallet.address,'Model signer address');return wallet;}
export function createBoundRuntimeHooks(){
  let current=null;const hooks=Object.freeze({verifyBeforeSigning:()=>{need(current,'No active exact operation');return current.beforeSigning();},verifyBeforeBroadcast:()=>{need(current,'No active exact operation');return current.beforeBroadcast();},verifyReceipt:r=>{need(current,'No active exact operation');return current.receipt(r);}});
  return {hooks,bind(operation){need(operation&&typeof operation.beforeSigning==='function'&&typeof operation.beforeBroadcast==='function'&&typeof operation.receipt==='function','Exact operation validators required');current=operation;},clear(){current=null;}};
}
export async function executeEacMission({provider,client,bound,stateDir,journals,sends,signers,validateBinding,verifyState,runtimeHooks}){
  const c=bound.candidate,cpFile=path.join(stateDir,'ens-eac-execution-checkpoint.json');
  const cp={version:1,candidateSha256:bound.review.candidateSha256,reviewHash:bound.reviewHash,stage:'started',nextOperation:0,receipts:[],checks:[],restoration:Object.fromEntries(c.models.map(m=>[m.name,'canonical_verified'])),complete:false};shared.claimPrivate(cpFile,cp);
  try{
    for(const [index,o]of c.operations.entries()){
      const envelope=bound.envelopes[index],journal=journals.find(j=>j.address===o.from);
      const frozen=()=>{const fresh=validateBinding();need(fresh.reviewHash===bound.reviewHash,'Financial attestation changed');};
      const stateExpected={prefix:bound.review.initialSepoliaPrefix,operations:c.operations,nonces:bound.envelopes.map(e=>e.nonce),receipts:cp.receipts,index};
      frozen();validateJournalTransition(read(path.join(stateDir,'budget.json')).chains[11155111].records,stateExpected,'between');await verifyState(index,false);
      const request={to:o.to,data:o.data,value:BigInt(o.valueWei)},estimate=await provider.estimateGas({...request,from:o.from});validateFeeGas(o,{baseFeePerGas:(await provider.getBlock('pending')).baseFeePerGas,maxFeePerGas:(await provider.getFeeData()).maxFeePerGas},estimate);await provider.call({...request,from:o.from});
      const hook=async stage=>{frozen();validateJournalTransition(read(path.join(stateDir,'budget.json')).chains[11155111].records,stateExpected,stage);await verifyState(index,true);if(stage==='before-broadcast')validateDurableBoundary(stateDir,read(path.join(stateDir,'budget.json')).chains[11155111].records.at(-1),envelope);};
      restorationStatus(cp.restoration,o,'attempt');cp.currentOperation=index;shared.atomicPrivate(cpFile,cp);
      const validators={beforeSigning:()=>hook('before-signing'),beforeBroadcast:()=>hook('before-broadcast'),receipt:r=>verifyReceipt(provider,r,envelope)};runtimeHooks?.bind(validators);const boundHooks=runtimeHooks?.hooks??{verifyBeforeSigning:validators.beforeSigning,verifyBeforeBroadcast:validators.beforeBroadcast,verifyReceipt:validators.receipt};
      const receipt=await sends[o.from]({provider,signer:signers[o.from],journal,label:o.label,request:bound.review.authorityCapability?.plan.authorityOperations[index].request??request,gasLimit:BigInt(o.gasLimit),expectedNonce:envelope.nonce,...boundHooks});
      const safe=await verifyReceipt(provider,receipt,envelope);cp.receipts.push({...safe,index,nonce:envelope.nonce,journalRecord:structuredClone(journal.public().records.at(-1))});shared.atomicPrivate(cpFile,cp);
      await verifyState(index+1,false);restorationStatus(cp.restoration,o,'verified');cp.nextOperation=index+1;delete cp.currentOperation;shared.atomicPrivate(cpFile,cp);
      cp.checks.push(...await runTimedChecks(provider,c,index,receipt));shared.atomicPrivate(cpFile,cp);
    }
    cp.stage='mined_final_independent_proof_required';shared.atomicPrivate(cpFile,cp);return {executed:true,complete:false,independentProofRequired:true,candidateSha256:cp.candidateSha256,receiptCount:cp.receipts.length,uniqueCheckCount:30};
  }catch(error){cp.stage='stopped_reconciliation_required';cp.diagnosticCode=error.code??'LOCAL_FAILURE';cp.diagnosticStage=error.message?.includes('fee')?'fee':error.message?.includes('gas')?'gas':error.message?.includes('attestation')?'binding':'state';cp.canonicalRestorationVerified=Object.values(cp.restoration).every(v=>v==='canonical_verified');shared.atomicPrivate(cpFile,cp);throw Error('ENS EAC stopped; intents and liabilities retained. No replay or execution-complete claim.');}
}
export async function executeReviewedEac({provider,ownerSigner,reviewPath,stateDir=path.join(ROOT,'.state/live-demo')}){
  need(path.resolve(stateDir)===path.join(ROOT,'.state/live-demo'),'Fixed private state scope');const bound=validateExecutionBinding(reviewPath,stateDir);need(typeof shared.openEnsEacJournal==='function','Reviewed exact ENS shared capability unavailable');
  need(provider instanceof ethers.JsonRpcProvider&&ownerSigner.provider===provider&&await ownerSigner.getAddress()===OWNER,'Narrow owner/provider capability');
  const client=createResolutionClient(provider._getConnection().url),c=bound.candidate,cpFile=path.join(stateDir,'ens-eac-execution-checkpoint.json');need(!fs.existsSync(cpFile),'Existing EAC checkpoint; reconcile, no replay');
  await preflight(provider,client,bound,stateDir,0,{initial:true});
  const journals=[],runtimeHooks=createBoundRuntimeHooks();
  const authorityCapability={...bound.review.authorityCapability,provider,hooks:runtimeHooks.hooks};
  for(const address of [OWNER,...MODEL_AGENTS])journals.push(await shared.openEnsEacJournal({stateDir,chainId:11155111,address,maxTotalWei:BigInt(bound.review.authorityCapability.plan.ledgerMaxTotalWei),maxFeePerGas:BigInt(c.operations[0].maxFeePerGas),maxGasPerTx:BigInt(bound.review.authorityCapability.plan.protocolGasLimit)},{reviewPath,candidate:c,approvedEnvelope:bound.envelopes,initialSepoliaPrefix:bound.review.initialSepoliaPrefix,originalFencePrefix:bound.review.originalFencePrefix,originalFencePrefixSha256:bound.review.originalFencePrefixSha256,mirrorAppendProof:bound.review.mirrorAppendProof,fenceProof:bound.fenceProof,authorityCapability}));
  const sorted=[...journals].sort((a,b)=>a.address.toLowerCase().localeCompare(b.address.toLowerCase()));
  const locked=async(pos,sends)=>pos===sorted.length?run(sends):shared.withNonceLane(sorted[pos],send=>locked(pos+1,{...sends,[sorted[pos].address]:send}));
  const run=async sends=>{
    await preflight(provider,client,bound,stateDir,0,{initial:true});
    const signers={[OWNER]:ownerSigner,[MODEL_AGENTS[0]]:loadAgentSigner(stateDir,0,provider),[MODEL_AGENTS[1]]:loadAgentSigner(stateDir,1,provider)};
    return executeEacMission({provider,client,bound,stateDir,journals,sends,signers,runtimeHooks,validateBinding:()=>validateExecutionBinding(reviewPath,stateDir),verifyState:(index,currentReserved)=>preflight(provider,client,bound,stateDir,index,{currentReserved})});
  };
  return locked(0,{});
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  // CLI credential loading remains strictly behind validateBinding and read-only preflight.
  if(process.argv[2]!=='--execute-reviewed'||process.argv[3]!=='--review'||!process.argv[4])throw Error('Explicit reviewed execution mode/path required');
  try{const stateDir=path.join(ROOT,'.state/live-demo'),bound=validateExecutionBinding(process.argv[4],stateDir),provider=new ethers.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com');try{await preflight(provider,createResolutionClient(provider._getConnection().url),bound,stateDir,0,{initial:true});const env=shared.loadRootEnv();const signer=new ethers.Wallet(env.PRIVATE_KEY,provider);console.log(serial(await executeReviewedEac({provider,ownerSigner:signer,reviewPath:process.argv[4],stateDir})));}finally{provider.destroy();}}catch{console.error('Reviewed ENS execution gate/state failed; no retry. Private diagnostics must remain secret-free.');process.exitCode=1;}
}
