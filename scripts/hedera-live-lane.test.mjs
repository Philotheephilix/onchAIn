import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import os from 'node:os';import path from 'node:path';
import {ethers} from '../uniswap/deploy/live-demo.mjs';
import {sendBounded,openBudgetJournal} from './live-demo-coordinator.mjs';
import {WHBAR,ROUTES,SAUCERSWAP_ROUTER} from '../hedera/deploy/config.mjs';
import {tinybarToWeibar} from '../hedera/deploy/units.mjs';
const lane=await import('../hedera/deploy/live-lane.mjs').catch(()=>({}));
test('continuation refuses missing review, unresolved reservation and any prefix/nonce drift read-only',async()=>{
 assert.equal(typeof lane.prepareHederaContinuation,'function');assert.equal(typeof lane.executeHederaContinuation,'function');
 const stateDir=path.resolve(new URL('../.state/live-demo',import.meta.url).pathname);
 const provider={getNetwork:async()=>({chainId:296n})};
 await assert.rejects(()=>lane.prepareHederaContinuation({provider,stateDir}),/review/i);
});
test('exact known prefix refuses unresolved state, a new transaction, and wrong recorded nonce',()=>{
 const agent=ethers.getAddress('0x1000000000000000000000000000000000000001'),operatorAddress=ethers.getAddress('0x1000000000000000000000000000000000000002');
 const names=['ModelStore','SentinelBNN','LocalDemoPolicy','ContextRegistry','HederaRiskExecutor'],labels=[...names.map(n=>'deploy:'+n),'fund:operator'];
 const records=labels.map((label,i)=>({label,address:agent,nonce:65+i,state:'mined',status:1,actualWei:'1',transactionHash:'0x'+String(i+1).padStart(64,'0')}));
 const checkpoint={chainId:296,complete:false,deployments:Object.fromEntries(names.map((name,i)=>[name,{address:ethers.getCreateAddress({from:agent,nonce:65+i}),transactionHash:records[i].transactionHash}])),receipts:records.map(r=>({label:r.label,status:1,transactionHash:r.transactionHash}))};
 const budget={maxTotalWei:'60000000000000000000',records:[...records,{label:'operator:associate',address:operatorAddress,nonce:0,gasLimit:'1876181',valueWei:'0',worstCaseWei:'6866822460000000000',state:'reserved'}]};
 assert.throws(()=>lane.validateHederaContinuationPrefix({checkpoint,budget,agent,operatorAddress}),/Unresolved/);
 const copy=structuredClone(budget);Object.assign(copy.records[6],{state:'reconciled_not_submitted',preSignFailure:{stage:'populate_before_sign'},reconciliation:{reason:'known_local_presign_insufficient_funds'}});
 assert.deepEqual(lane.validateHederaContinuationPrefix({checkpoint,budget:copy,agent,operatorAddress}),{agentNonce:71,operatorNonce:0});
 copy.records[6].nonce=1;assert.throws(()=>lane.validateHederaContinuationPrefix({checkpoint,budget:copy,agent,operatorAddress}),/drift/);copy.records[6].nonce=0;
 copy.records.push({...copy.records[0],label:'newtx'});assert.throws(()=>lane.validateHederaContinuationPrefix({checkpoint,budget:copy,agent,operatorAddress}),/prefix/);
});
test('bounded operator funding sums all measured fee liabilities and counts transfer value plus fee against mission',()=>{
 assert.equal(typeof lane.operatorFundingPlan,'function');
 const result=lane.operatorFundingPlan({balanceWeibar:10n**18n,feePerGas:3660000000000n,gasLimits:[1876181n,100000n,120000n],spentWeibar:13576019860000000000n,pendingWeibar:6866822460000000000n,fundingGas:783449n});
 assert.equal(result.requiredWeibar,'7672022460000000000');assert.equal(result.topUpWeibar,'6672022460000000000');
 assert.equal(result.committedAfterFundingWeibar,'29982288120000000000');
 assert.throws(()=>lane.operatorFundingPlan({balanceWeibar:0n,feePerGas:3660000000000n,gasLimits:[10000000n,10000000n,10000000n],spentWeibar:13576019860000000000n,pendingWeibar:6866822460000000000n,fundingGas:783449n}),/60 HBAR/);
});
test('Hedera preparation rejects wrong chain before artifact loading',async()=>{assert.equal(typeof lane.prepareHedera,'function');await assert.rejects(()=>lane.prepareHedera({provider:{getNetwork:async()=>({chainId:1n})}}),/296/);});
test('Hedera uses frozen BNN and authenticated local policy not permissionless MockPolicy',()=>{const a=lane.loadLaneArtifacts();assert.equal(a.SentinelBNN.origin,'canonical');assert.equal(a.LocalDemoPolicy.origin,'product');assert.equal(a.model.executionReady,false);assert.equal(lane.routePlan().amountIn,'10000000');});
test('standalone deploy/trade cannot bypass coordinator journal',()=>{for(const n of ['deploy-executor','execute-trade']){const source=fs.readFileSync(new URL(`../hedera/deploy/${n}.mjs`,import.meta.url),'utf8');assert.match(source,/live-lane/);assert.doesNotMatch(source,/factory\.deploy\(|registry\.register\(.*gasLimit/);}});

function executionFixture(t,{drift=false,competitor=false,mintDelta=10000000n,missingWrapper=false}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hedera-lane-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const a=lane.loadLaneArtifacts(),agentWallet=ethers.Wallet.createRandom(),operatorWallet=ethers.Wallet.createRandom(),agent=agentWallet.address,operator=operatorWallet.address,sent=[],codes=new Map([['0x0000000000000000000000000000000000003ad1','0x6000']]),addresses={};
  const names=['ModelStore','SentinelBNN','LocalDemoPolicy','ContextRegistry','HederaRiskExecutor'];let nonce=10,balance=0n,competingError=null;
  const getters={bnn:()=>addresses.SentinelBNN,registry:()=>addresses.ContextRegistry,policy:()=>addresses.LocalDemoPolicy,agent:()=>agent,operator:()=>operator,router:()=>SAUCERSWAP_ROUTER.evm,paused:()=>true,balanceOf:()=>balance};
  const iface=new ethers.Interface(['function bnn() view returns(address)','function registry() view returns(address)','function policy() view returns(address)','function agent() view returns(address)','function operator() view returns(address)','function router() view returns(address)','function paused() view returns(bool)','function balanceOf(address) view returns(uint256)']);
  let journal;
  const provider={send:async()=> '0x128',getNetwork:async()=>({chainId:296n}),getFeeData:async()=>({maxFeePerGas:1n}),getTransactionCount:async address=>address===operator?0:nonce,getBalance:async()=>10n**18n,getBlock:async()=>({number:1,timestamp:1000}),
    getCode:async address=>{if(competitor&&address===addresses.ContextRegistry){competitor=false;try{await sendBounded({provider,signer,journal,label:'competitor',request:{to:agent},gasLimit:100n});}catch(e){competingError=e;}}return codes.get(address)??'0x';},
    estimateGas:async req=>{if(drift&&req.data?.startsWith(a.HederaRiskExecutor.bytecode)){nonce++;drift=false;}return 100n;},
    call:async req=>{const f=iface.getFunction(req.data.slice(0,10));return iface.encodeFunctionResult(f,[getters[f.name]()]);}};
  provider.broadcastTransaction=async raw=>{const decoded=ethers.Transaction.from(raw),req={to:decoded.to,data:decoded.data,value:decoded.value,nonce:decoded.nonce};
    if(req.data?.startsWith('0xa9059cbb'))throw Error('TEST STOP after funding');
    sent.push(req);const hash=decoded.hash;let contractAddress=null;
    if(!req.to){const name=names.find(n=>req.data.startsWith(a[n].bytecode));assert.ok(name,'known deployment');contractAddress=ethers.getCreateAddress({from:agent,nonce:req.nonce});addresses[name]=contractAddress;codes.set(contractAddress,name==='ModelStore'?'0x00'+a.payload.slice(2):a[name].deployedBytecode);}
    if(req.data==='0xd0e30db0')balance+=mintDelta;if(decoded.from===agent)nonce++;return {hash,wait:async()=>({hash,status:1,gasUsed:100n,gasPrice:1n,blockNumber:1,contractAddress,logs:[]})};};
  const signer=agentWallet.connect(provider);signer.call=provider.call;
  const operatorSigner=operatorWallet.connect(provider);operatorSigner.call=provider.call;
  journal=openBudgetJournal({stateDir:dir,chainId:296,address:agent,maxFeePerGas:1n,maxGasPerTx:10000000n});
  const oldFetch=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({tokens:[{token_id:WHBAR.nativeId}]})});t.after(()=>{globalThis.fetch=oldFetch;});
  const plan={agent,operatorAddress:operator,artifactFingerprint:a.fingerprint,infrastructure:missingWrapper?{}:{wrapper:{address:'0x0000000000000000000000000000000000003ad1',codeHash:ethers.keccak256('0x6000')}},route:lane.routePlan()};
  return {agent,sent,addresses,journal,run:()=>lane.executeHedera({provider,signer,operatorSigner,plan,stateDir:dir}),competingError:()=>competingError};
}
test('prepare checks pinned wrapper code read-only before quote',async()=>{
  const seen=[],provider={getNetwork:async()=>({chainId:296n}),getBlock:async()=>({number:1}),getCode:async address=>{seen.push(address);return address.endsWith('3ad1')?'0x':'0x6000';}},signer={provider,getAddress:async()=> '0x1000000000000000000000000000000000000001'};
  await assert.rejects(()=>lane.prepareHedera({provider,signer,operatorAddress:'0x1000000000000000000000000000000000000002'}),/wrapper missing code/);assert.ok(seen.some(x=>x.endsWith('3ad1')));
});
test('Hedera refuses stale preparation lacking verified wrapper before deployments',async t=>{
  const f=executionFixture(t,{missingWrapper:true});await assert.rejects(f.run,/wrapper/i);assert.equal(f.sent.length,0);
});
test('insufficient WHBAR funds wrapper not token with exact RPC value',async t=>{
  const f=executionFixture(t);await assert.rejects(f.run,/reconciliation/);
  const wrap=f.sent.find(r=>r.data==='0xd0e30db0');assert.ok(wrap);assert.equal(wrap.to.toLowerCase(),'0x0000000000000000000000000000000000003ad1');assert.equal(wrap.value,tinybarToWeibar(10000000n));
});
test('incorrect minted WHBAR delta stops before executor funding',async t=>{
  const f=executionFixture(t,{mintDelta:10000001n});await assert.rejects(f.run,/minted.*delta/i);assert.ok(!f.journal.public().records.some(r=>r.label==='fund:executor'));
});
test('Hedera reserved CREATE sequence excludes competitor between registry and executor',async t=>{
  const f=executionFixture(t,{competitor:true});await assert.rejects(f.run);assert.ok(f.competingError());assert.ok(!f.journal.public().records.some(r=>r.label==='competitor'));assert.equal(f.addresses.HederaRiskExecutor,ethers.getCreateAddress({from:f.agent,nonce:14}));
});
test('Hedera submission refuses nonce drift during executor gas estimation',async t=>{
  const f=executionFixture(t,{drift:true});await assert.rejects(f.run,/nonce/i);assert.equal(f.addresses.HederaRiskExecutor,undefined);assert.ok(!f.journal.public().records.some(r=>r.label==='deploy:HederaRiskExecutor'));
});
