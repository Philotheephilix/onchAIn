#!/usr/bin/env node
// Inert on import. No secret loading, signer construction, automatic funding or retries.
// HIP-410: accepted transactions cannot be replaced/cancelled; monotonic Ethereum nonce
// enforcement is conditional on canonical execution, not submission or HAPI child nonce.
// Primary basis (official, not Ethereum mempool assumptions):
// https://raw.githubusercontent.com/hiero-ledger/hiero-improvement-proposals/main/HIP/hip-410.md
// SHA256 13caff976cc8e7966d85ccfb3f27d49b45745bd22d31b2c8b8ab5891141ccf3e
// https://raw.githubusercontent.com/hiero-ledger/hiero-consensus-node/51e42c3db2095235f60d9fd1e4fa6f00fc18e41f/hedera-node/hedera-smart-contract-service-impl/src/main/java/com/hedera/node/app/service/contract/impl/exec/TransactionProcessor.java
// SHA256 8fb2e1ba97617f824e4a64ac51c7064cda20e5aaa05f3fc4ebd8512cd2b34141
// Deployed-version equivalence remains an explicit review limitation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {ethers} from '../uniswap/deploy/live-demo.mjs';
import {ROOT,atomicPrivate,claimPrivate,withNonceLane,assertRawChain,durableSignedIntent} from './live-demo-coordinator.mjs';

export const LIMITS=Object.freeze({chainId:296,maxTotalWei:'60000000000000000000',maxGas:'36670',maxFeePerGas:'3700000000000',maxFenceWei:'135679000000000000',maxTopUpWei:'732327100000000000',maxAssociationWei:'6941869700000000000',unpauseWei:'161157200000000000',approvalWei:'255633000000000000'});
const PLAN_SHA='2318094f83f5023f4693b82fed49d8b722ebe0b126ade7431f9d7e3750e4e315';
const SOURCES=['docs/hedera-nonce-fence.md','scripts/hedera-nonce-fence.mjs','scripts/hedera-nonce-fence.test.mjs','scripts/live-demo-coordinator.mjs','scripts/hedera-live-lane.test.mjs','scripts/live-demo-coordinator.test.mjs','scripts/durable-transport.test.mjs','scripts/durable-sender.test.mjs','uniswap/deploy/live-demo.mjs','hedera/deploy/live-lane.mjs','hedera/deploy/config.mjs','hedera/contracts/HederaRiskExecutor.sol','hedera/contracts/ExecutorTokenAssociation.sol'];
const INPUTS=['budget.json','hedera-checkpoint.json','hedera-reconciliation.json','funding-evidence.json'];
const CP='hedera-nonce-fence-checkpoint.json';
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const serial=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v);
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const digest=x=>sha(serial(x));
const eq=(a,b,label)=>{if(String(a).toLowerCase()!==String(b).toLowerCase())throw Error(label+' drift');};
const requireThat=(ok,label)=>{if(!ok)throw Error(label);};
const positive=x=>{const n=BigInt(x);requireThat(n>0n,'positive fee/gas required');return n;};
const timestamp=x=>{requireThat(/^\d+\.\d{9}$/.test(x??''),'consensus timestamp required');return BigInt(x.replace('.',''));};
const numericAddress=id=>{requireThat(/^0\.0\.\d+$/.test(id),'numeric account required');return ethers.getAddress(ethers.zeroPadValue(ethers.toBeHex(BigInt(id.split('.')[2])),20));};
const normalize=(address,account)=>{if(String(address).toLowerCase()===numericAddress(account.account).toLowerCase())return account.evm_address;return address;};
const totals=c=>c.records.reduce((a,r)=>{if(r.state==='mined')a.spent+=BigInt(r.actualWei);else if(r.state!=='reconciled_not_submitted')a.pending+=BigInt(r.worstCaseWei);return a;},{spent:0n,pending:0n});
const file=(dir,name)=>path.join(dir,name);
function mutateBudget(stateDir,fn){const lock=file(stateDir,'budget.json.lock'),fd=fs.openSync(lock,'wx',0o600);try{const state=json(file(stateDir,'budget.json')),c=state.chains[296];eq(c.maxTotalWei,LIMITS.maxTotalWei,'budget cap');const out=fn(c,state);const t=totals(c);requireThat(t.spent>=0n&&t.pending>=0n&&t.spent+t.pending<=BigInt(LIMITS.maxTotalWei),'budget exceeded');atomicPrivate(file(stateDir,'budget.json'),state);return out;}finally{fs.closeSync(fd);fs.unlinkSync(lock);}}
function boundReview(bounds){for(const [k,v]of Object.entries(LIMITS))eq(bounds?.[k],v,'review ceiling '+k);}
function checkHistorical(snapshot,operator){const c=snapshot.chains?.[296];eq(c?.maxTotalWei,LIMITS.maxTotalWei,'budget cap');requireThat(c.records.length===8,'reviewed eight-record prefix required');const old=c.records[6];eq(old.address,operator,'old operator');requireThat(old.label==='operator:associate'&&old.nonce===0&&old.gasLimit==='1876181'&&old.valueWei==='0'&&old.worstCaseWei==='6866822460000000000'&&old.state==='reserved'&&!old.transactionHash&&!old.signedIntentHash&&!old.reconciliation&&!old.actualWei,'historical reservation drift');requireThat(c.records.every((r,i)=>i===6||(r.state==='mined'&&r.status===1)),'other unresolved record');}

