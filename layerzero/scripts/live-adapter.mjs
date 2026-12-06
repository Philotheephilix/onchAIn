// Inert consumer: no CLI, env loading, private keys, alternative ledger or automatic retries.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {ethers} from './ethers.mjs';
export {ethers};
export function createProvider(url){return new ethers.JsonRpcProvider(url,undefined,{batchMaxCount:1});}
export function requireSingleWireProvider(provider){if(!(provider instanceof ethers.JsonRpcProvider))throw Error('canonical single-attempt HTTP provider required; no retrying fallback');}
import {durableSignedIntent, withNonceLane, CAPS, GAS_CAPS} from '../../scripts/live-demo-coordinator.mjs';
import {rpcNativeValue} from './lib/hbar-units.mjs';
import {authoritativeLedgerSnapshot,assertLedgerBinding} from './lib/ledger-identity.mjs';
export {authoritativeLedgerSnapshot};
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const coordinatorFile=path.resolve(ROOT,'../scripts/live-demo-coordinator.mjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export const SOURCE_PINS=Object.freeze({
 'contracts/SentinelOApp.sol':'da4ba29774073a33a5817fae4709ecb5d3506e3edbd96a60508da37749473622',
 'contracts/HederaPolicySourceOApp.sol':'35f8e1d4c01d350c7a93c2b253095f33bf7a86fb4ed85f611cf7a569758344c6',
 'contracts/SepoliaPolicyMirrorOApp.sol':'b8c0b49cfb97c9812d2231f9c63314941b1aedef501cd9a3a9bc8f3e5183262a'});
