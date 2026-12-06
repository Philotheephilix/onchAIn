import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const c = await import('./live-demo-coordinator.mjs').catch(() => ({}));
const addr = '0x0000000000000000000000000000000000000001';
const options = dir => ({stateDir:dir,chainId:11155111,address:addr,maxFeePerGas:2n,maxGasPerTx:500n,maxTotalWei:1000n,allowExpectedReverts:true});
function temp(t) { const dir=fs.mkdtempSync(path.join(os.tmpdir(),'live-journal-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir; }
test('coordinator import has no wallet or RPC side effects',()=>{for(const n of ['openBudgetJournal','sendBounded','prepareCoordinator','validateScope','reservedCreateSequence'])assert.equal(typeof c[n],'function',n);});
test('durable journal retains unresolved reservations across restart',t=>{const dir=temp(t);const j=c.openBudgetJournal(options(dir));j.reserve('deployment',300n,false,0n,7);assert.equal(c.openBudgetJournal(options(dir)).public().pendingWei,'600');assert.throws(()=>c.openBudgetJournal(options(dir)).reserve('another',300n,false,0n,8),/unresolved|budget/);assert.equal(fs.statSync(path.join(dir,'budget.json')).mode&0o777,0o600);});
test('mined costs replace reservation; failed receipts count; duplicate finalization rejected',t=>{const j=c.openBudgetJournal(options(temp(t)));const i=j.reserve('deny',300n,true,0n,7);j.submitted(i,'0x'+'ab'.repeat(32));j.receipt(i,{hash:'0x'+'ab'.repeat(32),status:0,gasUsed:20n,gasPrice:2n});assert.equal(j.public().spentWei,'40');assert.equal(j.public().pendingWei,'0');assert.throws(()=>j.receipt(i,{status:0,gasUsed:20n,gasPrice:2n}),/finalized/);j.reserve('next',400n,false,0n,8);assert.equal(j.public().pendingWei,'800');});
test('Hedera operator and agent share mission cap; chains isolated',t=>{const dir=temp(t);const j=c.openBudgetJournal(options(dir));j.reserve('agent',300n,false,0n,1);const op=c.openBudgetJournal({...options(dir),address:'0x0000000000000000000000000000000000000002'});assert.throws(()=>op.reserve('operator',300n,false,0n,1),/budget/);assert.throws(()=>c.openBudgetJournal({...options(dir),chainId:1}),/testnet/);assert.throws(()=>c.openBudgetJournal({...options(dir),maxTotalWei:40000000000000001n}),/cap/);});
test('nonce ambiguity blocks retries after send failure; exceptions contain no RPC signing data',async t=>{const dir=temp(t);let sends=0;const provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7,getBalance:async()=>1000n,estimateGas:async()=>100n};const signer={provider,getAddress:async()=>addr,populateTransaction:async r=>r,signTransaction:async()=>{sends++;throw Error('secret signed raw transaction');}};const j=c.openBudgetJournal(options(dir));await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'test',request:{},gasLimit:100n}),/reconciliation/);assert.equal(sends,1);await assert.rejects(()=>c.sendBounded({provider,signer,journal:c.openBudgetJournal(options(dir)),label:'retry',request:{},gasLimit:100n}),/unresolved/);assert.equal(sends,1);});
test('wrong signer chain stops before reservation or signing',async t=>{const j=c.openBudgetJournal(options(temp(t)));const provider={getNetwork:async()=>({chainId:1n}),send:async()=> '0x1'};await assert.rejects(()=>c.sendBounded({provider,signer:{provider},journal:j,label:'bad',request:{}}),/chain/);assert.equal(j.public().records.length,0);});
test('reserved CREATE sequence binds exact intervening transaction count',()=>{const seq=c.reservedCreateSequence(addr,10,['router','hook-create2','registry']);assert.equal(seq.registry.nonce,12);assert.equal(seq.router.nonce,10);assert.notEqual(seq.registry.address,seq.router.address);});
test('held nonce lane excludes competing sender and releases after exception',async t=>{
  const j=c.openBudgetJournal(options(temp(t))),provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7},signer={provider,getAddress:async()=>addr};
  await assert.rejects(()=>c.withNonceLane(j,async()=>{await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'competitor',request:{},gasLimit:100n}),/EEXIST/);throw Error('test abort');}),/test abort/);
  assert.equal(fs.existsSync(path.join(j.stateDir,`nonce-11155111-${j.address}.lock`)),false);assert.equal(j.public().records.length,0);
});
test('nonce drift after durable reservation aborts before signer and preserves reservation',async t=>{
  const j=c.openBudgetJournal(options(temp(t)));let nonce=7,sends=0;const reserve=j.reserve;j.reserve=(...args)=>{const i=reserve(...args);nonce++;return i;};
  const provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>nonce,getBalance:async()=>1000n},signer={provider,getAddress:async()=>addr,sendTransaction:async()=>{sends++;}};
  await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'reserved',request:{},expectedNonce:7,gasLimit:100n}),/reconciliation/);assert.equal(sends,0);assert.equal(j.public().records[0].nonce,7);assert.equal(j.public().pendingWei,'200');
});
test('Sepolia Amsterdam gas ceiling stays separate from Hedera and aggregate budget',t=>{
  assert.equal(c.GAS_CAPS?.[11155111],19000000n);assert.equal(c.GAS_CAPS?.[296],15000000n);
  const dir=temp(t);assert.throws(()=>c.openBudgetJournal({...options(dir),maxGasPerTx:19000001n}),/gas.*ceiling/);
  assert.throws(()=>c.openBudgetJournal({...options(dir),chainId:296,maxGasPerTx:15000001n}),/gas.*ceiling/);
  const j=c.openBudgetJournal({...options(dir),maxGasPerTx:19000000n});assert.throws(()=>j.reserve('store',18903727n),/budget/);
});
test('boolean reviewPass cannot bypass scope gate',()=>{assert.throws(()=>c.validateScope({reviewPass:true,mode:'synthetic_admitted_venue'}),/scope|review/i);});
test('insufficient balance is known pre-sign failure, never swallowed as unknown',async t=>{
  const j=c.openBudgetJournal(options(temp(t)));let sends=0;
  const provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7,getBalance:async()=>199n};
  const signer={provider,getAddress:async()=>addr,sendTransaction:async()=>{sends++;throw Object.assign(Error('secret signed raw transaction'),{code:'INSUFFICIENT_FUNDS'});}};
  await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'test',request:{},gasLimit:100n}),/Insufficient balance.*no signing/i);
  assert.equal(sends,0);assert.equal(j.public().pendingWei,'0');assert.equal(j.public().records.length,0);
});
test('local preparation insufficient funds is recorded without entering signer send',async t=>{
 const j=c.openBudgetJournal(options(temp(t)));let sends=0;const provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7,getBalance:async()=>1000n};
 const signer={provider,getAddress:async()=>addr,populateTransaction:async()=>{throw Object.assign(Error('redacted'),{code:'INSUFFICIENT_FUNDS'});},sendTransaction:async()=>{sends++;}};
 await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'test',request:{},gasLimit:100n}),/local pre-sign/);assert.equal(sends,0);assert.equal(j.public().records[0].preSignFailure.code,'INSUFFICIENT_FUNDS');assert.equal(j.public().pendingWei,'200');
});
test('preparation cannot substitute a new nonce or transaction',async t=>{
 const j=c.openBudgetJournal(options(temp(t)));let sends=0;const provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7,getBalance:async()=>1000n};
 const signer={provider,getAddress:async()=>addr,populateTransaction:async req=>({...req,nonce:8}),sendTransaction:async()=>{sends++;}};
 await assert.rejects(()=>c.sendBounded({provider,signer,journal:j,label:'test',request:{},gasLimit:100n}),/reconciliation/);assert.equal(sends,0);assert.equal(j.public().pendingWei,'200');
});
test('a missing balance read fails closed before reservation or signer',async t=>{
 const j=c.openBudgetJournal(options(temp(t))),provider={getNetwork:async()=>({chainId:11155111n}),send:async()=> '0xaa36a7',getTransactionCount:async()=>7};let sends=0;
 await assert.rejects(()=>c.sendBounded({provider,signer:{provider,getAddress:async()=>addr,sendTransaction:async()=>{sends++;}},journal:j,label:'test',request:{},gasLimit:100n}),/getBalance|balance/i);
 assert.equal(sends,0);assert.equal(j.public().records.length,0);
});
test('reconciliation cannot release legacy unknown reservation from nonce and Mirror absence alone',t=>{
 const j=c.openBudgetJournal(options(temp(t))),i=j.reserve('unknown',100n,false,0n,7);
 assert.throws(()=>j.reconcileNotSubmitted(i,{latestNonce:7,pendingNonce:7,mirrorNoSubmission:true}),/proof|evidence|pre-sign/);
 assert.equal(j.public().pendingWei,'200');assert.throws(()=>j.reserve('retry',100n),/unresolved/);
});
test('known presign failure retains reservation history and spent, requires matching reconciliation evidence',t=>{
 const j=c.openBudgetJournal(options(temp(t))),i=j.reserve('known',100n,false,0n,7);
 j.preSignFailure(i,'INSUFFICIENT_FUNDS');
 assert.throws(()=>j.reconcileNotSubmitted(i,{latestNonce:8,pendingNonce:7,mirrorNoSubmission:true,observedAt:new Date().toISOString()}),/nonce/);
 j.reconcileNotSubmitted(i,{latestNonce:7,pendingNonce:7,mirrorNoSubmission:true,observedAt:new Date().toISOString()});
 assert.equal(j.public().records[0].state,'reconciled_not_submitted');assert.equal(j.public().records[0].worstCaseWei,'200');assert.equal(j.public().pendingWei,'0');assert.equal(j.public().spentWei,'0');
 assert.throws(()=>j.reconcileNotSubmitted(i,{}),/proof|evidence|pre-sign/);j.reserve('continuation',100n,false,0n,7);
});