export function validateIntent(tx,expected){
 const allowed=new Set(['from','to','chainId','nonce','type','value','data','gasLimit','gasPrice']);
 for(const key of Object.keys(tx))requireThat(allowed.has(key),'unauthorized intent field '+key);
 requireThat(ethers.isAddress(tx.from)&&ethers.isAddress(tx.to)&&tx.to!==ethers.ZeroAddress,'intent addresses required');
 eq(tx.from,expected.from,'intent sender');eq(tx.to,expected.to,'intent recipient');
 for(const key of ['chainId','nonce','type','value','gasLimit','gasPrice'])requireThat(tx[key]!==undefined&&BigInt(tx[key])===BigInt(expected[key]),'intent '+key+' drift');
 eq(tx.data,expected.data,'intent input');
 requireThat(Number(tx.chainId)===296&&Number(tx.type)===0&&BigInt(tx.value)===0n,'intent chain/type/value');
 requireThat(positive(tx.gasPrice)<=BigInt(LIMITS.maxFeePerGas),'fee ceiling');
 const ceiling=Number(tx.nonce)===0?BigInt(LIMITS.maxGas):1876181n;
 requireThat(positive(tx.gasLimit)<=ceiling,'gas ceiling');
 if(Number(expected.nonce)===0){eq(tx.to,tx.from,'intent self');eq(tx.data,'0x','intent empty');requireThat(BigInt(tx.gasLimit)*BigInt(tx.gasPrice)<=BigInt(LIMITS.maxFenceWei),'fence ceiling');}
 else requireThat(Number(expected.nonce)===1,'intent nonce');
 return tx;
}
function projected(tx){return Object.fromEntries(['from','to','chainId','nonce','type','value','data','gasLimit','gasPrice'].map(k=>[k,tx[k]]));}
export function readinessPlan({balanceWeibar,feePerGas,gasLimits,fenceGas}){
 const fee=positive(feePerGas),gas=positive(fenceGas);requireThat(fee<=BigInt(LIMITS.maxFeePerGas)&&gas<=BigInt(LIMITS.maxGas)&&gasLimits?.length===3,'readiness ceilings');
 const caps=[LIMITS.maxAssociationWei,LIMITS.unpauseWei,LIMITS.approvalWei],costs=gasLimits.map((g,i)=>{const n=positive(g)*fee;requireThat(n<=BigInt(caps[i]),'readiness liability ceiling');return n;});
 const required=gas*fee+costs.reduce((a,b)=>a+b,0n),balance=BigInt(balanceWeibar);requireThat(balance>=0n,'negative balance');const topUp=required>balance?required-balance:0n;requireThat(topUp<=BigInt(LIMITS.maxTopUpWei),'top-up ceiling exceeded; no automatic funding');
 return {requiredWei:String(required),topUpWei:String(topUp),associationReadyWei:String(costs.reduce((a,b)=>a+b,0n))};
}

// Receipt + Mirror canonical consensus proof. Hash normalization accepts only the
// first 32 bytes of a 48-byte Mirror block hash; no arbitrary truncation.
export function verifyCanonicalFence(evidence){return verifyCanonicalTransaction(evidence,true);}
function verifyCanonicalTransaction({rpcTx,rpcReceipt,rpcBlock,mirrorResult:m,mirrorParent,account,postNonces,expected},success,winnerInspection=false){
 if(!winnerInspection)validateIntent(projected(rpcTx),expected);else{for(const key of ['from','to','chainId','nonce','type','value','data','gasLimit','gasPrice'])eq(rpcTx[key],expected[key],'winner intent '+key);requireThat(Number(expected.chainId)===296&&Number(expected.nonce)===0&&BigInt(expected.value)===0n,'winner chain/nonce/value');}
 eq(rpcTx.hash,expected.hash,'RPC hash');requireThat(ethers.isHexString(expected.hash,32),'hash required');
 eq(rpcReceipt.hash,expected.hash,'receipt hash');eq(rpcTx.blockNumber,rpcReceipt.blockNumber,'transaction receipt height');eq(rpcTx.blockHash,rpcReceipt.blockHash,'transaction receipt block');requireThat(rpcBlock&&rpcBlock.number===rpcReceipt.blockNumber,'canonical receipt-height header required');eq(rpcBlock.hash,rpcReceipt.blockHash,'canonical header hash');eq(rpcReceipt.from,expected.from,'receipt sender');eq(rpcReceipt.to,expected.to,'receipt recipient');
 requireThat(Number(rpcReceipt.status)===(success?1:0),'failed fence receipt');
 requireThat(account?.deleted===false&&account.account===expected.accountId,'Mirror account identity');eq(account.evm_address,expected.from,'Mirror alias');
 eq(m.hash,expected.hash,'Mirror Ethereum hash');eq(normalize(m.from,account),expected.from,'Mirror sender');eq(normalize(m.to,account),expected.to,'Mirror recipient');
 requireThat(Number(m.chain_id)===296&&m.chain_id!=null&&m.nonce!=null&&Number(m.nonce)===Number(expected.nonce),'Mirror Ethereum chain/nonce');
 requireThat((success?m.result==='SUCCESS':m.result==='CONTRACT_REVERT_EXECUTED')&&BigInt(m.amount)===0n,'Mirror result/value');eq(m.function_parameters,expected.data,'Mirror input');
 eq(m.gas_used,rpcReceipt.gasUsed,'Mirror gas used');eq(m.block_number,rpcReceipt.blockNumber,'Mirror block');
 requireThat(ethers.isHexString(rpcReceipt.blockHash,32)&&(ethers.isHexString(m.block_hash,48)||ethers.isHexString(m.block_hash,32)),'block hash lengths');eq(m.block_hash.slice(0,66),rpcReceipt.blockHash,'canonical block hash');
 const consensus=timestamp(m.timestamp),parents=mirrorParent?.transactions?.filter(r=>r.nonce===0&&r.name==='ETHEREUMTRANSACTION'&&r.consensus_timestamp===m.timestamp);
 requireThat(parents?.length===1,'one canonical parent required');const parent=parents[0];requireThat(parent.result==='SUCCESS'&&typeof parent.transaction_id==='string','parent identity/result');
 const actual=BigInt(parent.charged_tx_fee)*10000000000n,gas=BigInt(rpcReceipt.gasUsed),price=BigInt(rpcReceipt.gasPrice??rpcReceipt.effectiveGasPrice);
 requireThat(gas>0n&&gas<=BigInt(expected.gasLimit)&&price>0n&&price<=BigInt(expected.gasPrice)&&actual===gas*price&&actual<=BigInt(expected.gasLimit)*BigInt(expected.gasPrice),'canonical charged fee mismatch');
 requireThat(Array.isArray(parent.transfers)&&parent.transfers.every(x=>Number.isSafeInteger(x.amount)),'economic transfers required');const debit=parent.transfers.filter(x=>x.account===account.account).reduce((s,x)=>s+BigInt(x.amount),0n);
 requireThat(debit===-BigInt(parent.charged_tx_fee)&&parent.transfers.reduce((s,x)=>s+BigInt(x.amount),0n)===0n,'economic debit mismatch');
 const next=Number(expected.nonce)+1;requireThat(postNonces.chainId===296&&postNonces.latest===next&&postNonces.pending===next&&account.ethereum_nonce===next,'same-chain monotonic nonce proof required');
 requireThat(timestamp(account.balance?.timestamp)>=consensus&&timestamp(postNonces.observedTimestamp)>=consensus,'post consensus account observation required');
 return {hash:expected.hash,consensusTimestamp:m.timestamp,parentTransactionId:parent.transaction_id,nextNonce:next,actualWei:String(actual),historicalSubmission:'unknown'};
}

