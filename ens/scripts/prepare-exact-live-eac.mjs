/** Exact live EAC preparation ONLY. Import inert; no signer, broadcasts or journal open.
 * Source review precedes CLI; exact candidate review precedes financial execution.
 * Gas bounds are explicit ceilings, not fake pregrant write estimates. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
import {authoritySourceManifest} from '../../scripts/live-demo-coordinator.mjs';
import {buildLiveEacPlan,readTopology} from './prepare-live-eac.mjs';
import {setterCall} from '../src/publish.mjs';
import {createResolutionClient,inspectAuthority} from '../src/infrastructure.mjs';
import {readRecord} from '../src/resolve.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const serialize=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n';
const sha=x=>'0x'+crypto.createHash('sha256').update(x).digest('hex');
const ABI=new ethers.Interface(['function multicall(bytes[])','function roles(uint256,address) view returns(uint256)','function hasRoles(uint256,uint256,address) view returns(bool)']);
const CAP=40000000000000000n;
const nonnegative=(x)=>{if(typeof x!=='string'||!/^\d+$/.test(x))throw Error('Invalid budget amount');return BigInt(x);};
export function missionBudget(state,feesWei,fundingWei){
  const c=state.chains?.[11155111];if(![1,2].includes(state.version)||!c||!Array.isArray(c.records)||(state.version===1&&c.maxTotalWei!==String(CAP))||(state.version===2&&c.authority?.mode!=='reviewed_plan_balance'))throw Error('Mission budget format/cap drift');
  let spent=0n,held=0n;
  for(const r of c.records){if(r.state==='mined')spent+=nonnegative(r.actualWei);else if(r.state!=='reconciled_not_submitted'){const bound=nonnegative(r.worstCaseWei);held+=r.feeHoldWei===undefined?bound:(nonnegative(r.feeHoldWei)>bound?nonnegative(r.feeHoldWei):bound);}}
  if(feesWei<0n||fundingWei<0n)throw Error('Negative budget liability');
  const projected=spent+held+feesWei+fundingWei;if(state.version===1&&projected>CAP)throw Error('Whole mission budget exceeded');
  if(state.version===2)return {authorityMode:'reviewed_plan_balance',spentWei:String(spent),heldWei:String(held),maxFeesWei:String(feesWei),fundingWei:String(fundingWei),projectedWei:String(projected),recordCount:c.records.length,minedCount:c.records.filter(r=>r.state==='mined').length,finitePlan:true};
  return {maxTotalWei:String(CAP),spentWei:String(spent),heldWei:String(held),maxFeesWei:String(feesWei),fundingWei:String(fundingWei),projectedWei:String(projected),remainingWei:String(CAP-projected),recordCount:c.records.length,minedCount:c.records.filter(r=>r.state==='mined').length,withinBudget:true,accounting:'Funding transfers AND agent write fee ceilings counted conservatively; historical holds retained.'};
}
function secureDirectory(dir){if(fs.existsSync(dir)){const s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o777)!==0o700)throw Error('Unsafe directory permissions');}else fs.mkdirSync(dir,{mode:0o700});}
export function modelKeys(dir){
  secureDirectory(dir);
  // Inspect/validate every existing file BEFORE generating anything; never repair by overwriting.
  const names=['risk-bnn.json','bytechat.json'];
  const entries=names.map(name=>{const file=path.join(dir,name);if(!fs.existsSync(file))return {file};const s=fs.lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o777)!==0o600)throw Error('Unsafe key-file permissions');let saved,wallet;try{saved=json(file);wallet=new ethers.Wallet(saved.privateKey);}catch{throw Error('Invalid existing model key');}if(ethers.getAddress(saved.address)!==wallet.address)throw Error('Existing model key address mismatch');return {file,address:wallet.address};});
  for(const e of entries)if(!e.address){const w=ethers.Wallet.createRandom();const fd=fs.openSync(e.file,'wx',0o600);try{fs.writeFileSync(fd,serialize({version:1,address:w.address,privateKey:w.privateKey}));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}e.address=w.address;}
  if(entries[0].address===entries[1].address)throw Error('Model keys must be distinct');return entries;
}
export function canonicalChildren(manifest){
  readTopology(manifest);
  const namesets=[['risk-bnn.onchainai.eth','bytechat.onchainai.eth'],['risk-bnn.klarityy.eth','davinci.klarityy.eth']];
  const names=namesets.find(ns=>ns.every(name=>manifest.children.some(m=>m.name===name)));
  if(!names||manifest.children.length!==2)throw Error('Canonical model children required');
  return names.map(name=>manifest.children.find(m=>m.name===name));
}
export async function requireOwnerRoles(provider,children,owner,blockTag){
  const versionResource=BigInt(ethers.keccak256(ethers.toUtf8Bytes('version')));
  for(const m of children){
    const admin=await provider.send('eth_call',[{to:m.resolver,data:ABI.encodeFunctionData('hasRoles',[0n,16n<<128n,owner])},blockTag]);
    if(!ABI.decodeFunctionResult('hasRoles',admin)[0])throw Error('Owner lacks resolver text admin role');
    const setter=await provider.send('eth_call',[{to:m.resolver,data:ABI.encodeFunctionData('hasRoles',[versionResource,16n,owner])},blockTag]);
    if(!ABI.decodeFunctionResult('hasRoles',setter)[0])throw Error('Owner lacks effective version setter role for canonical restoration');
  }
}
export function exactOperations(manifest,agents,versions,balances,maxFeePerGas,maxPriorityFeePerGas){
  const t=readTopology(manifest);
  const expected=['0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD','0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305','0x5290Fc6cb495BC03a91FC2E5B4A1bF18362D9080','0x8f6De5735C32458D8560BCceC249f0F42dC357ab'];
  if([t.rootResolver,t.rootOwner,t.bnnResolver,t.bytechatResolver].some((a,i)=>a!==ethers.getAddress(expected[i])))throw Error('Live topology drift');
  agents=agents.map(ethers.getAddress);if(agents.some(a=>a===ethers.ZeroAddress||Object.values(t).includes(a))||agents[0]===agents[1])throw Error('Invalid model agent');
  if(versions.length!==2||versions.some(v=>typeof v!=='string'||!v)||balances.length!==2||balances.some(b=>b<0n)||maxFeePerGas<=0n||maxPriorityFeePerGas<0n||maxPriorityFeePerGas>maxFeePerGas)throw Error('Invalid version/funding/fee bounds');
  const base=buildLiveEacPlan(manifest,...agents),operations=[],checks=[];
  const add=(phase,model,from,to,data,gas,value=0n)=>{const index=operations.length;operations.push({index,label:`ens:eac:${index}`,phase,model,from,to,data,valueWei:String(value),gasLimit:String(gas),maxFeePerGas:String(maxFeePerGas),maxPriorityFeePerGas:String(maxPriorityFeePerGas),worstCaseFeeWei:String(gas*maxFeePerGas)});return index;};
  for(const [i,m] of base.models.entries()){
    const ops=base.steps.filter(s=>s.model===m.name);const required=200000n*maxFeePerGas;const funding=required>balances[i]?required-balances[i]:0n;
    add('fund',m.name,t.rootOwner,m.agent,'0x',21000n,funding);
    const grantIndex=add('grant',m.name,t.rootOwner,m.resolver,ops[0].calldata,200000n);
    add('positive-write',m.name,m.agent,m.resolver,ops[1].calldata,200000n);
    add('canonical-restore',m.name,t.rootOwner,m.resolver,ABI.encodeFunctionData('multicall',[[setterCall(m.name,'text','version',versions[i])]]),200000n);
    const revokeIndex=add('revoke',m.name,t.rootOwner,m.resolver,ops[2].calldata,200000n);
    add('regrant',m.name,t.rootOwner,m.resolver,ops[3].calldata,200000n);
    for(const c of base.negativeChecks.filter(c=>c.model===m.name))checks.push({...c,afterOperation:c.phase==='deny-post-revoke'?revokeIndex:grantIndex,evidenceStatus:'pending_actual_grant',mustRunBeforeNextOperation:true});
  }
  return {models:base.models,roleBitmap:'16',versionResource:base.versionResource,canonicalVersions:versions,operations,checks,postconditions:['UR version equals canonical after restoration and at completion','version role true after grant/regrant; false after revoke','root ownership/topology and all protected records unchanged'],budget:undefined};
}
export function applyStagedGas(plan,balances,gasLimits,protocolGasLimit){
  if(gasLimits.length!==12)throw Error('Twelve staged gas bounds required');const next=structuredClone(plan);
  next.operations.forEach((o,i)=>{const gas=BigInt(gasLimits[i]);if(gas<=0n||gas>BigInt(protocolGasLimit)||o.phase==='fund'&&gas!==21000n)throw Error('Invalid network/funding gas');o.gasLimit=String(gas);o.worstCaseFeeWei=String(gas*BigInt(o.maxFeePerGas));});
  for(let i=0;i<2;i++){const fund=next.operations[i*6],write=next.operations[i*6+2];const liability=BigInt(write.worstCaseFeeWei);fund.valueWei=String(liability>balances[i]?liability-balances[i]:0n);}return next;
}
export function authorityEnvelopePlan(exact,state,startingNonces,protocolGasLimit){
  if(state.version!==2||state.chains[11155111].authority?.mode!=='reviewed_plan_balance')throw Error('V2 authority migration required');
  const next={...startingNonces};const authorityOperations=exact.operations.map(o=>{const nonce=next[o.from]++;if(!Number.isSafeInteger(nonce))throw Error('Explicit actor nonce');const request={to:o.to,data:o.data,value:o.valueWei,chainId:11155111,nonce,type:2,gasLimit:o.gasLimit,maxFeePerGas:o.maxFeePerGas,maxPriorityFeePerGas:o.maxPriorityFeePerGas,accessList:[]};return {chainId:11155111,address:o.from,label:o.label,nonce,gasLimit:o.gasLimit,feeCeiling:o.maxFeePerGas,valueWei:o.valueWei,request};});
  const chain=state.chains[11155111];return {chainId:11155111,authorityMode:'reviewed_plan_balance',authoritySha256:sha(JSON.stringify(chain.authority)),initialRecordCount:chain.records.length,initialRecordsSha256:sha(JSON.stringify(chain.records)),protocolGasLimit:String(protocolGasLimit),ledgerMaxTotalWei:chain.maxTotalWei,authorityOperations};
}
export function validateProtocol(protocol,gasLimit){
  const age=Date.now()-Date.parse(protocol.observedAt);if(protocol.chainId!==11155111||protocol.network!=='testnet'||String(protocol.gasLimit)!==String(gasLimit)||!/^\d+$/.test(String(gasLimit))||BigInt(gasLimit)<=0n||!Number.isFinite(age)||age<0||age>3600000)throw Error('Fresh exact protocol evidence required');
}
export async function recoverAuthorityPlan({candidateFile,protocolFile,reviewFile,finalize=false,outputFile}){
  const bytes=fs.readFileSync(candidateFile),candidate=json(candidateFile),protocolBytes=fs.readFileSync(protocolFile),protocol=JSON.parse(protocolBytes),review=json(reviewFile);
  if(review.verdict!=='PASS'||review.reviewerModel!=='fable'||review.scope!=='ens-eac-authority-finalization'||review.candidateSha256!==sha(bytes)||review.protocolSha256!==sha(protocolBytes)||review.sourceSha256?.['ens/scripts/prepare-exact-live-eac.mjs']!==sha(fs.readFileSync(new URL(import.meta.url))))throw Error('Exact independent finalization source/artifact gate required');
  if(candidate.version!==2||candidate.chainId!==11155111||candidate.executionApproved!==false||candidate.operationCount!==12||candidate.operations.length!==12)throw Error('Existing exact candidate required');validateProtocol(protocol,candidate.authorityPlan.protocolGasLimit);
  const plan=structuredClone(candidate.authorityPlan);plan.lane='ens-eac-authority';plan.sourceSha256=await authoritySourceManifest(plan.lane);if(JSON.stringify(review.authoritySourceSha256)!==JSON.stringify(plan.sourceSha256))throw Error('Authority source drift');
  const budgetFile=path.join(path.dirname(candidateFile),'budget.json');if(review.currentBudgetSha256!==sha(fs.readFileSync(budgetFile))||candidate.budgetSha256!==review.currentBudgetSha256)throw Error('Accounting changed; fresh candidate rebind required');
  plan.protocolEvidenceFile=path.basename(protocolFile);plan.protocolEvidenceSha256=sha(protocolBytes);plan.evidenceSha256={'budget.json':review.currentBudgetSha256,'ens-eac-candidate-v2.json':sha(bytes),[plan.protocolEvidenceFile]:sha(protocolBytes)};
  if(finalize){if(path.resolve(outputFile)!==path.join(path.dirname(candidateFile),'ens-eac-authority-plan-v2.json'))throw Error('Only missing authority plan output allowed');if(fs.existsSync(outputFile))throw Error('Existing authority plan retained');const fd=fs.openSync(outputFile,'wx',0o600);try{fs.writeFileSync(fd,serialize(plan));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
  return {finalized:finalize,candidateSha256:sha(bytes),authorityPlanSha256:sha(JSON.stringify(plan)),plan};
}
export function bindRevisionSources(original,pins,review,reviewHash){
  if(review.verdict!=='PASS'||review.reviewerModel!=='fable'||review.scope!=='ens-eac-revision-source'||JSON.stringify(review.sourceHashes)!==JSON.stringify(pins)||!pins['ens/scripts/prepare-exact-live-eac.mjs'])throw Error('Exact reviewed active revision sources required');
  const revised={...original,historicalPreparation:{sourceHashes:original.sourceHashes,sourceReview:original.sourceReview},sourceHashes:structuredClone(pins),sourceReview:{scope:'ens-eac-revision-source',sha256:reviewHash},revisionSourceHashes:structuredClone(pins)};
  revised.evidenceDomain={kind:'PRODUCTION',contextId:sha(JSON.stringify({chainId:11155111,owner:revised.authority.owner,agents:revised.agentAddresses,sourceHashes:revised.sourceHashes}))};return revised;
}
export function validateMirrorRecoveryNonce(latest,pending){if(latest!==72||pending!==72)throw Error('Recognized mirror recovery requires exact owner nonce72');}
export function validateRecognizedMirrorAppend(original,records,proof){
  const hash='0x07b081c84fd696ade8756ecf5ca8b87d57854f3760d5a13137d52e90b1986e88',owner='0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305';
  if(original.authorityPlan.initialRecordCount!==57||records.length!==58||sha(JSON.stringify(records.slice(0,57)))!==original.authorityPlan.initialRecordsSha256)throw Error('Exact original57 plus recognized mirror required');
  const row=records[57];if(row.label!=='lz:deploy_mirror'||row.address!==owner||row.nonce!==71||row.state!=='mined'||row.status!==1||row.valueWei!=='0'||row.transactionHash!==hash)throw Error('Only exact finalized mirror append allowed');
  const {tx,receipt,block}=proof;if(!tx||!receipt||!block||tx.hash!==hash||tx.from!==owner||tx.to!==null||tx.nonce!==71||BigInt(tx.chainId)!==11155111n||BigInt(tx.value)!==0n||receipt.hash!==hash||receipt.from!==owner||receipt.to!==null||receipt.status!==1||String(receipt.blockNumber)!==String(row.blockNumber)||block.number!==receipt.blockNumber||block.hash!==receipt.blockHash||!block.transactions.includes(hash)||BigInt(receipt.gasUsed)*BigInt(receipt.gasPrice)!==BigInt(row.actualWei)||BigInt(receipt.gasUsed)>BigInt(row.gasLimit))throw Error('Canonical mirror receipt/fee proof mismatch');
  return true;
}
export async function proposeCandidateRevision({candidateFile,stagedEvidenceFile,revisionSourceReviewFile,rpcUrl='https://ethereum-sepolia-rpc.publicnode.com'}){
  const originalBytes=fs.readFileSync(candidateFile),original=json(candidateFile),stateDir=path.dirname(candidateFile),budgetFile=path.join(stateDir,'budget.json'),budgetBytes=fs.readFileSync(budgetFile),state=JSON.parse(budgetBytes),staged=json(stagedEvidenceFile);
  if(original.version!==2||original.executionApproved!==false||state.version!==2)throw Error('Exact v2 historical candidate required');const rows=state.chains[11155111].records,unchanged=sha(JSON.stringify(rows))===original.authorityPlan.initialRecordsSha256;if(!unchanged&&(rows.length!==58||original.authorityPlan.initialRecordCount!==57||sha(JSON.stringify(rows.slice(0,57)))!==original.authorityPlan.initialRecordsSha256))throw Error('Exact unchanged prefix required');
  const manifestPath=new URL('../../deployments/ens-live-directory.json',import.meta.url),manifestBytes=fs.readFileSync(manifestPath),manifest=JSON.parse(manifestBytes);if(sha(manifestBytes)!==original.manifestSha256)throw Error('Canonical manifest drift');
  const provider=new ethers.JsonRpcProvider(rpcUrl);try{
    let mirrorAppendProof=null;if(BigInt(await provider.send('eth_chainId',[]))!==11155111n)throw Error('Testnet chain required');if(!unchanged){const hash='0x07b081c84fd696ade8756ecf5ca8b87d57854f3760d5a13137d52e90b1986e88',tx=await provider.getTransaction(hash),receipt=await provider.getTransactionReceipt(hash),block=receipt?await provider.getBlock(receipt.blockNumber):null;validateRecognizedMirrorAppend(original,rows,{tx,receipt,block});mirrorAppendProof={tx:tx.toJSON(),receipt:receipt.toJSON(),block:block.toJSON()};}const block=await provider.getBlock('latest'),fees=await provider.getFeeData();
    if(!staged.pass||staged.baseFeeOverride||BigInt(staged.forkBaseFeePerGas)<=0n||block.number-staged.forkBlock<0||block.number-staged.forkBlock>20||staged.operations.length!==12)throw Error('Fresh actual staged evidence required');
    const stageBlock=await provider.getBlock(staged.forkBlock);if(stageBlock.hash!==staged.forkBlockHash)throw Error('Staged canonical block drift');
    if(fees.maxFeePerGas===null||fees.maxPriorityFeePerGas===null)throw Error('Actual fees required');const maxFee=fees.maxFeePerGas*2n,priority=fees.maxPriorityFeePerGas,client=createResolutionClient(rpcUrl);
    const authority=await inspectAuthority(client,manifest.root,manifest.owner,{address:original.authority.registry,abi:json(new URL('../vendor/ETHRegistry.json',import.meta.url)).abi});if(!authority.authorized||authority.rootResolver!==original.authority.rootResolver||authority.subregistry!==original.authority.subregistry)throw Error('Root authority drift');await requireOwnerRoles(provider,canonicalChildren(manifest),manifest.owner,ethers.toQuantity(block.number));
    const balances=[],versions=[],startingNonces={};for(const actor of [manifest.owner,...original.agentAddresses]){const latest=await provider.getTransactionCount(actor,'latest'),pending=await provider.getTransactionCount(actor,'pending');if(latest!==pending)throw Error('Ambiguous actor nonce');if(!unchanged&&actor===manifest.owner)validateMirrorRecoveryNonce(latest,pending);startingNonces[actor]=latest;}
    for(const [i,m]of original.models.entries()){if(await provider.getCode(m.agent,'pending')!=='0x')throw Error('Agent not EOA');balances.push(await provider.getBalance(m.agent,'pending'));const r=await readRecord(client,m.name,'text','version',BigInt(block.number));if(r.value!==original.canonicalVersions[i]||ethers.getAddress(r.resolver)!==m.resolver)throw Error('Canonical version drift');versions.push(r.value);}
    let exact=exactOperations(manifest,original.agentAddresses,versions,balances,maxFee,priority);const gas=staged.operations.map((s,i)=>{if(s.model!==exact.operations[i].model||s.phase!==exact.operations[i].phase||s.status!==1)throw Error('Staged operation mismatch');return exact.operations[i].phase==='fund'?'21000':String((BigInt(s.estimateGas)*120n+99n)/100n+10000n);});exact=applyStagedGas(exact,balances,gas,String(block.gasLimit));
    const plan=authorityEnvelopePlan(exact,state,startingNonces,String(block.gasLimit)),sources=await authoritySourceManifest('ens-eac-authority');if(!revisionSourceReviewFile)throw Error('Independent active revision source review required');const sourceReviewBytes=fs.readFileSync(revisionSourceReviewFile),sourceReview=JSON.parse(sourceReviewBytes);const active=bindRevisionSources(original,sources,sourceReview,sha(sourceReviewBytes));const fresh={...active,...exact,originalFencePrefix:rows.slice(0,57),originalFencePrefixSha256:sha(JSON.stringify(rows.slice(0,57))),initialSepoliaPrefix:rows,mirrorAppendProof,preparedAt:new Date().toISOString(),previousCandidateSha256:sha(originalBytes),budgetSha256:sha(budgetBytes),authority,blockNumber:String(block.number),startingNonces,agentBalancesWei:balances.map(String),observedFees:{maxFeePerGas:String(fees.maxFeePerGas),maxPriorityFeePerGas:String(priority)},authorityPlan:plan,stagedEvidenceSha256:sha(fs.readFileSync(stagedEvidenceFile)),revisionSourceHashes:sources};
    const liability=exact.operations.filter(o=>o.from===manifest.owner).reduce((s,o)=>s+BigInt(o.gasLimit)*maxFee+BigInt(o.valueWei),0n);if(await provider.getBalance(manifest.owner,'pending')<liability)throw Error('Owner insolvent');
    if(sha(fs.readFileSync(budgetFile))!==sha(budgetBytes)||sha(fs.readFileSync(candidateFile))!==sha(originalBytes))throw Error('Evidence changed during read-only proposal');
    const proposal={version:1,mode:'ens-eac-readonly-revision-proposal',candidateFile: path.resolve(candidateFile),candidate:fresh,candidateSha256:sha(serialize(fresh)),previousCandidateSha256:sha(originalBytes),currentBudgetSha256:sha(budgetBytes),authoritySourceHashes:sources,protocol:{chainId:11155111,network:'testnet',gasLimit:String(block.gasLimit),observedAt:new Date().toISOString(),blockNumber:block.number,blockHash:block.hash},projection:missionBudget(state,exact.operations.reduce((s,o)=>s+BigInt(o.worstCaseFeeWei),0n),exact.operations.reduce((s,o)=>s+BigInt(o.valueWei),0n))};return {...proposal,proposalSha256:sha(serialize(proposal))};
  }finally{provider.destroy();}
}
export function writeCandidateRevision({proposal,reviewFile,outputFile}){
  const review=json(reviewFile),withoutHash={...proposal};delete withoutHash.proposalSha256;if(review.verdict!=='PASS'||review.reviewerModel!=='fable'||review.scope!=='ens-eac-exact-candidate-revision'||review.proposalSha256!==sha(serialize(withoutHash))||review.sourceSha256?.['ens/scripts/prepare-exact-live-eac.mjs']!==sha(fs.readFileSync(new URL(import.meta.url))))throw Error('Exact independent revision/source review required');
  const dir=path.dirname(proposal.candidateFile);if(path.dirname(path.resolve(outputFile))!==dir||path.basename(outputFile)!=='ens-eac-candidate-revision-1.json'||fs.existsSync(outputFile))throw Error('Only new exclusive candidate revision allowed');if(sha(fs.readFileSync(proposal.candidateFile))!==proposal.previousCandidateSha256||sha(fs.readFileSync(path.join(dir,'budget.json')))!==proposal.currentBudgetSha256)throw Error('Financial evidence drift; refresh proposal');
  const bytes=serialize(proposal.candidate);if(sha(bytes)!==proposal.candidateSha256)throw Error('Candidate proposal identity');const fd=fs.openSync(outputFile,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}return {candidateFile:outputFile,candidateSha256:sha(bytes),requiresSeparateAuthorityPlan:true};
}
export async function finalizeRevisionAuthorityPlan({candidateFile,protocolFile,reviewFile,outputFile,finalize=false}){
  const dir=path.dirname(candidateFile);if(path.basename(candidateFile)!=='ens-eac-candidate-revision-1.json'||path.resolve(outputFile)!==path.join(dir,'ens-eac-authority-plan-revision-1.json'))throw Error('Fixed revision-1 files required');
  const candidateBytes=fs.readFileSync(candidateFile),candidate=JSON.parse(candidateBytes),protocolBytes=fs.readFileSync(protocolFile),protocol=JSON.parse(protocolBytes),review=json(reviewFile),budgetBytes=fs.readFileSync(path.join(dir,'budget.json'));
  if(review.verdict!=='PASS'||review.reviewerModel!=='fable'||review.scope!=='ens-eac-revision-1-authority-finalization'||review.candidateSha256!==sha(candidateBytes)||review.protocolSha256!==sha(protocolBytes)||review.currentBudgetSha256!==sha(budgetBytes)||candidate.budgetSha256!==sha(budgetBytes)||review.sourceSha256?.['ens/scripts/prepare-exact-live-eac.mjs']!==sha(fs.readFileSync(new URL(import.meta.url))))throw Error('Exact revision-1 finalization source/evidence gate');
  validateProtocol(protocol,candidate.authorityPlan.protocolGasLimit);const plan=structuredClone(candidate.authorityPlan);plan.lane='ens-eac-authority';plan.sourceSha256=await authoritySourceManifest(plan.lane);if(JSON.stringify(plan.sourceSha256)!==JSON.stringify(review.authoritySourceSha256))throw Error('Fixed authority source manifest drift');plan.protocolEvidenceFile=path.basename(protocolFile);plan.protocolEvidenceSha256=sha(protocolBytes);plan.evidenceSha256={'budget.json':sha(budgetBytes),'ens-eac-candidate-revision-1.json':sha(candidateBytes),[plan.protocolEvidenceFile]:sha(protocolBytes)};
  if(finalize){if(fs.existsSync(outputFile))throw Error('Existing revision-1 authority plan retained');const fd=fs.openSync(outputFile,'wx',0o600);try{fs.writeFileSync(fd,serialize(plan));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}return {finalized:finalize,authorityPlanSha256:sha(JSON.stringify(plan)),plan};
}
export function assertSourceOnlyIdentity(previous,next){for(const key of ['operations','checks','startingNonces','canonicalVersions','agentAddresses','agentBalancesWei'])if(JSON.stringify(previous[key])!==JSON.stringify(next[key]))throw Error(`Source-only clone changed ${key}`);if(previous.authorityPlan&&JSON.stringify(previous.authorityPlan.authorityOperations)!==JSON.stringify(next.authorityPlan.authorityOperations))throw Error('Source-only authority envelopes changed');}
export async function cloneSourceOnlyRevision2({stateDir,activeSourceReviewFile,exactReviewFile,write=false,rpcUrl='https://ethereum-sepolia-rpc.publicnode.com'}){
  const oldFile=path.join(stateDir,'ens-eac-candidate-revision-1.json'),oldBytes=fs.readFileSync(oldFile),old=JSON.parse(oldBytes),activeBytes=fs.readFileSync(activeSourceReviewFile),active=JSON.parse(activeBytes),pins=await authoritySourceManifest('ens-eac-authority');
  const next=bindRevisionSources(old,pins,active,sha(activeBytes));next.previousCandidateSha256=sha(oldBytes);next.sourceOnlyRevision=2;assertSourceOnlyIdentity(old,next);
  const candidateBytes=serialize(next),candidateHash=sha(candidateBytes),plan=structuredClone(next.authorityPlan);plan.lane='ens-eac-authority';plan.sourceSha256=pins;plan.protocolEvidenceFile='ens-protocol-evidence.json';const protocolBytes=fs.readFileSync(path.join(stateDir,plan.protocolEvidenceFile));validateProtocol(JSON.parse(protocolBytes),plan.protocolGasLimit);
  const budgetBytes=fs.readFileSync(path.join(stateDir,'budget.json'));if(sha(budgetBytes)!==next.budgetSha256)throw Error('Financial accounting changed; source-only clone prohibited');plan.protocolEvidenceSha256=sha(protocolBytes);plan.evidenceSha256={'budget.json':sha(budgetBytes),'ens-eac-candidate-revision-2.json':candidateHash,[plan.protocolEvidenceFile]:sha(protocolBytes)};
  const provider=new ethers.JsonRpcProvider(rpcUrl);try{if(BigInt(await provider.send('eth_chainId',[]))!==11155111n)throw Error('Sepolia required');for(const actor of [next.authority.owner,...next.agentAddresses])for(const tag of ['latest','pending'])if(await provider.getTransactionCount(actor,tag)!==next.startingNonces[actor])throw Error('Nonce changed; source-only clone prohibited');const pending=await provider.getBlock('pending'),fees=await provider.getFeeData();if(pending.baseFeePerGas+BigInt(next.operations[0].maxPriorityFeePerGas)>BigInt(next.operations[0].maxFeePerGas)||fees.maxFeePerGas>BigInt(next.operations[0].maxFeePerGas))throw Error('Fee no longer eligible; source-only clone prohibited');const liability=next.operations.filter(o=>o.from===next.authority.owner).reduce((s,o)=>s+BigInt(o.gasLimit)*BigInt(o.maxFeePerGas)+BigInt(o.valueWei),0n);if(await provider.getBalance(next.authority.owner,'pending')<liability)throw Error('Owner balance no longer eligible');}finally{provider.destroy();}
  const planHash=sha(JSON.stringify(plan));if(write){const review=json(exactReviewFile);if(review.verdict!=='PASS'||review.reviewerModel!=='fable'||review.scope!=='ens-eac-source-only-revision-2'||review.previousCandidateSha256!==sha(oldBytes)||review.candidateSha256!==candidateHash||review.authorityPlanSha256!==planHash||review.sourceReviewSha256!==sha(activeBytes))throw Error('Exact independent source-only clone gate required');const candidateFile=path.join(stateDir,'ens-eac-candidate-revision-2.json'),planFile=path.join(stateDir,'ens-eac-authority-plan-revision-2.json');if(fs.existsSync(candidateFile)||fs.existsSync(planFile))throw Error('Revision-2 output exists; inspect without overwrite');for(const[file,bytes]of [[candidateFile,candidateBytes],[planFile,serialize(plan)]]){const fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}}
  return {written:write,candidateSha256:candidateHash,authorityPlanSha256:planHash,previousCandidateSha256:sha(oldBytes),sourceReviewSha256:sha(activeBytes),candidate:next,plan};
}
export async function prepareExact({sourceReviewFile,rpcUrl='https://ethereum-sepolia-rpc.publicnode.com',stagedEvidenceFile}={}){
  const files=['ens/scripts/prepare-exact-live-eac.mjs','ens/test/prepare-exact-live-eac.test.mjs','ens/scripts/prepare-live-eac.mjs','ens/src/publish.mjs','ens/src/resolve.mjs','ens/src/infrastructure.mjs','ens/vendor/ETHRegistry.json','uniswap/deploy/live-demo.mjs'];
  const sourceHashes=Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(path.join(ROOT,f)))]));
  const review=json(sourceReviewFile);if(review.reviewerModel!=='fable'||review.verdict!=='PASS'||review.scope!=='ens-eac-preparation-source'||Object.entries(sourceHashes).some(([f,h])=>review.sourceHashes?.[f]!==h))throw Error('Independent Fable source PASS with exact hashes required');
  for(const f of ['.state/ens-model-agents/probe','.state/live-demo/ens-eac-candidate.json'])execFileSync('git',['-C',ROOT,'check-ignore','--quiet',f]);
  secureDirectory(path.join(ROOT,'.state'));secureDirectory(path.join(ROOT,'.state/live-demo'));
  const candidateFile=path.join(ROOT,'.state/live-demo/ens-eac-candidate-v2.json');if(fs.existsSync(candidateFile))throw Error('Existing candidate retained; review/reconciliation required');
  const manifestPath=path.join(ROOT,'deployments/ens-live-directory.json'),budgetPath=path.join(ROOT,'.state/live-demo/budget.json');
  const manifestBytes=fs.readFileSync(manifestPath),budgetBytes=fs.readFileSync(budgetPath),manifest=JSON.parse(manifestBytes),budgetState=JSON.parse(budgetBytes);
  if(budgetState.version!==2||budgetState.chains[11155111]?.authority?.mode!=='reviewed_plan_balance')throw Error('Reviewed migration required before fresh preparation');
  const protocolPath=path.join(ROOT,'.state/live-demo/ens-protocol-evidence.json'),protocolEvidence=json(protocolPath);if(protocolEvidence.chainId!==11155111||protocolEvidence.network!=='testnet'||!Number.isFinite(Date.parse(protocolEvidence.observedAt))||Date.now()-Date.parse(protocolEvidence.observedAt)>3600000)throw Error('Fresh protocol evidence required before keys');
  if(!stagedEvidenceFile)throw Error('Reviewed latest staged gas evidence required');const staged=json(stagedEvidenceFile);if(review.stagedEvidenceSha256!==sha(fs.readFileSync(stagedEvidenceFile)))throw Error('Staged evidence review hash');
  const provider=new ethers.JsonRpcProvider(rpcUrl);try{
    if(BigInt(await provider.send('eth_chainId',[]))!==11155111n)throw Error('Wrong RPC chain');
    const client=createResolutionClient(rpcUrl),registry=json(path.join(ROOT,'ens/vendor/ETHRegistry.json'));
    const authority=await inspectAuthority(client,manifest.root,manifest.owner,{address:'0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4',abi:registry.abi});
    if(!authority.authorized||ethers.getAddress(authority.rootResolver)!==ethers.getAddress(manifest.rootResolver)||ethers.getAddress(authority.subregistry)!==ethers.getAddress(manifest.subregistry))throw Error('Live owner/topology check failed');
    const blockNumber=BigInt(authority.blockNumber),blockTag=ethers.toQuantity(blockNumber);
    const children=canonicalChildren(manifest);
    await requireOwnerRoles(provider,children,manifest.owner,blockTag);
    const keys=modelKeys(path.join(ROOT,'.state/ens-model-agents')),agents=keys.map(k=>k.address);
    const snapshots=[],versions=[],balances=[];
    for(const [i,m] of children.entries()){
      const code=await provider.send('eth_getCode',[m.resolver,blockTag]);if(code==='0x')throw Error('Missing dedicated resolver code');
      const records=[];for(const key of ['version','model-hash','schema','input-schema','output-schema','class','payment-preference']){const r=await readRecord(client,m.name,'text',key,blockNumber);if(ethers.getAddress(r.resolver)!==ethers.getAddress(m.resolver))throw Error('UR dedicated resolver mismatch');records.push(r);}
      const v=records.find(r=>r.key==='version').value;const canonical=manifest.universalResolution.models.find(x=>x.name===m.name).records.find(r=>r.key==='version').value;if(v!==canonical||!v)throw Error('Published expected version drift');versions.push(v);
      const roles=[];for(const resolver of [manifest.rootResolver,...manifest.children.map(m=>m.resolver)])for(const resource of [0n,BigInt(ethers.keccak256(ethers.toUtf8Bytes('version'))) ]){const raw=await provider.send('eth_call',[{to:resolver,data:ABI.encodeFunctionData('roles',[resource,agents[i]])},blockTag]);const bitmap=ABI.decodeFunctionResult('roles',raw)[0];if(bitmap!==0n)throw Error('Agent already has resolver roles; reconciliation required');roles.push({resolver,resource:String(resource),bitmap:String(bitmap)});}
      balances.push(BigInt(await provider.send('eth_getBalance',[agents[i],blockTag])));snapshots.push({name:m.name,resolver:m.resolver,codeHash:ethers.keccak256(code),records,roles});
    }
    const feeData=await provider.getFeeData();if(feeData.maxFeePerGas===null||feeData.maxPriorityFeePerGas===null)throw Error('Fees unavailable');
    const maxFeePerGas=feeData.maxFeePerGas*2n,maxPriorityFeePerGas=feeData.maxPriorityFeePerGas;
    let exact=exactOperations(manifest,agents,versions,balances,maxFeePerGas,maxPriorityFeePerGas);
    const latest=await provider.getBlock('latest');if(!staged.pass||staged.baseFeeOverride||BigInt(staged.forkBaseFeePerGas)<=0n||latest.number-staged.forkBlock>20||staged.operations.length!==12)throw Error('Latest nonzero staged evidence required');
    const gas=staged.operations.map((s,i)=>{const o=exact.operations[i];if(s.phase!==o.phase||s.model!==o.model||s.status!==1)throw Error('Staged operation identity');return o.phase==='fund'?'21000':String((BigInt(s.estimateGas)*120n+99n)/100n+10000n);});exact=applyStagedGas(exact,balances,gas,String(latest.gasLimit));
    const startingNonces={};for(const actor of [manifest.owner,...agents]){const a=await provider.getTransactionCount(actor,'latest'),b=await provider.getTransactionCount(actor,'pending');if(a!==b)throw Error('Ambiguous actor nonce');startingNonces[actor]=a;}
    const authorityPlan=authorityEnvelopePlan(exact,budgetState,startingNonces,String(latest.gasLimit));
    const rootBaseline=[];for(const key of ['agent-context','task','kind','version','model-hash','schema','input-schema','output-schema','class','payment-preference']){const r=await readRecord(client,manifest.root,'text',key,blockNumber);rootBaseline.push({name:r.name,kind:r.kind,key:r.key,value:r.value,resolver:r.resolver});}
    const fees=exact.operations.reduce((n,o)=>n+BigInt(o.worstCaseFeeWei),0n),funding=exact.operations.reduce((n,o)=>n+BigInt(o.valueWei),0n);
    const mission=missionBudget(budgetState,fees,funding);
    if(sha(fs.readFileSync(budgetPath))!==sha(budgetBytes)||sha(fs.readFileSync(manifestPath))!==sha(manifestBytes))throw Error('Budget/manifest changed during preparation');
    validateProtocol(protocolEvidence,authorityPlan.protocolGasLimit);const pinnedAuthoritySources=await authoritySourceManifest('ens-eac-authority');
    const authorityFile=path.join(ROOT,'.state/live-demo/ens-eac-authority-plan-v2.json');if(fs.existsSync(authorityFile))throw Error('Existing authority plan retained');
    const candidate={version:2,evidenceDomain:{kind:'PRODUCTION',contextId:sha(JSON.stringify({chainId:11155111,owner:manifest.owner,agents,sourceHashes}))},authorityPlan,startingNonces,rootBaseline,stagedEvidenceSha256:sha(fs.readFileSync(stagedEvidenceFile)),mode:'exact-live-eac-candidate',preparedAt:new Date().toISOString(),chainId:11155111,broadcast:false,executionApproved:false,sourceReview:{verdict:'PASS',sha256:sha(fs.readFileSync(sourceReviewFile))},sourceHashes,manifestSha256:sha(manifestBytes),budgetSha256:sha(budgetBytes),authority,blockNumber:String(blockNumber),snapshots,agentAddresses:agents,keyFiles:keys.map(k=>path.relative(ROOT,k.file)),agentBalancesWei:balances.map(String),observedFees:{maxFeePerGas:String(feeData.maxFeePerGas),maxPriorityFeePerGas:String(feeData.maxPriorityFeePerGas)},...exact,wholeMissionBudget:mission,operationCount:exact.operations.length,negativeEvidence:'PENDING: only run after real mined grant/revoke; pregrant roles are readiness not isolation proof',executionInstructions:['Fresh independent Fable exact-candidate PASS + existing execution review gate before funding or setters.','Reviewed ENS-only executor must verify all hashes, recheck UR/authority/roles/nonces/fees/budget, then use existing whole-mission durable sender with per-account nonce lanes; never reset journal.','Execute exact indexed operations including bounded funding; receipt persist before next. Run checks at afterOperation BEFORE next operation. CALL_EXCEPTION with revert bytes required; transport errors are not denial evidence.','Restore canonical version after positive-write BEFORE revoke; UR readback mandatory after restoration and final regrant.','Agent funding/write uses private model key only; root signer capability supplied externally under existing review, never read by this preparer.']};
    const bytes=serialize(candidate),candidateHash=sha(bytes);const fd=fs.openSync(candidateFile,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    const byteHash=sha(bytes);authorityPlan.lane='ens-eac-authority';authorityPlan.sourceSha256=pinnedAuthoritySources;authorityPlan.protocolEvidenceFile='ens-protocol-evidence.json';const protocolFile=path.join(ROOT,'.state/live-demo',authorityPlan.protocolEvidenceFile),protocol=json(protocolFile);if(protocol.chainId!==11155111||protocol.network!=='testnet'||String(protocol.gasLimit)!==authorityPlan.protocolGasLimit||Date.now()-Date.parse(protocol.observedAt)>3600000)throw Error('Fresh exact protocol evidence required');authorityPlan.protocolEvidenceSha256=sha(fs.readFileSync(protocolFile));authorityPlan.evidenceSha256={'budget.json':sha(budgetBytes),[authorityPlan.protocolEvidenceFile]:authorityPlan.protocolEvidenceSha256,'ens-eac-candidate-v2.json':byteHash};
    const afd=fs.openSync(authorityFile,'wx',0o600);try{fs.writeFileSync(afd,serialize(authorityPlan));}finally{fs.closeSync(afd);}
    const readiness={version:2,authorityPlanSha256:sha(JSON.stringify(authorityPlan)),authorityPlanFile:authorityFile,preparationReady:true,executionReady:false,executionApproved:false,eacExecuted:false,sourceHashes,candidateSha256:candidateHash,agentAddresses:agents,operationCount:exact.operations.length,wholeMissionBudget:mission,observedFees:candidate.observedFees,maxFeePerGas:String(maxFeePerGas),fundingByAgent:exact.operations.filter(o=>o.phase==='fund').map(o=>({agent:o.to,valueWei:o.valueWei})),blockNumber:String(blockNumber),negativeEvidence:candidate.negativeEvidence,nextEntrypoint:'Reviewed ENS-only exact-candidate executor required; existing executeCoordinatedPlan cannot fund agents and has no timed isolation checks.'};
    fs.writeFileSync(path.join(ROOT,'ens/results/eac-ready.json'),serialize(readiness));return readiness;
  }finally{provider.destroy();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]!=='--source-review'||!process.argv[3]||process.argv[4]!=='--staged-evidence'||!process.argv[5])throw Error('Usage: node ens/scripts/prepare-exact-live-eac.mjs --source-review <private-review.json> --staged-evidence <latest-fork-evidence.json>');
  try{console.log(serialize(await prepareExact({sourceReviewFile:process.argv[3],stagedEvidenceFile:process.argv[5]})));}catch{console.error('EAC preparation stopped; no broadcasts. Inspect source/budget/authority gate without printing secrets.');process.exitCode=1;}
}
