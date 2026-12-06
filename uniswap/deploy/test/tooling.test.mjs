import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { openBudgetJournal, executeCoordinator, ROOT } from '../../../scripts/live-demo-coordinator.mjs';
const require = createRequire(new URL('../../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
const { ethers } = require('ethers');
const tooling = await import('../live-demo.mjs').catch(() => ({}));

test('token-only reconciliation verifies exact creation transactions without modifying evidence',async()=>{
  assert.equal(typeof tooling.reconcileTokensOnly,'function');
  const a=tooling.loadArtifacts(),actor='0x1000000000000000000000000000000000000001';
  const plan={chainId:11155111,actor,artifactFingerprint:a.fingerprint,caps:{initialSupply:'1000'}};
  const checkpoint={...plan,mode:'sepolia_live_attempt',complete:false,deployments:{},receipts:[],swaps:[]};const records=[];const transactions={},receipts={};
  for(const [i,label] of ['tokenA','tokenB'].entries()){
    const nonce=9+i,address=ethers.getCreateAddress({from:actor,nonce}),hash='0x'+String(i+1).repeat(64),codeHash=ethers.keccak256(a.DemoToken.deployedBytecode);
    const request=await new ethers.ContractFactory(a.DemoToken.abi,a.DemoToken.bytecode).getDeployTransaction(`Demo Sentinel ${i?'B':'A'}`,i?'DSB':'DSA',1000n,actor);
    transactions[hash]={from:actor,to:null,nonce,chainId:11155111n,data:request.data,value:0n,gasLimit:100n,maxFeePerGas:2n};
    receipts[hash]={hash,from:actor,to:null,contractAddress:address,status:1,gasUsed:10n,gasPrice:2n,blockNumber:1,blockHash:'0x'+'ab'.repeat(32)};
    checkpoint.deployments[label]={address,transactionHash:hash,codeHash};checkpoint.receipts.push({label:`deploy:${label}`,transactionHash:hash,contractAddress:address,status:1,gasUsed:'10',gasPrice:'2',blockNumber:1,blockHash:receipts[hash].blockHash});
    records.push({label:`deploy:${label}`,address:actor,nonce,transactionHash:hash,state:'mined',actualWei:'20',status:1,gasLimit:'100',worstCaseWei:'200',valueWei:'0',blockNumber:'1'});
  }
  const sorted=Object.values(checkpoint.deployments).map(d=>d.address).sort((x,y)=>BigInt(x)<BigInt(y)?-1:1);checkpoint.tokens={currency0:sorted[0],currency1:sorted[1]};
  const budget={maxTotalWei:'40000000000000000',spentWei:'40',pendingWei:'0',records};checkpoint.journal=structuredClone(budget);
  let pending=11;const provider={getNetwork:async()=>({chainId:11155111n}),getTransaction:async h=>transactions[h],getTransactionReceipt:async h=>receipts[h],getCode:async address=>address===ethers.getCreateAddress({from:actor,nonce:11})?'0x':a.DemoToken.deployedBytecode,getTransactionCount:async()=>pending};
  const before=JSON.stringify(checkpoint);const verify=()=>tooling.reconcileTokensOnly({provider,plan,checkpoint,budget});
  assert.equal((await verify()).nextNonce,11);assert.equal(JSON.stringify(checkpoint),before);
  pending=12;await assert.rejects(verify,/nonce/);pending=11;
  const original=transactions[records[0].transactionHash].data;transactions[records[0].transactionHash].data='0x00';await assert.rejects(verify,/constructor/);transactions[records[0].transactionHash].data=original;
  receipts[records[1].transactionHash].status=0;await assert.rejects(verify,/identity/);receipts[records[1].transactionHash].status=1;
  records[1].state='submitted';await assert.rejects(verify,/budget/);records[1].state='mined';
  const binding=tooling.tokensResumeBinding({plan,checkpoint,budget});assert.match(binding,/^0x[0-9a-f]{64}$/);assert.notEqual(binding,tooling.tokensResumeBinding({plan:{...plan,caps:{initialSupply:'2000'}},checkpoint,budget}));
});
test('resume cannot use old scope review or silently restart tokens',async()=>{
  await assert.rejects(()=>tooling.execute({resumeTokensOnly:true,plan:{executionReady:true},journal:{allowExpectedReverts:true},persist:async()=>{}}),/resume review/);
});
test('deployment module exports coordinator APIs without loading keys or broadcasting', () => {
  for (const name of ['prepare','dryRun','execute','mineHook','liquidityForAmounts','decodeDenial','createBudgetJournal','loadArtifacts'])
    assert.equal(typeof tooling[name], 'function', `${name} missing`);
});
test('canonical artifact loader uses frozen BNN not Foundry BNN', () => {
  const a = tooling.loadArtifacts();
  assert.equal(ethers.keccak256(a.SentinelBNN.deployedBytecode), '0x2dbf9d8eeaef38bc4d62a579ba1a680e71b5e015d0383b3e6a26d7a4bddacc78');
  assert.equal(a.model.executionReady, false);
  assert.equal(a.ModelStore.origin, 'canonical');
});
test('CREATE2 mining includes full constructor and only beforeSwap bit', () => {
  const factory = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
  const mined = tooling.mineHook(factory, '0x6001600055', 200000);
  assert.equal(BigInt(mined.address) & 0x3fffn, 0x80n);
  assert.equal(mined.address, ethers.getCreate2Address(factory, mined.salt, ethers.keccak256('0x6001600055')));
});
test('liquidity conversion uses token caps and integer TickMath range, not amounts as liquidity', () => {
  const x = tooling.liquidityForAmounts(100n * 10n ** 18n, 100n * 10n ** 18n);
  assert(x.liquidity > 100n * 10n ** 18n);
  assert(x.sqrtA < 2n ** 96n && x.sqrtB > 2n ** 96n);
  assert.throws(() => tooling.liquidityForAmounts(0n, 1n), /positive/);
});
test('nested WrappedError decodes real RiskDenied and reports provenance separately', () => {
  const inner = new ethers.Interface(['error RiskDenied(bytes32,bytes32,bytes32,uint16,uint64)']);
  const outer = new ethers.Interface(['error WrappedError(address,bytes4,bytes,bytes)']);
  const data = outer.encodeErrorResult('WrappedError', ['0x0000000000000000000000000000000000000080', '0x575e24b4',
    inner.encodeErrorResult('RiskDenied', [ethers.ZeroHash, ethers.ZeroHash, ethers.ZeroHash, 888, 1]), '0x12345678']);
  const decoded = tooling.decodeDenial(data);
  assert.equal(decoded.outer.name, 'WrappedError');
  assert.equal(decoded.inner.name, 'RiskDenied');
  assert.equal(decoded.inner.score, '888');
  assert.equal(tooling.decodeDenial('0x12345678').inner, null);
});
test('budget journal requires explicit failed-transaction allowance and caps reserved worst case', async () => {
  const j = tooling.createBudgetJournal({ maxTotalWei: 1000n, maxFeePerGas: 2n, maxGasPerTx: 500n, allowExpectedReverts: false });
  assert.throws(() => j.reserve('deny', 100n, true), /expected reverts/);
  assert.throws(() => j.reserve('oversize', 501n), /gas cap/);
  j.reserve('one', 300n);
  assert.throws(() => j.reserve('two', 300n), /total budget/);
  assert.equal(j.public().reservedWei, '600');
});
test('execute preflights explicit denial budget before creating deployment side effects', async () => {
  await assert.rejects(() => tooling.execute({plan:{executionReady:true},journal:{allowExpectedReverts:false},persist:async()=>{}}), /expected reverts/);
});
test('execute preflights durable journal and refused scope before accessing signer', async () => {
  await assert.rejects(() => tooling.execute({plan:{executionReady:true},journal:{allowExpectedReverts:true},persist:async()=>{}}), /scope approval/);
});
test('wrong chain prepare fails before artifact reads or broadcasts', async () => {
  await assert.rejects(() => tooling.prepare({provider: {getNetwork:async()=>({chainId:1n})}}), /11155111/);
});
test('execute refuses plan without reviewed synthetic venue approval before sending', async () => {
  await assert.rejects(() => tooling.execute({ plan: { executionReady: false }}), /execution.*blocked/i);
});

function retryFixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uniswap-retry-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const a=tooling.loadArtifacts(),actor='0x1000000000000000000000000000000000000001',operator='0x1000000000000000000000000000000000000002';
  const scopeSha256='0x'+crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'docs/live-testnet-scope.md'))).digest('hex');
  const reviewPath=path.join(dir,'TEST-ONLY-REVIEW.json');
  fs.writeFileSync(reviewPath,JSON.stringify({verdict:'PASS',scopeSha256,role:'independent-spec-review',reviewer:'OFFLINE MOCK ONLY - NOT PROJECT APPROVAL',reviewedAt:'test-only'}));
  const scope={version:1,scopeSha256,mode:'synthetic_admitted_venue',modelHash:a.model.artifactSha256,schemaHash:a.model.schemaHash,modelExecutionReady:false,testnetExecutionReady:true,actor,hederaAgent:actor,hederaOperator:operator,chainIds:[11155111,296],maxSepoliaWei:'40000000000000000',maxHederaTinybars:'6000000000',reviewEvidencePath:reviewPath};
  const plan={executionReady:true,actor,artifactFingerprint:a.fingerprint,infrastructure:{},caps:{initialSupply:'1000',amount0Max:'100',amount1Max:'100',amountIn:'1',minAmountOut:'1'},mapping:{approvedSyntheticVenueScope:scope}};
  let nonce=10,sends=0;
  const provider={getNetwork:async()=>({chainId:11155111n}),getFeeData:async()=>({maxFeePerGas:1n}),getTransactionCount:async()=>nonce,send:async()=> 'OFFLINE_MOCK',estimateGas:async()=>100000n,getCode:async()=>{throw Error('read failure after mined deployment');}};
  const signer={provider,getAddress:async()=>actor,sendTransaction:async req=>{sends++;nonce++;const hash='0x'+sends.toString(16).padStart(64,'0');return {hash,wait:async()=>({hash,status:1,gasUsed:100000n,gasPrice:1n,blockNumber:1,blockHash:'0x'+'11'.repeat(32),contractAddress:ethers.getCreateAddress({from:actor,nonce:req.nonce}),logs:[]})};}};
  const journal=openBudgetJournal({stateDir:dir,chainId:11155111,address:actor,maxFeePerGas:1n,maxGasPerTx:12000000n,allowExpectedReverts:true});
  const resultPath=path.join(dir,'result.json'),checkpoint=path.join(dir,'uniswap-checkpoint.json');
  const run=()=>tooling.execute({provider,signer,plan,journal,persist:async r=>fs.writeFileSync(checkpoint,JSON.stringify(r)),resultPath});
  return {dir,plan,scope,reviewPath,provider,signer,operator,journal,resultPath,checkpoint,run,sends:()=>sends};
}
test('standalone execute refuses mined partial retry without overwriting checkpoint',async t=>{
  const f=retryFixture(t);await assert.rejects(f.run,/reconciliation/);assert.equal(f.sends(),1);assert.equal(f.journal.public().spentWei,'100000');assert.equal(f.journal.public().pendingWei,'0');
  const before=fs.readFileSync(f.checkpoint,'utf8'),resultBefore=fs.readFileSync(f.resultPath,'utf8');
  await assert.rejects(f.run,/checkpoint|reconciliation/);assert.equal(f.sends(),1);assert.equal(fs.readFileSync(f.checkpoint,'utf8'),before);assert.equal(fs.readFileSync(f.resultPath,'utf8'),resultBefore);
});
test('standalone refuses checkpoint even when result file is absent',async t=>{
  const f=retryFixture(t);fs.writeFileSync(f.checkpoint,JSON.stringify({complete:false,receipt:'mined'}));
  await assert.rejects(f.run,/checkpoint|reconciliation/);assert.equal(f.sends(),0);assert.equal(fs.existsSync(f.resultPath),false);
});
test('coordinator refuses completed Uniswap checkpoint after later Hedera failure',async t=>{
  const f=retryFixture(t),completed={complete:true,receipts:[{label:'deploy:tokenA'}],nextStageFailure:'Hedera'};fs.writeFileSync(f.checkpoint,JSON.stringify(completed));
  await assert.rejects(()=>executeCoordinator({plan:{scope:f.scope,testnetExecutionReady:true,modelExecutionReady:false,uniswap:f.plan},sepoliaProvider:f.provider,sepoliaSigner:f.signer,hederaSigner:{getAddress:async()=>f.scope.hederaAgent},operatorSigner:{getAddress:async()=>f.operator},reviewPath:f.reviewPath,stateDir:f.dir}),/checkpoint|reconciliation/);
  assert.equal(f.sends(),0);assert.deepEqual(JSON.parse(fs.readFileSync(f.checkpoint)),completed);
});