export function reserveFence({stateDir,reviewedSnapshot,request,bounds}){
 boundReview(bounds);validateIntent(request,request);checkHistorical(reviewedSnapshot,request.from);
 requireThat(!fs.existsSync(file(stateDir,CP)),'existing checkpoint requires reconciliation; no retry');
 return mutateBudget(stateDir,(c,state)=>{eq(digest(state),digest(reviewedSnapshot),'budget reviewed prefix');const bound=BigInt(request.gasLimit)*BigInt(request.gasPrice),t=totals(c);requireThat(t.spent+t.pending+bound<=BigInt(LIMITS.maxTotalWei),'budget exceeded');
 const id=c.records.length;claimPrivate(file(stateDir,CP),{version:1,lane:'hedera-operator-nonce-fence',stage:'reserved',reservationId:id,initialSnapshot:reviewedSnapshot,request:JSON.parse(serial(request))});
 c.records.push({label:'operator:nonce-fence:0',address:request.from,nonce:0,gasLimit:String(request.gasLimit),valueWei:'0',worstCaseWei:String(bound),state:'reserved',historicalReservation:6});return id;});
}
export function finalizeFence({stateDir,reservationId,evidence}){
 const proof=verifyCanonicalFence(evidence);
 requireThat(proof.nextNonce===1,'nonce zero fence required');
 mutateBudget(stateDir,c=>{const entry=c.records[reservationId],old=c.records[6];requireThat(entry?.label==='operator:nonce-fence:0'&&entry.state==='submitted'&&old.state==='reserved','fence reservation state');eq(entry.transactionHash,proof.hash,'reserved hash');
 eq(entry.address,evidence.expected.from,'reservation sender');eq(entry.address,evidence.expected.to,'reservation self');eq(entry.gasLimit,evidence.expected.gasLimit,'reservation gas');requireThat(BigInt(entry.worstCaseWei)===BigInt(evidence.expected.gasLimit)*BigInt(evidence.expected.gasPrice),'reservation fee drift');
 entry.state='mined';entry.status=1;entry.actualWei=proof.actualWei;entry.canonicalProof=proof;
 old.state='fenced_superseded';old.historicalSubmission='unknown';old.feeHoldWei=old.worstCaseWei;old.fence=proof;
 });
 const cp=json(file(stateDir,CP));cp.stage='fenced';cp.proof=proof;cp.canonicalEvidence=JSON.parse(serial(evidence));atomicPrivate(file(stateDir,CP),cp);return proof;
}

