/**
 * ens/src/eac-execution-core.mjs — Enhanced Access Control (EAC) execution runtime.
 *
 * Implements the sealed runtime for executing ENSv2 Enhanced Access Control
 * operations on klarityy.eth's model subnames. EAC delegates per-model record
 * editing rights to each model's own agent key via grantSetterRoles (scoped to
 * a single text key with bitmap 16), allowing the agent fleet to self-register
 * and self-update without the root name owner being a bottleneck.
 *
 * The runtime validates every operation against a reviewed candidate (12
 * transactions and 30 state checks for the two canonical models:
 * risk-bnn.klarityy.eth and davinci.klarityy.eth), enforces exact from/to
 * actors, resolver addresses, gas envelopes, and nonce sequencing, and pins
 * source file SHA-256 hashes to prevent drift between review and execution.
 *
 * EAC was executed on Ethereum mainnet:
 *   Grant tx: 0x84058824b0930ca0bd47cffa2a6308b9f3f508096d6ea747787d022e84593732
 *   Revoke tx: 0x27e27c482e93bc96d2b3b2961427a26799975e740b6cc646f99a9ad86411a1e7
 */
// Internal sealed EAC runtime. Production CLI does not accept runtime/context overrides.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
import {exactOperations} from '../scripts/prepare-exact-live-eac.mjs';
import * as shared from '../../scripts/live-demo-coordinator.mjs';
const runtimes=new WeakMap();const cores=new WeakMap();
export function internalRuntime(handle){const runtime=runtimes.get(handle);need(runtime,'Unregistered runtime');return runtime;}
const digest=x=>'0x'+crypto.createHash('sha256').update(x).digest('hex');
const need=(v,m)=>{if(!v)throw Error(m);};
const productionOwner='0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305';
const productionAgents=['0x44564E7BF95F058184DFb6C44B52275B74DE04D1','0x8ed99252ba1ee93C2DcfB5dA9bFA1C57B3C28834'];
export function validateProductionEvidenceDomain(candidate){
 need(candidate.evidenceDomain?.kind==='PRODUCTION','Offline/foreign production evidence');
 const expected=digest(JSON.stringify({chainId:11155111,owner:candidate.authority.owner,agents:candidate.agentAddresses,sourceHashes:candidate.sourceHashes}));need(candidate.evidenceDomain.contextId===expected,'Production context identity');
}
export function createEacRuntime(fields){
 const required=['evidenceDomain','repositoryRoot','stateDir','chainId','owner','modelAgents','modelNames','resolvers','rootResolver','subregistry','rpcProvider','resolutionClient','clock','credentials'];
 need(Object.keys(fields).length===required.length&&required.every(k=>Object.hasOwn(fields,k)),'Exact runtime fields required');
 need(fields.chainId===11155111&&['PRODUCTION','OFFLINE_TEST_ONLY'].includes(fields.evidenceDomain.kind),'Testnet evidence domain');
 need(fields.modelNames.length===2&&fields.modelNames[0]==='risk-bnn.klarityy.eth'&&fields.modelNames[1]==='davinci.klarityy.eth','Canonical model names');
 const addresses=[fields.owner,...fields.modelAgents,fields.rootResolver,...fields.resolvers,fields.subregistry].map(ethers.getAddress);need(new Set(addresses).size===addresses.length,'Distinct runtime identities');
 if(fields.evidenceDomain.kind==='PRODUCTION'){need(fields.owner===productionOwner&&JSON.stringify(fields.modelAgents)===JSON.stringify(productionAgents),'Fixed production actors');need(path.resolve(fields.stateDir)===path.join(path.resolve(fields.repositoryRoot),'.state/live-demo'),'Fixed production state');}
 const contextId=digest(JSON.stringify({domain:fields.evidenceDomain.kind,root:path.resolve(fields.repositoryRoot),state:path.resolve(fields.stateDir),chainId:fields.chainId,addresses,names:fields.modelNames}));
 need(fields.evidenceDomain.contextId===contextId,'Runtime context digest');need(typeof fields.clock==='function'&&typeof fields.credentials==='function','Private runtime closures');
 const copy={...fields,evidenceDomain:Object.freeze({...fields.evidenceDomain}),modelAgents:Object.freeze([...fields.modelAgents]),modelNames:Object.freeze([...fields.modelNames]),resolvers:Object.freeze([...fields.resolvers])};
 const handle=Object.freeze(Object.create(null));runtimes.set(handle,Object.freeze(copy));return handle;
}
export function runtimeContextId(fields){return digest(JSON.stringify({domain:fields.evidenceDomain.kind,root:path.resolve(fields.repositoryRoot),state:path.resolve(fields.stateDir),chainId:fields.chainId,addresses:[fields.owner,...fields.modelAgents,fields.rootResolver,...fields.resolvers,fields.subregistry].map(ethers.getAddress),names:fields.modelNames}));}
function pinned(root,name){need(typeof name==='string'&&!path.isAbsolute(name)&&!name.split('/').includes('..'),'Relative evidence path');const file=path.join(root,name),s=fs.lstatSync(file);need(s.isFile()&&!s.isSymbolicLink(),'Pinned regular file');return fs.readFileSync(file);}
export function createEacCore(handle){
 const context=runtimes.get(handle);need(context,'Foreign runtime handle');
 const core=Object.freeze({
  validateExecutionBinding(reviewPath){
   const gate=JSON.parse(fs.readFileSync(reviewPath,'utf8'));need(gate.evidenceDomain?.kind===context.evidenceDomain.kind&&gate.evidenceDomain?.contextId===context.evidenceDomain.contextId,'Foreign evidence domain');
   if(context.evidenceDomain.kind==='PRODUCTION')need(gate.verdict==='PASS'&&gate.reviewerModel==='fable'&&gate.scope==='ens-eac-financial-execution'&&gate.userExecutionAuthorized===true&&!gate.fixtureOnly,'Production financial gate');
   else need(gate.fixtureOnly===true&&gate.expectedGateOutcome==='AUTHORIZED_FIXTURE'&&!['verdict','reviewer','reviewerModel','userExecutionAuthorized','financialApproved'].some(k=>Object.hasOwn(gate,k)),'Synthetic fixture cannot assert financial approval');
   const age=context.clock()-Date.parse(gate.reviewedAt);need(age>=0&&age<=86400000,'Gate freshness');
   need(Object.keys(gate.sourceHashes??{}).length>0&&Object.keys(gate.evidenceHashes??{}).length>0,'Nonempty source/evidence pins');
   for(const [name,hash]of Object.entries(gate.sourceHashes))need(digest(pinned(context.repositoryRoot,name))===hash,'Source drift');
   for(const [name,hash]of Object.entries(gate.evidenceHashes))need(digest(pinned(context.stateDir,name))===hash,'Evidence drift');
   const candidate=gate.candidate;need(candidate?.chainId===11155111&&candidate.models.length===2&&candidate.operations.length===12&&candidate.checks.length===30,'Exact candidate shape');
   const abi=new ethers.Interface(['function grantSetterRoles(bytes,address)','function revokeRoles(uint256,uint256,address)','function multicall(bytes[])','function setText(bytes,string,string)']);
   const next={...gate.startingNonces};const expected=[];
   for(const [i,o]of candidate.operations.entries()){
    const model=i<6?0:1,phase=['fund','grant','positive-write','canonical-restore','revoke','regrant'][i%6],m=candidate.models[model];need(m.name===context.modelNames[model]&&m.agent===context.modelAgents[model]&&m.resolver===context.resolvers[model]&&o.index===i&&o.label===`ens:eac:${i}`&&o.phase===phase,'Exact operation identity');
    need(o.from===(phase==='positive-write'?m.agent:context.owner)&&o.to===(phase==='fund'?m.agent:m.resolver),'Exact operation actors');
    if(phase==='fund')need(o.data==='0x'&&o.gasLimit==='21000','EOA funding');else{const parsed=abi.parseTransaction({data:o.data});if(['grant','regrant'].includes(phase)){need(parsed.name==='grantSetterRoles'&&parsed.args[1]===m.agent,'Exact grant');const inner=abi.parseTransaction({data:parsed.args[0]});need(inner.name==='setText'&&inner.args[1]==='version'&&inner.args[2]==='','Version-only grant');}else if(phase==='revoke')need(parsed.name==='revokeRoles'&&parsed.args[0]===BigInt(ethers.keccak256(ethers.toUtf8Bytes('version')))&&parsed.args[1]===16n&&parsed.args[2]===m.agent,'Exact revoke');else{need(parsed.name==='multicall'&&parsed.args[0].length===1,'Single write');const inner=abi.parseTransaction({data:parsed.args[0][0]});need(inner.name==='setText'&&inner.args[1]==='version'&&inner.args[2]===(phase==='positive-write'?`eac-live-${m.name.split('.')[0]}`:candidate.canonicalVersions[model]),'Canonical write');}}
    need(Number.isSafeInteger(next[o.from])&&BigInt(o.gasLimit)>0n&&BigInt(o.maxFeePerGas)>0n&&BigInt(o.maxPriorityFeePerGas)===2n,'Finite exact envelope');expected.push({from:o.from,to:o.to,data:o.data,value:o.valueWei,chainId:11155111,nonce:next[o.from]++,type:2,gasLimit:o.gasLimit,maxFeePerGas:o.maxFeePerGas,maxPriorityFeePerGas:o.maxPriorityFeePerGas,accessList:[]});
   }
   need(JSON.stringify(gate.envelopes)===JSON.stringify(expected),'Envelope identity');need(Array.isArray(gate.initialPrefix),'Exact prefix');
   return Object.freeze({domain:context.evidenceDomain,gateHash:digest(fs.readFileSync(reviewPath)),gate:Object.freeze(gate)});
  },
  async openExactJournal(options,reviewPath){return shared.internalOpenContextEacJournal(handle,options,reviewPath);},
  async withNonceLane(journal,fn){return shared.internalWithContextNonceLane(handle,journal,fn);},
  async verifyMutablePreflight(binding){const current=this.validateExecutionBinding(binding.reviewPath);need(current.gateHash===binding.gateHash,'Context gate changed');await shared.assertRawChain(context.rpcProvider,11155111);for(const actor of [context.owner,...context.modelAgents])need(await context.rpcProvider.getCode(actor,'pending')==='0x','Context actor must be EOA');return current;},
  async executeReviewed({reviewPath,bound,journals,sends,verifyState,runtimeHooks}){const {executeEacMission}=await import('../scripts/execute-live-eac.mjs');const credentials=context.credentials();return executeEacMission({provider:context.rpcProvider,client:context.resolutionClient,bound,stateDir:context.stateDir,journals,sends,runtimeHooks,signers:{[context.owner]:credentials.owner,...Object.fromEntries(credentials.agents.map(s=>[s.address,s]))},validateBinding:()=>{const b=this.validateExecutionBinding(reviewPath);return {reviewHash:b.gateHash};},verifyState});}
 });cores.set(core,handle);return core;
}