function canonical(x){if(typeof x==='bigint')return JSON.stringify(String(x));if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';if(x&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';if(x===undefined)throw Error('undefined plan field');return JSON.stringify(x);}
export const planHash=p=>sha(canonical(p));
export function sourceSnapshot(){const sources={};for(const [file,pin] of Object.entries(SOURCE_PINS)){sources[file]=sha(fs.readFileSync(path.join(ROOT,file)));if(sources[file]!==pin)throw Error('reviewed production source drift '+file);}const adapterHashes={};for(const file of ['scripts/run-staged.mjs','scripts/authority-adapter.mjs','scripts/scenario.mjs','scripts/ethers.mjs','scripts/lib/ledger-identity.mjs','scripts/live-adapter.mjs','scripts/preflight.mjs','scripts/deploy-oapps.mjs','scripts/deploy-optional-gate.mjs','scripts/wire.mjs','scripts/policy-demo.mjs','scripts/lib/budget-adapter.mjs','scripts/lib/hbar-units.mjs'])adapterHashes[file]=sha(fs.readFileSync(path.join(ROOT,file)));return {sources,adapterHashes,coordinatorHash:sha(fs.readFileSync(coordinatorFile)),specHash:sha(fs.readFileSync(path.join(ROOT,'SPEC.md'))),implementationHash:sha(fs.readFileSync(path.join(ROOT,'IMPLEMENTATION.md')))};}
export function checkedOAppArtifact(name){
 if(!['HederaPolicySourceOApp','SepoliaPolicyMirrorOApp'].includes(name))throw Error('fixed reviewed OApp artifact');
 const raw=fs.readFileSync(path.join(ROOT,'build',name+'.json')),a=JSON.parse(raw);sourceSnapshot();
 const metadata=JSON.parse(a.metadata);if(a.evmVersion!=='shanghai'||metadata.settings.evmVersion!=='shanghai'||!metadata.settings.viaIR||metadata.settings.optimizer.runs!==200||!a.compiler.startsWith('0.8.30+commit.73712a01'))throw Error('artifact compiler/settings drift');
 for(const [file,s] of Object.entries(metadata.sources)){const resolved=file.startsWith('canonical/')?path.resolve(ROOT,'../models/risk-guard-bnn/contracts/src',file.slice(10)):path.resolve(ROOT,file.startsWith('contracts/')?file:'node_modules/'+file);if(ethers.keccak256(fs.readFileSync(resolved))!==s.keccak256)throw Error('artifact metadata source drift '+file);}
 for(const [file,pin] of Object.entries(SOURCE_PINS))if(a.sourceHashes[file]!==pin)throw Error('artifact reviewed source pin drift');
 const runtimeBytes=a.evm.deployedBytecode.object.length/2;if(runtimeBytes>24576||a.evm.bytecode.object.length/2>49152)throw Error('artifact EVM size limit');
 return {artifact:a,sha256:sha(raw),runtimeBytes};
}
// expectedHashes and trustedReviewers must come from the independent review handoff,
// never from a plan-generated approval flag or the review JSON itself.
export function validateReview(review,plan){
 if(!review?.files||!review.expectedHashes||!review.trustedReviewers||!review.author)throw Error('independent review files/hash/identity required');
 const digest=planHash(plan),now=Date.now();const evidence={};
 for(const scope of ['spec','implementation','financialsourcegate']){
  const file=review.files[scope],expected=review.expectedHashes[scope];if(!file||! /^[a-f0-9]{64}$/.test(expected??''))throw Error('review hash required '+scope);
  const raw=fs.readFileSync(file);if(sha(raw)!==expected)throw Error('review JSON hash mismatch '+scope);
  const e=JSON.parse(raw);if(e.testOnly||e.decision!=='PASS'||e.scope!==scope||e.planHash!==digest||e.reviewer===review.author||!review.trustedReviewers.includes(e.reviewer)||!Number.isFinite(Date.parse(e.issuedAt))||Date.parse(e.issuedAt)>now||!Number.isFinite(Date.parse(e.expiresAt))||Date.parse(e.expiresAt)<=now)throw Error('independent review identity/scope/expiry/plan mismatch '+scope);
  if(plan.sourceSnapshot&&canonical(e.sourceSnapshot)!==canonical(plan.sourceSnapshot))throw Error('review source hash mismatch');evidence[scope]=e;
 }
 return evidence;
}
export function validateOptions(options,measuredGas,payloadBytes,maxMessageSize){
 const b=ethers.getBytes(options);if(b.length!==22||ethers.hexlify(b.slice(0,6))!=='0x000301001101')throw Error('single Type3 receive option without native value required');
 const receiveGas=BigInt(ethers.hexlify(b.slice(6)));if(typeof measuredGas!=='bigint'||measuredGas<=0n||receiveGas<measuredGas)throw Error('measured destination receive gas not covered');
 if(!Number.isSafeInteger(payloadBytes)||payloadBytes<=0||payloadBytes>16384||payloadBytes>maxMessageSize)throw Error('effective message size cap exceeded');return {receiveGas};
}
export function verifyArtifactRuntime(code,a){
 const actual=ethers.getBytes(code),wanted=ethers.getBytes('0x'+a.evm.deployedBytecode.object);if(actual.length!==wanted.length)throw Error('runtime size mismatch');
 for(const refs of Object.values(a.evm.deployedBytecode.immutableReferences??{}))for(const {start,length} of refs){actual.fill(0,start,start+length);wanted.fill(0,start,start+length);}
 if(ethers.keccak256(actual)!==ethers.keccak256(wanted))throw Error('immutable-normalized artifact runtime mismatch');return true;
}
function transaction(plan){
 if(![296,11155111].includes(plan.chainId)||!Number.isSafeInteger(plan.nonce)||plan.nonce<0)throw Error('chain/nonce required');
 const type=plan.chainId===296?0:2;const gasLimit=BigInt(plan.gasLimit),value=BigInt(plan.value),fee=BigInt(plan.maxFeePerGas);
 if(gasLimit<=0n||gasLimit>GAS_CAPS[plan.chainId]||fee<=0n||value<0n)throw Error('gas/value/fee cap');
 if(plan.type!==type||!ethers.isHexString(plan.data)||!ethers.isAddress(plan.address)||plan.to!==null&&!ethers.isAddress(plan.to))throw Error('exact chain transaction type/address/data required');
 const request={chainId:plan.chainId,nonce:plan.nonce,type,gasLimit,value,data:plan.data};if(plan.to!==null)request.to=plan.to;
 if(type===0)request.gasPrice=fee;else{request.maxFeePerGas=fee;request.maxPriorityFeePerGas=BigInt(plan.maxPriorityFeePerGas);request.accessList=[];if(request.maxPriorityFeePerGas<0n||request.maxPriorityFeePerGas>fee)throw Error('priority fee cap');}
 if(plan.nativeFee!==undefined&&value!==rpcNativeValue(plan.chainId,BigInt(plan.nativeFee)))throw Error('native ABI/RPC conversion mismatch');return request;
}
export async function prepareTransaction({provider,address,chainId,label,request,gasLimit=null,expectedRevert=false,expectedNonce=null}){
 if(BigInt(await provider.send('eth_chainId',[]))!==BigInt(chainId))throw Error('wrong chain');
 address=ethers.getAddress(address);const latest=await provider.getTransactionCount(address,'latest'),pending=await provider.getTransactionCount(address,'pending');if(latest!==pending||expectedNonce!==null&&latest!==expectedNonce)throw Error('exclusive latest/pending nonce drift');
 const fee=await provider.getFeeData(),maxFeePerGas=chainId===296?fee.gasPrice:fee.maxFeePerGas;if(!maxFeePerGas)throw Error('actual fee unavailable');
 // Expected-revert operations need an independently measured explicit bound.
 if(expectedRevert&&!gasLimit)throw Error('measured expected-revert gas required');
 const gas=gasLimit??(await provider.estimateGas({...request,from:address}))*120n/100n+10000n;
 const plan={version:1,kind:'layerzero_transaction',chainId,address,label,nonce:latest,to:request.to??null,data:request.data??'0x',value:String(request.value??0n),gasLimit:String(gas),maxFeePerGas:String(maxFeePerGas),type:chainId===296?0:2,expectedRevert,sourceSnapshot:sourceSnapshot(),ledgerBinding:authoritativeLedgerSnapshot(),preparedAt:new Date().toISOString()};
 if(chainId===11155111)plan.maxPriorityFeePerGas=String(fee.maxPriorityFeePerGas??0n);
 const tx=transaction(plan);plan.worstCaseWei=String(tx.gasLimit*maxFeePerGas+tx.value);if(BigInt(await provider.getBalance(address,'pending'))<BigInt(plan.worstCaseWei))throw Error('actual balance below reserved liability');return plan;
}
export async function executeTransaction({provider,signer,journal,plan,review,verifyState}){
 validateReview(review,plan);requireSingleWireProvider(provider);assertLedgerBinding(plan.ledgerBinding,journal?.stateDir);if(plan.packet)await assertPacketCurrent(provider,plan);if(typeof verifyState!=='function')throw Error('fresh independent state verification callback required');
 if(canonical(sourceSnapshot())!==canonical(plan.sourceSnapshot))throw Error('source gate drift');
 const expected=transaction(plan),address=ethers.getAddress(plan.address);
 if(!journal||journal.chainId!==plan.chainId||journal.address!==address||journal.maxFeePerGas!==BigInt(plan.maxFeePerGas)||journal.maxGasPerTx>GAS_CAPS[plan.chainId]||signer.provider!==provider||ethers.getAddress(await signer.getAddress())!==address)throw Error('shared journal/signer/provider/fee mismatch');
 if(journal.public().maxTotalWei!==String(CAPS[plan.chainId]))throw Error('shared total ceiling mismatch');
 return withNonceLane(journal,async()=>{
  let activeLedgerBinding=plan.ledgerBinding;
  const check=async()=>{assertLedgerBinding(activeLedgerBinding,journal.stateDir);const disk=JSON.parse(fs.readFileSync(path.join(journal.stateDir,'budget.json'))).chains[plan.chainId];const publicJournal=journal.public();if(canonical(publicJournal.records)!==canonical(disk.records)||publicJournal.maxTotalWei!==disk.maxTotalWei)throw Error('authoritative journal handle records mismatch');requireSingleWireProvider(provider);validateReview(review,plan);if(canonical(sourceSnapshot())!==canonical(plan.sourceSnapshot))throw Error('source gate drift');if(BigInt(await provider.send('eth_chainId',[]))!==BigInt(plan.chainId))throw Error('wrong chain');for(const tag of ['latest','pending'])if(await provider.getTransactionCount(address,tag)!==plan.nonce)throw Error('reserved nonce drift');if(plan.packet)await assertPacketCurrent(provider,plan);await verifyState(plan);};
  await check();if(journal.hasUnresolved())throw Error('unresolved shared reservation requires reconciliation');
  if(BigInt(await provider.getBalance(address,'pending'))<expected.gasLimit*journal.maxFeePerGas+expected.value)throw Error('insufficient balance');
  journal.authorizeRequest(plan.label,expected,plan.nonce);
  const i=journal.reserve(plan.label,expected.gasLimit,plan.expectedRevert,expected.value,plan.nonce);activeLedgerBinding=authoritativeLedgerSnapshot(journal.stateDir);let stage='reserved';
  try{
   const sent=await durableSignedIntent({provider,signer,stateDir:journal.stateDir,expected,address,persist:(next,evidence)=>{assertLedgerBinding(activeLedgerBinding,journal.stateDir);journal.sendEvidence(i,next,evidence);activeLedgerBinding=authoritativeLedgerSnapshot(journal.stateDir);stage=next;},checkBeforeSigning:check,checkBeforeBroadcast:check});
   if(sent.hash!==journal.public().records[i].signedIntentHash)throw Error('signed intent identity mismatch');
   let receipt;try{receipt=await sent.wait();}catch(e){if(!e.receipt)throw e;receipt=e.receipt;}
   const block=await provider.getBlock(receipt.blockNumber);if(!block||block.hash!==receipt.blockHash)throw Error('receipt reorg; reserve held');
   journal.receipt(i,receipt); // Conservative: reserves/charges full nativeFee, no invented refund credits.
   if(Number(receipt.status)!==(plan.expectedRevert?0:1))throw Error('unexpected receipt status');return receipt;
  }catch(e){if(journal.public().records[i].state!=='mined')journal.sendEvidence(i,stage==='broadcast_attempted'?stage:'failed',{diagnostic:{code:'LZ_EXECUTION_STOPPED',stage,broadcastNotInvokedByThisAttempt:stage!=='broadcast_attempted'}});throw Error('execution stopped; reservation retained; no retry',{cause:e});}
 });
}
export async function preparePacket({provider,address,chainId,app,kind,id}){
 if(kind!==(chainId===296?'policy':'evidence'))throw Error('fixed outbound pathway');
 const a=JSON.parse(fs.readFileSync(path.join(ROOT,'build',chainId===296?'HederaPolicySourceOApp.json':'SepoliaPolicyMirrorOApp.json')));
 const c=new ethers.Contract(app,a.abi,provider);if(!await c.setupReady())throw Error('setup not ready');
 const quote=kind==='policy'?'quotePolicy':'quoteEvidence',send=kind==='policy'?'sendPolicy':'sendEvidence';
 const fee=await c[quote](id,'0x');if(fee.lzTokenFee!==0n)throw Error('native only fee');
 const request={to:app,data:c.interface.encodeFunctionData(send,[id,'0x']),value:rpcNativeValue(chainId,fee.nativeFee)};
 await provider.call({...request,from:address}); // exact-value quote/send read-only simulation, never fake evidence.
 const plan=await prepareTransaction({provider,address,chainId,label:'lz:'+kind+':'+String(id),request});
 return {...plan,nativeFee:String(fee.nativeFee),packet:{kind,id:String(id),app,localConfigHash:await c.localConfigHash(),quoteKind:'actual_durable_oapp'}};
}
export async function assertPacketCurrent(provider,plan){
 const {packet}=plan;if(!packet)throw Error('packet binding required');const a=JSON.parse(fs.readFileSync(path.join(ROOT,'build',plan.chainId===296?'HederaPolicySourceOApp.json':'SepoliaPolicyMirrorOApp.json')));const c=new ethers.Contract(packet.app,a.abi,provider);
 if(!await c.setupReady()||await c.localConfigHash()!==packet.localConfigHash)throw Error('packet setup drift');const fee=await c[packet.kind==='policy'?'quotePolicy':'quoteEvidence'](packet.id,'0x');if(fee.lzTokenFee!==0n||String(fee.nativeFee)!==plan.nativeFee)throw Error('actual quote changed: new plan/review/reservation required');
 await provider.call({to:plan.to,data:plan.data,value:BigInt(plan.value),from:plan.address});
}