function reviewGate({stateDir,reviewPath,allowCheckpoint=false,readOnlyReconciliation=false}){
 requireThat(reviewPath,'independent review required');const review=json(reviewPath);
 requireThat(review.lane==='hedera-operator-nonce-fence'&&review.verdict==='PASS'&&review.role==='independent-spec-review'&&/^Fable\b/i.test(review.reviewer??'')&&Number.isFinite(Date.parse(review.reviewedAt)),'independent Fable review required');
 requireThat(Date.now()-Date.parse(review.reviewedAt)>=0&&Date.now()-Date.parse(review.reviewedAt)<=24*60*60*1000,'fresh review required');
 boundReview(review.bounds);eq(sha(fs.readFileSync(file(ROOT,'docs/hedera-nonce-fence.md'))),PLAN_SHA,'approved plan');
 for(const name of SOURCES){
  // Diagnostic reads do not authorize the pending helper/test changes. Every
  // state-changing/send path retains the complete fresh source gate below.
  if(readOnlyReconciliation&&['scripts/hedera-nonce-fence.mjs','scripts/hedera-nonce-fence.test.mjs'].includes(name))continue;
  eq(review.sourceSha256?.[name]?.replace(/^0x/,''),sha(fs.readFileSync(file(ROOT,name))),'review source '+name);
 }
 requireThat(Array.isArray(review.allowedOperations)&&review.allowedOperations.includes('operator:nonce-fence:0'),'fence operation not reviewed');
 const cp=fs.existsSync(file(stateDir,CP))?json(file(stateDir,CP)):null;
 requireThat(!cp||allowCheckpoint,'existing checkpoint: no retry');
 for(const name of INPUTS){const bytes=fs.readFileSync(file(stateDir,name));if(name==='budget.json'&&cp){eq(review.evidenceSha256[name]?.replace(/^0x/,''),cp.initialBudgetSha256,'initial budget binding');validateOwnTransitions(json(file(stateDir,name)),cp);}else eq(review.evidenceSha256?.[name]?.replace(/^0x/,''),sha(bytes),'review evidence '+name);}
 const snapshot=cp?.initialSnapshot??json(file(stateDir,'budget.json'));
 checkHistorical(snapshot,review.roles?.operator);eq(digest(snapshot.chains[296].records[6]),review.historicalReservationSha256?.replace(/^0x/,''),'historical reservation digest');
 const t=totals(snapshot.chains[296]);requireThat(t.spent===19373731660000000000n&&t.pending===6866822460000000000n,'reviewed shared totals drift');
 const reconciliation=json(file(stateDir,'hedera-reconciliation.json')),checkpoint=json(file(stateDir,'hedera-checkpoint.json'));
 eq(digest(review.roles),digest(reconciliation.immutableRoles),'immutable reviewed roles');eq(digest(checkpoint.deployments),digest(reconciliation.deployments),'deployment reconciliation');eq(digest(review.deployments),digest(checkpoint.deployments),'review runtime pins');eq(digest(review.route),digest(checkpoint.route),'route pins');
 requireThat(review.chainId===296&&review.operatorAccountId==='0.0.11750995','review chain/account');requireThat(ethers.getAddress(review.roles.operator)!==ethers.getAddress(review.roles.agent),'distinct roles');
 return {review,checkpoint,snapshot,cp};
}
function validateOwnTransitions(state,cp){
 const initial=cp.initialSnapshot,copy=structuredClone(state);requireThat(state.chains[296].records.length>=8&&state.chains[296].records.length<=10,'unrelated budget append drift');
 for(let i=0;i<8;i++)if(i!==6)eq(digest(state.chains[296].records[i]),digest(initial.chains[296].records[i]),'budget prefix');
 const old=state.chains[296].records[6],initialOld=initial.chains[296].records[6];
 if(old.state==='fenced_superseded'){
 requireThat(cp.stage==='fenced'||cp.stage.startsWith('association'),'fence checkpoint evidence required');const p=verifyCanonicalFence(cp.canonicalEvidence);eq(digest(p),digest(old.fence),'old fence proof');eq(old.feeHoldWei,initialOld.worstCaseWei,'old fee hold');eq(old.historicalSubmission,'unknown','historical uncertainty');const restored={...old,state:'reserved'};delete restored.historicalSubmission;delete restored.feeHoldWei;delete restored.fence;eq(digest(restored),digest(initialOld),'old fields preserved');
 }else eq(digest(old),digest(initialOld),'historical record');
 copy.chains[296].records=structuredClone(initial.chains[296].records);eq(digest(copy),digest(initial),'unrelated chain/budget drift');
 const fence=state.chains[296].records[8];requireThat(fence&&cp.reservationId===8&&fence.label==='operator:nonce-fence:0'&&fence.historicalReservation===6,'own fence record required');
 for(const [key,value]of Object.entries({address:cp.request.from,nonce:0,gasLimit:cp.request.gasLimit,valueWei:'0',worstCaseWei:String(BigInt(cp.request.gasLimit)*BigInt(cp.request.gasPrice))}))eq(fence[key],value,'fence '+key);
 if(fence.state==='mined'){eq(digest(fence.canonicalProof),digest(verifyCanonicalFence(cp.canonicalEvidence)),'fence canonical evidence');eq(fence.actualWei,fence.canonicalProof.actualWei,'actual fence fee');eq(fence.transactionHash,cp.signedHash,'fence submitted hash');}
 else requireThat(['reserved','submitted'].includes(fence.state),'fence state drift');
 if(state.chains[296].records.length===10){const r=state.chains[296].records[9];requireThat(cp.association&&r.label==='operator:associate:post-fence'&&r.nonce===1,'own association record required');eq(digest(r),cp.association.recordSha256,'association record drift');}
}
async function mirror(fetchMirror,endpoint){requireThat(typeof fetchMirror==='function','injected Mirror reader required');const response=await fetchMirror(endpoint);if(response?.json){requireThat(response.ok,'Mirror lookup failed');return response.json();}requireThat(response&&typeof response==='object','Mirror evidence missing');return response;}
async function nonces(provider,address,expected){await assertRawChain(provider,296);for(const tag of ['latest','pending'])requireThat(await provider.getTransactionCount(address,tag)===expected,'nonce drift: inspect canonical winner, no adoption');}
const ABI=['function paused() view returns(bool)','function bnn() view returns(address)','function registry() view returns(address)','function policy() view returns(address)','function agent() view returns(address)','function operator() view returns(address)','function router() view returns(address)','function associateRouteTokens(bytes32)','error AssociationAlreadyDone()'];
const iface=new ethers.Interface(ABI);
async function runtimeChecks(provider,review){
 await assertRawChain(provider,296);eq(await provider.getCode(review.roles.operator),'0x','operator EOA code');
 for(const d of Object.values(review.deployments))eq(ethers.keccak256(await provider.getCode(d.address)),d.codeHash,'runtime');
 const executor=review.deployments.HederaRiskExecutor.address;
 for(const [name,value]of Object.entries(review.roles)){const raw=await provider.call({to:executor,data:iface.encodeFunctionData(name)});eq(iface.decodeFunctionResult(name,raw)[0],value,'executor '+name);}
 const paused=iface.decodeFunctionResult('paused',await provider.call({to:executor,data:iface.encodeFunctionData('paused')}))[0];requireThat(paused===true,'executor must remain paused');
}
async function accountChecks(provider,fetchMirror,review,nonce){await runtimeChecks(provider,review);const account=await mirror(fetchMirror,'/api/v1/accounts/'+review.operatorAccountId);requireThat(account.deleted===false&&account.account===review.operatorAccountId&&account.ethereum_nonce===nonce,'account Ethereum nonce/identity drift');eq(account.evm_address,review.roles.operator,'account alias');await nonces(provider,review.roles.operator,nonce);return account;}
export async function prepareNonceFence({provider,fetchMirror,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath}){
 const {review,snapshot}=reviewGate({stateDir,reviewPath});await accountChecks(provider,fetchMirror,review,0);
 const feeData=await provider.getFeeData(),fee=positive(feeData.gasPrice);requireThat(fee<=BigInt(LIMITS.maxFeePerGas),'fresh fee ceiling exceeded');
 const base={from:review.roles.operator,to:review.roles.operator,chainId:296,nonce:0,type:0,value:0n,data:'0x'};eq(await provider.call(base),'0x','self simulation');const gas=positive(await provider.estimateGas(base))*120n/100n+10000n;
 const request={...base,gasLimit:gas,gasPrice:fee};validateIntent(request,request);await nonces(provider,base.from,0);
 const balance=BigInt(await provider.getBalance(base.from,'pending'));requireThat(balance>=gas*fee,'insufficient fence balance');
 const t=totals(snapshot.chains[296]);requireThat(t.spent+t.pending+gas*fee<=BigInt(LIMITS.maxTotalWei),'budget exceeded');
 return {broadcast:false,request,reviewedSnapshot:snapshot,bounds:review.bounds,review};
}
function saveCheckpoint(stateDir,cp){atomicPrivate(file(stateDir,CP),cp);}
function updateEntry(stateDir,id,fn){return mutateBudget(stateDir,c=>{requireThat(c.records[id],'reservation missing');fn(c.records[id]);return structuredClone(c.records[id]);});}
async function signSubmit({provider,signer,stateDir,reviewPath,cp,id,request,nonce,review,association=false}){
 const prefix=association?'association_':'';
 await nonces(provider,request.from,nonce);
 const checkSigning=async()=>{await accountChecks(provider,cp.fetchMirror,review,nonce);if(association)await refreshFenceProof({provider,fetchMirror:cp.fetchMirror,review,cp});reviewGate({stateDir,reviewPath,allowCheckpoint:true});};
 const checkBroadcast=async()=>{
  await nonces(provider,request.from,nonce);await runtimeChecks(provider,review);
  if(association)await refreshFenceProof({provider,fetchMirror:cp.fetchMirror,review,cp});
  const required=BigInt(request.gasLimit)*BigInt(request.gasPrice)+(association?BigInt(LIMITS.unpauseWei)+BigInt(LIMITS.approvalWei):0n);
  requireThat(BigInt(await provider.getBalance(request.from,'pending'))>=required,'fresh ready balance insufficient');
  await assertRawChain(provider,296);
  const current=reviewGate({stateDir,reviewPath,allowCheckpoint:true});eq(digest(current.review),digest(review),'review context changed during signing');
 };
 const persist=(stage,metadata={})=>{
  cp.stage=prefix+stage;
  if(metadata.preparedIntentHash){if(association)cp.association.preparedIntentHash=metadata.preparedIntentHash;else cp.preparedIntentHash=metadata.preparedIntentHash;}
  if(metadata.signedIntentHash){if(association)cp.association.signedHash=metadata.signedIntentHash;else cp.signedHash=metadata.signedIntentHash;}
  saveCheckpoint(stateDir,cp);
  const record=updateEntry(stateDir,id,r=>{r.sendStage=stage;Object.assign(r,metadata);if(stage==='signed'||stage==='broadcast_attempted')r.state='submitted';});
  if(association){cp.association.recordSha256=digest(record);saveCheckpoint(stateDir,cp);}
 };
 let result;try{result=await durableSignedIntent({provider,signer,stateDir,expected:request,address:ethers.getAddress(request.from),persist,checkBeforeSigning:checkSigning,checkBeforeBroadcast:checkBroadcast});}
 catch{if(cp.stage===prefix+'broadcast_attempted'){cp.stage=prefix+'unknown_send_outcome';saveCheckpoint(stateDir,cp);}throw Error('durable send stopped; retained reservation, no retry');}
 const signedHash=association?cp.association.signedHash:cp.signedHash;
 eq(result.hash,signedHash,'submitted signed hash');cp.stage=prefix+'submitted';saveCheckpoint(stateDir,cp);return signedHash;
}
 async function canonicalEvidence({provider,fetchMirror,review,hash,request}){
 await assertRawChain(provider,296);
 const rpcTx=await provider.getTransaction(hash),rpcReceipt=await provider.getTransactionReceipt(hash);requireThat(rpcTx&&rpcReceipt,'receipt unavailable; no retry');
 const rpcBlock=await provider.getBlock(rpcReceipt.blockNumber);requireThat(rpcBlock,'canonical receipt-height block unavailable');
 const mirrorResult=await mirror(fetchMirror,'/api/v1/contracts/results/'+hash),mirrorParent=await mirror(fetchMirror,'/api/v1/transactions?timestamp='+mirrorResult.timestamp);
 const account=await mirror(fetchMirror,'/api/v1/accounts/'+review.operatorAccountId);
 const block=await provider.getBlock('latest');
 return {rpcTx:projectedWithHash(rpcTx),rpcBlock:{number:rpcBlock.number,hash:rpcBlock.hash},rpcReceipt:receiptProjection(rpcReceipt),mirrorResult,mirrorParent,account,postNonces:{chainId:296,latest:await provider.getTransactionCount(request.from,'latest'),pending:await provider.getTransactionCount(request.from,'pending'),observedTimestamp:String(block.timestamp)+'.000000000'},expected:{...request,hash,accountId:review.operatorAccountId}};
}
function projectedWithHash(tx){return {...projected(tx),hash:tx.hash,blockNumber:tx.blockNumber,blockHash:tx.blockHash};}
async function refreshFenceProof({provider,fetchMirror,review,cp}){
 const evidence=await canonicalEvidence({provider,fetchMirror,review,hash:cp.signedHash,request:cp.request});
 const proof=verifyCanonicalFence(evidence);eq(digest(proof),digest(cp.proof),'fresh canonical fence proof');
 eq(evidence.rpcReceipt.blockHash,cp.canonicalEvidence.rpcReceipt.blockHash,'stored fence canonical block');eq(evidence.rpcReceipt.blockNumber,cp.canonicalEvidence.rpcReceipt.blockNumber,'stored fence height');return proof;
}
function receiptProjection(r){return Object.fromEntries(['hash','from','to','status','gasUsed','gasPrice','effectiveGasPrice','blockNumber','blockHash'].filter(k=>r[k]!==undefined).map(k=>[k,r[k]]));}
// Read-only winner inspection. Incoming funding and HAPI child-record nonce are never winners.
export async function inspectNonceZeroWinner({provider,fetchMirror,review}){
 const list=await mirror(fetchMirror,'/api/v1/contracts/results?from='+review.operatorAccountId+'&order=asc');requireThat(!list.links?.next,'winner pagination incomplete; stop');
 const results=list.results?.filter(r=>r.nonce!=null&&Number(r.nonce)===0&&Number(r.chain_id)===296);requireThat(results?.length===1,'canonical nonce-zero winner unknown');
 const winner=results[0],tx=await provider.getTransaction(winner.hash),receipt=await provider.getTransactionReceipt(winner.hash),account=await mirror(fetchMirror,'/api/v1/accounts/'+review.operatorAccountId);
 requireThat(tx&&receipt&&Number(tx.chainId)===296&&tx.nonce===0,'winner receipt identity');eq(tx.hash,winner.hash,'winner hash');eq(tx.from,review.roles.operator,'winner sender');eq(normalize(winner.from,account),tx.from,'winner Mirror sender');
 eq(tx.to,review.deployments.HederaRiskExecutor.address,'known winner target');eq(tx.data,iface.encodeFunctionData('associateRouteTokens',[review.route.routeId]),'known winner input');requireThat(BigInt(tx.value)===0n,'winner value');
 const evidence=await canonicalEvidence({provider,fetchMirror,review,hash:winner.hash,request:projected(tx)});
 eq(digest(receiptProjection(receipt)),digest(evidence.rpcReceipt),'winner receipt reread consistency');
 const proof=verifyCanonicalTransaction(evidence,Number(receipt.status)===1,true);
 eq(evidence.mirrorResult.hash,winner.hash,'winner listed hash');eq(evidence.mirrorResult.timestamp,winner.timestamp,'winner listed consensus timestamp');
 const parent=evidence.mirrorParent;
 await runtimeChecks(provider,review);const relationships=await mirror(fetchMirror,'/api/v1/accounts/'+review.deployments.HederaRiskExecutor.address+'/tokens');
 requireThat(!relationships.links?.next,'winner relationships incomplete');const tokens=relationships.tokens??[];
 const routeAssociated=await associationDone(provider,review);
 return {mode:'competing_old_tx_wins',sendAssociation:false,hash:tx.hash,receipt:receiptProjection(receipt),canonicalProof:proof,mirrorResult:evidence.mirrorResult,mirrorParent:parent,routeAssociated,relationships:tokens,historicalSubmission:'unknown',historicalFeeHoldWei:'6866822460000000000'};
}
function diagnosticError(label,error){const clean=value=>String(value??'').replace(/0x[0-9a-f]{64,}/gi,'[redacted hex]').slice(0,600);const cause=new Error(clean(error?.shortMessage??error?.message??error));cause.name=clean(error?.name??'Error');if(error?.code!==undefined)cause.code=clean(error.code);if(ethers.isHexString(error?.data,4))cause.data=error.data;return new Error(label,{cause});}
async function associationDone(provider,review){try{await provider.call({from:review.roles.operator,to:review.deployments.HederaRiskExecutor.address,data:iface.encodeFunctionData('associateRouteTokens',[review.route.routeId])});return false;}catch(e){if(e.data===iface.getError('AssociationAlreadyDone').selector)return true;throw diagnosticError('association state unknown',e);}}
export async function executeNonceFence(options){
 const {provider,signer,fetchMirror,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath}=options;
 await assertRawChain(provider,296);
 const {review}=reviewGate({stateDir,reviewPath});requireThat(signer?.provider===provider,'injected signer/provider required');eq(await signer.getAddress(),review.roles.operator,'actual operator signer');
 return withNonceLane({stateDir,chainId:296,address:ethers.getAddress(review.roles.operator)},async()=>{
 const latest=await provider.getTransactionCount(review.roles.operator,'latest'),pending=await provider.getTransactionCount(review.roles.operator,'pending');
 if(latest!==0||pending!==0){const winner=await inspectNonceZeroWinner({provider,fetchMirror,review});claimPrivate(file(stateDir,CP),{version:1,stage:'competing_old_tx_wins',winner});return winner;}
 const pre=await prepareNonceFence({provider,fetchMirror,stateDir,reviewPath});const id=reserveFence(preWithDir(pre,stateDir));const cp=json(file(stateDir,CP));cp.initialBudgetSha256=review.evidenceSha256['budget.json'].replace(/^0x/,'');cp.fetchMirror=fetchMirror;saveCheckpoint(stateDir,cp);
 try{const hash=await signSubmit({provider,signer,stateDir,reviewPath,cp,id,request:pre.request,nonce:0,review});
 const evidence=await canonicalEvidence({provider,fetchMirror,review,hash,request:pre.request});await runtimeChecks(provider,review);
 if(Number(evidence.rpcReceipt.status)===0){const proof=verifyCanonicalTransaction(evidence,false);updateEntry(stateDir,id,r=>{eq(r.transactionHash,proof.hash,'failed fence hash');r.state='mined';r.status=0;r.actualWei=proof.actualWei;r.canonicalFailure=proof;});cp.stage='failed_fence';cp.failureProof=proof;saveCheckpoint(stateDir,cp);throw Error('failed fence; no historical release');}
 return finalizeFence({stateDir,reservationId:id,evidence});
 }catch{const persisted=json(file(stateDir,CP));if(persisted.stage!=='fenced'){persisted.stopped=true;
 if((await provider.getTransactionCount(review.roles.operator,'latest'))!==0){try{persisted.winner=await inspectNonceZeroWinner({provider,fetchMirror,review});}catch{persisted.winnerInspection='unknown; canonical reconciliation required';}}
 saveCheckpoint(stateDir,persisted);}throw Error('fence stopped; canonical reconciliation required, no retry');}
 });
}
const preWithDir=(pre,stateDir)=>({...pre,stateDir});
// Existing durable submission only. Default is read-only; no signer, key loading,
// reservation, broadcast or retry. Accounting requires the full fresh source gate.
export async function reconcileNonceFence({provider,fetchMirror,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath,finalize=false}){
 const inspect=async()=>{
  const {review,cp}=reviewGate({stateDir,reviewPath,allowCheckpoint:true,readOnlyReconciliation:!finalize});
  requireThat(cp?.lane==='hedera-operator-nonce-fence'&&cp.stage==='submitted'&&cp.reservationId===8&&!cp.association,'submitted fence checkpoint required');
  requireThat(ethers.isHexString(cp.signedHash,32),'persisted signed hash required');
  const entry=json(file(stateDir,'budget.json')).chains[296].records[8];
  requireThat(entry.state==='submitted'&&entry.sendStage==='broadcast_attempted','durable submitted record required');
  eq(entry.transactionHash,cp.signedHash,'submitted hash');eq(entry.signedIntentHash,cp.signedHash,'signed record hash');eq(entry.preparedIntentHash,cp.preparedIntentHash,'prepared record hash');
  const rawPath=file(stateDir,'signed-intents/'+cp.signedHash+'.json');
  requireThat((fs.statSync(rawPath).mode&0o777)===0o600,'private signed intent permissions');
  const durable=json(rawPath),signed=ethers.Transaction.from(durable.raw);
  requireThat(signed.isSigned(),'signed intent required');validateIntent(projected(signed),cp.request);
  eq(ethers.keccak256(durable.raw),cp.signedHash,'raw hash');eq(signed.hash,cp.signedHash,'decoded signed hash');eq(durable.hash,cp.signedHash,'durable hash');eq(durable.sender,cp.request.from,'durable sender');
  eq(signed.unsignedHash,cp.preparedIntentHash,'decoded prepared hash');eq(durable.preparedIntentHash,cp.preparedIntentHash,'durable prepared hash');
  const evidence=await canonicalEvidence({provider,fetchMirror,review,hash:cp.signedHash,request:cp.request});
  const proof=verifyCanonicalFence(evidence);await runtimeChecks(provider,review);
  if(finalize){
   const current=reviewGate({stateDir,reviewPath,allowCheckpoint:true});eq(digest(current.review),digest(review),'reconciliation review changed');eq(digest(current.cp),digest(cp),'reconciliation checkpoint changed');
   return {broadcast:false,stateUpdated:true,proof:finalizeFence({stateDir,reservationId:8,evidence})};
  }
  return {broadcast:false,stateUpdated:false,proof,evidence};
 };
 if(!finalize)return inspect();
 const {review}=reviewGate({stateDir,reviewPath,allowCheckpoint:true});
 return withNonceLane({stateDir,chainId:296,address:ethers.getAddress(review.roles.operator)},inspect);
}

