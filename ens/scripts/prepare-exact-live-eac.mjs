/** Exact live EAC preparation ONLY. Import inert; no signer, broadcasts or journal open.
 * Source review precedes CLI; exact candidate review precedes financial execution.
 * Gas bounds are explicit ceilings, not fake pregrant write estimates. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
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
  const c=state.chains?.[11155111];if(state.version!==1||!c||c.maxTotalWei!==String(CAP)||!Array.isArray(c.records))throw Error('Mission budget format/cap drift');
  let spent=0n,held=0n;
  for(const r of c.records){if(r.state==='mined')spent+=nonnegative(r.actualWei);else if(r.state!=='reconciled_not_submitted'){const bound=nonnegative(r.worstCaseWei);held+=r.feeHoldWei===undefined?bound:(nonnegative(r.feeHoldWei)>bound?nonnegative(r.feeHoldWei):bound);}}
  if(feesWei<0n||fundingWei<0n)throw Error('Negative budget liability');
  const projected=spent+held+feesWei+fundingWei;if(projected>CAP)throw Error('Whole mission budget exceeded');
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
  const names=['risk-bnn.onchainai.eth','bytechat.onchainai.eth'];
  if(manifest.children.length!==2||names.some(name=>manifest.children.filter(m=>m.name===name).length!==1))throw Error('Canonical model children required');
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
  if(versions.length!==2||versions.some(v=>typeof v!=='string'||!v)||balances.length!==2||balances.some(b=>b<0n)||maxFeePerGas<=0n||maxFeePerGas>1000000000n||maxPriorityFeePerGas<0n||maxPriorityFeePerGas>maxFeePerGas)throw Error('Invalid version/funding/fee bounds');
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
export async function prepareExact({sourceReviewFile,rpcUrl='https://ethereum-sepolia-rpc.publicnode.com'}={}){
  const files=['ens/scripts/prepare-exact-live-eac.mjs','ens/test/prepare-exact-live-eac.test.mjs','ens/scripts/prepare-live-eac.mjs','ens/src/publish.mjs','ens/src/resolve.mjs','ens/src/infrastructure.mjs','ens/vendor/ETHRegistry.json','uniswap/deploy/live-demo.mjs'];
  const sourceHashes=Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(path.join(ROOT,f)))]));
  const review=json(sourceReviewFile);if(review.reviewerModel!=='fable'||review.verdict!=='PASS'||review.scope!=='ens-eac-preparation-source'||Object.entries(sourceHashes).some(([f,h])=>review.sourceHashes?.[f]!==h))throw Error('Independent Fable source PASS with exact hashes required');
  for(const f of ['.state/ens-model-agents/probe','.state/live-demo/ens-eac-candidate.json'])execFileSync('git',['-C',ROOT,'check-ignore','--quiet',f]);
  secureDirectory(path.join(ROOT,'.state'));secureDirectory(path.join(ROOT,'.state/live-demo'));
  const candidateFile=path.join(ROOT,'.state/live-demo/ens-eac-candidate.json');if(fs.existsSync(candidateFile))throw Error('Existing candidate retained; review/reconciliation required');
  const manifestPath=path.join(ROOT,'deployments/ens-live-directory.json'),budgetPath=path.join(ROOT,'.state/live-demo/budget.json');
  const manifestBytes=fs.readFileSync(manifestPath),budgetBytes=fs.readFileSync(budgetPath),manifest=JSON.parse(manifestBytes),budgetState=JSON.parse(budgetBytes);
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
    const feeData=await provider.getFeeData();if(feeData.maxFeePerGas===null||feeData.maxPriorityFeePerGas===null||feeData.maxFeePerGas>500000000n)throw Error('Fees unavailable or exceed tiny cap');
    const maxFeePerGas=feeData.maxFeePerGas*2n,maxPriorityFeePerGas=feeData.maxPriorityFeePerGas;
    const exact=exactOperations(manifest,agents,versions,balances,maxFeePerGas,maxPriorityFeePerGas);
    const fees=exact.operations.reduce((n,o)=>n+BigInt(o.worstCaseFeeWei),0n),funding=exact.operations.reduce((n,o)=>n+BigInt(o.valueWei),0n);
    const mission=missionBudget(budgetState,fees,funding);
    if(sha(fs.readFileSync(budgetPath))!==sha(budgetBytes)||sha(fs.readFileSync(manifestPath))!==sha(manifestBytes))throw Error('Budget/manifest changed during preparation');
    const candidate={version:1,mode:'exact-live-eac-candidate',preparedAt:new Date().toISOString(),chainId:11155111,broadcast:false,executionApproved:false,sourceReview:{verdict:'PASS',sha256:sha(fs.readFileSync(sourceReviewFile))},sourceHashes,manifestSha256:sha(manifestBytes),budgetSha256:sha(budgetBytes),authority,blockNumber:String(blockNumber),snapshots,agentAddresses:agents,keyFiles:keys.map(k=>path.relative(ROOT,k.file)),agentBalancesWei:balances.map(String),observedFees:{maxFeePerGas:String(feeData.maxFeePerGas),maxPriorityFeePerGas:String(feeData.maxPriorityFeePerGas)},...exact,wholeMissionBudget:mission,operationCount:exact.operations.length,negativeEvidence:'PENDING: only run after real mined grant/revoke; pregrant roles are readiness not isolation proof',executionInstructions:['Fresh independent Fable exact-candidate PASS + existing execution review gate before funding or setters.','Reviewed ENS-only executor must verify all hashes, recheck UR/authority/roles/nonces/fees/budget, then use existing whole-mission durable sender with per-account nonce lanes; never reset journal.','Execute exact indexed operations including bounded funding; receipt persist before next. Run checks at afterOperation BEFORE next operation. CALL_EXCEPTION with revert bytes required; transport errors are not denial evidence.','Restore canonical version after positive-write BEFORE revoke; UR readback mandatory after restoration and final regrant.','Agent funding/write uses private model key only; root signer capability supplied externally under existing review, never read by this preparer.']};
    const bytes=serialize(candidate),candidateHash=sha(bytes);const fd=fs.openSync(candidateFile,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    const readiness={version:1,preparationReady:true,executionReady:false,executionApproved:false,eacExecuted:false,sourceHashes,candidateSha256:candidateHash,agentAddresses:agents,operationCount:exact.operations.length,wholeMissionBudget:mission,observedFees:candidate.observedFees,maxFeePerGas:String(maxFeePerGas),fundingByAgent:exact.operations.filter(o=>o.phase==='fund').map(o=>({agent:o.to,valueWei:o.valueWei})),blockNumber:String(blockNumber),negativeEvidence:candidate.negativeEvidence,nextEntrypoint:'Reviewed ENS-only exact-candidate executor required; existing executeCoordinatedPlan cannot fund agents and has no timed isolation checks.'};
    fs.writeFileSync(path.join(ROOT,'ens/results/eac-ready.json'),serialize(readiness));return readiness;
  }finally{provider.destroy();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]!=='--source-review'||!process.argv[3])throw Error('Usage: node ens/scripts/prepare-exact-live-eac.mjs --source-review <private-fable-source-review.json>');
  try{console.log(serialize(await prepareExact({sourceReviewFile:process.argv[3]})));}catch{console.error('EAC preparation stopped; no broadcasts. Inspect source/budget/authority gate without printing secrets.');process.exitCode=1;}
}