// Recover only the already-signed nonce-one association. Never reserves or sends.
export async function reconcilePostFenceAssociation({provider,fetchMirror,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath,finalize=false}){
 const inspect=async()=>{
  const {review,cp}=reviewGate({stateDir,reviewPath,allowCheckpoint:true,readOnlyReconciliation:!finalize});
  requireThat(review.allowedOperations.includes('operator:associate:post-fence'),'association not reviewed');
  if(finalize)requireThat(review.allowedOperations.includes('operator:associate:post-fence:finalize'),'association finalization not reviewed');
  requireThat(cp?.lane==='hedera-operator-nonce-fence'&&cp.stage==='association_submitted'&&cp.association?.reservationId===9,'submitted association checkpoint required; no retry');
  const a=cp.association,entry=json(file(stateDir,'budget.json')).chains[296].records[9];
  requireThat(entry.state==='submitted'&&entry.sendStage==='broadcast_attempted','durable submitted association required');
  requireThat(ethers.isHexString(a.signedHash,32),'association signed hash required');
  eq(entry.transactionHash,a.signedHash,'association submitted hash');eq(entry.signedIntentHash,a.signedHash,'association signed record');eq(entry.preparedIntentHash,a.preparedIntentHash,'association prepared record');eq(entry.fenceHash,cp.proof.hash,'association fence');
  const rawPath=file(stateDir,'signed-intents/'+a.signedHash+'.json');requireThat((fs.statSync(rawPath).mode&0o777)===0o600,'private signed intent permissions');
  const durable=json(rawPath),signed=ethers.Transaction.from(durable.raw);
  requireThat(signed.isSigned(),'signed association required');
  const request={from:review.roles.operator,to:review.deployments.HederaRiskExecutor.address,chainId:296,nonce:1,type:0,value:'0',data:iface.encodeFunctionData('associateRouteTokens',[review.route.routeId]),gasLimit:entry.gasLimit,gasPrice:signed.gasPrice};
  validateIntent(projected(signed),request);requireThat(BigInt(entry.worstCaseWei)===BigInt(request.gasLimit)*BigInt(request.gasPrice)&&BigInt(entry.worstCaseWei)<=BigInt(LIMITS.maxAssociationWei),'association reserved liability drift');
  eq(ethers.keccak256(durable.raw),a.signedHash,'association raw hash');eq(signed.hash,a.signedHash,'association decoded hash');eq(durable.hash,a.signedHash,'association durable hash');eq(durable.sender,request.from,'association durable sender');eq(signed.unsignedHash,a.preparedIntentHash,'association decoded prepared hash');eq(durable.preparedIntentHash,a.preparedIntentHash,'association durable prepared hash');
  const fenceTx=await provider.getTransaction(cp.signedHash),fenceReceipt=await provider.getTransactionReceipt(cp.signedHash);requireThat(fenceTx&&fenceReceipt,'fence receipt unavailable');
  validateIntent(projected(fenceTx),cp.request);eq(fenceTx.hash,cp.proof.hash,'fresh fence hash');eq(digest(receiptProjection(fenceReceipt)),digest(cp.canonicalEvidence.rpcReceipt),'fresh fence receipt');
  const fenceBlock=await provider.getBlock(fenceReceipt.blockNumber);eq(fenceBlock?.hash,cp.canonicalEvidence.rpcReceipt.blockHash,'fresh fence canonical header');
  const evidence=await canonicalEvidence({provider,fetchMirror,review,hash:a.signedHash,request}),proof=verifyCanonicalFence(evidence);
  await accountChecks(provider,fetchMirror,review,2);requireThat(await associationDone(provider,review),'association completion absent');
  const relationships=await mirror(fetchMirror,'/api/v1/accounts/'+request.to+'/tokens');requireThat(!relationships.links?.next,'association relationships incomplete');
  requireThat(review.routeTokenIds?.length===2,'two reviewed route tokens required');
  for(const [i,address]of [review.route.tokenIn,review.route.tokenOut].entries())eq(numericAddress(review.routeTokenIds[i]),address,'route token identity');
  for(const token of review.routeTokenIds)requireThat(relationships.tokens?.some(x=>x.token_id===token&&BigInt(x.balance)>=0n),'HTS relationship missing');
  if(finalize){
   const current=reviewGate({stateDir,reviewPath,allowCheckpoint:true});eq(digest(current.review),digest(review),'association review changed');eq(digest(current.cp),digest(cp),'association checkpoint changed');
   await nonces(provider,request.from,2);
   const finalized=updateEntry(stateDir,9,r=>{eq(digest(r),a.recordSha256,'association record changed');r.state='mined';r.status=1;r.actualWei=proof.actualWei;r.canonicalProof=proof;});
   cp.association.recordSha256=digest(finalized);cp.association.proof=proof;cp.association.canonicalEvidence=JSON.parse(serial(evidence));cp.association.relationships=relationships.tokens;cp.stage='association_complete_paused';saveCheckpoint(stateDir,cp);
  }
  return {broadcast:false,stateUpdated:finalize,proof,evidence,routeAssociated:true,relationships:relationships.tokens,paused:true,nextStage:'separately reviewed continuation only'};
 };
 if(!finalize)return inspect();
 const {review}=reviewGate({stateDir,reviewPath,allowCheckpoint:true});
 return withNonceLane({stateDir,chainId:296,address:ethers.getAddress(review.roles.operator)},inspect);
}

export async function executePostFenceAssociation({provider,signer,fetchMirror,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath}){
 await assertRawChain(provider,296);
 const initial=reviewGate({stateDir,reviewPath,allowCheckpoint:true});requireThat(initial.cp?.stage==='fenced'&&!initial.cp.association,'verified fence required; association one-shot');
 requireThat(initial.review.allowedOperations.includes('operator:associate:post-fence'),'association not reviewed');requireThat(signer?.provider===provider,'injected signer/provider');eq(await signer.getAddress(),initial.review.roles.operator,'operator signer');
 return withNonceLane({stateDir,chainId:296,address:ethers.getAddress(initial.review.roles.operator)},async()=>{
 const {review,cp}=reviewGate({stateDir,reviewPath,allowCheckpoint:true});await refreshFenceProof({provider,fetchMirror,review,cp});await accountChecks(provider,fetchMirror,review,1);
 requireThat(!await associationDone(provider,review),'already associated; no duplicate');
 const fee=positive((await provider.getFeeData()).gasPrice);requireThat(fee<=BigInt(LIMITS.maxFeePerGas),'fresh fee ceiling');const data=iface.encodeFunctionData('associateRouteTokens',[review.route.routeId]),base={from:review.roles.operator,to:review.deployments.HederaRiskExecutor.address,data,chainId:296,nonce:1,type:0,value:0n};
 const gas=positive(await provider.estimateGas(base))*120n/100n+10000n,request={...base,gasLimit:gas,gasPrice:fee};validateIntent(request,request);
 const bound=gas*fee;requireThat(bound<=BigInt(LIMITS.maxAssociationWei),'association liability ceiling');requireThat(BigInt(await provider.getBalance(base.from,'pending'))>=bound+BigInt(LIMITS.unpauseWei)+BigInt(LIMITS.approvalWei),'ready balance insufficient; separately reviewed deficit required');await nonces(provider,base.from,1);
 const record={label:'operator:associate:post-fence',address:base.from,nonce:1,gasLimit:String(gas),valueWei:'0',worstCaseWei:String(bound),state:'reserved',fenceHash:cp.proof.hash};
 mutateBudget(stateDir,c=>{requireThat(c.records.length===9&&c.records[6].state==='fenced_superseded'&&c.records[8].state==='mined','narrow fenced adapter state');const t=totals(c);requireThat(t.spent+t.pending+bound<=BigInt(LIMITS.maxTotalWei),'budget exceeded');cp.stage='association_reserved';cp.association={reservationId:9,recordSha256:digest(record)};saveCheckpoint(stateDir,cp);c.records.push(record);});cp.fetchMirror=fetchMirror;
 try{const hash=await signSubmit({provider,signer,stateDir,reviewPath,cp,id:9,request,nonce:1,review,association:true});const evidence=await canonicalEvidence({provider,fetchMirror,review,hash,request});const proof=verifyCanonicalFence(evidence);await accountChecks(provider,fetchMirror,review,2);requireThat(await associationDone(provider,review),'association completion absent');
 const relationships=await mirror(fetchMirror,'/api/v1/accounts/'+base.to+'/tokens');requireThat(!relationships.links?.next,'association relationships incomplete');for(const token of review.routeTokenIds)requireThat(relationships.tokens?.some(x=>x.token_id===token&&x.balance>=0),'HTS relationship missing');
 const finalized=updateEntry(stateDir,9,r=>{eq(r.transactionHash,hash,'association hash');r.state='mined';r.status=1;r.actualWei=proof.actualWei;r.canonicalProof=proof;});cp.association.recordSha256=digest(finalized);cp.association.proof=proof;cp.stage='association_complete_paused';saveCheckpoint(stateDir,cp);return {proof,paused:true,nextStage:'separately reviewed continuation only'};
 }catch(e){const stopped=json(file(stateDir,CP));stopped.stopped=true;saveCheckpoint(stateDir,stopped);throw diagnosticError('association stopped; retained liabilities, no retry',e);}
 });
}
async function cli(){
 const [mode='prepare',stateDir,reviewPath]=process.argv.slice(2);requireThat(['prepare','reconcile','reconcile-association'].includes(mode)&&stateDir&&reviewPath,'Usage: hedera-nonce-fence.mjs prepare|reconcile|reconcile-association STATE_DIR REVIEW_PATH. Reconciliation is read-only; no key-loading CLI.');
 const provider=new ethers.JsonRpcProvider('https://testnet.hashio.io/api');try{
  const options={provider,fetchMirror:endpoint=>fetch('https://testnet.mirrornode.hedera.com'+endpoint),stateDir:path.resolve(stateDir),reviewPath:path.resolve(reviewPath)};
  const result=mode==='reconcile-association'?await reconcilePostFenceAssociation(options):mode==='reconcile'?await reconcileNonceFence(options):await prepareNonceFence(options);
  console.log(serial(mode.startsWith('reconcile')?{broadcast:false,stateUpdated:false,proof:result.proof,routeAssociated:result.routeAssociated,relationships:result.relationships,paused:result.paused}:{broadcast:false,request:result.request,bounds:result.bounds}));
 }finally{provider.destroy();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(()=>{console.error('Nonce fence stopped. No automatic retry.');process.exitCode=1;});
