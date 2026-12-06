import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
const mod=await import('../scripts/execute-live-eac.mjs').catch(()=>({}));
const candidate=JSON.parse(fs.readFileSync(new URL('../../.state/live-demo/ens-eac-candidate.json',import.meta.url)));
const copy=x=>structuredClone(x);
test('candidate reconstruction rejects all operation and timing tampering',()=>{
  assert.equal(typeof mod.validateCandidate,'function');mod.validateCandidate(candidate);
  for(const field of ['data','to','from','gasLimit','maxPriorityFeePerGas','valueWei','label','phase']){const c=copy(candidate);c.operations[1][field]=field==='data'?'0x':field==='valueWei'?'1':'bad';assert.throws(()=>mod.validateCandidate(c));}
  const c=copy(candidate);c.checks[0].afterOperation=0;assert.throws(()=>mod.validateCandidate(c));
  const d=copy(candidate);d.models.reverse();assert.throws(()=>mod.validateCandidate(d));
});
test('denials require exact error resource role and real agent',()=>{
  assert.equal(typeof mod.decodeDenial,'function');const c=candidate.checks[0],abi=new ethers.Interface(['error EACUnauthorizedAccountRoles(uint256,uint256,address)']);
  const resource=BigInt(ethers.keccak256(ethers.toUtf8Bytes('version'))),data=abi.encodeErrorResult('EACUnauthorizedAccountRoles',[resource,16n,c.from]);
  assert.equal(mod.decodeDenial({code:'CALL_EXCEPTION',data},c).selector,'0x4b27a133');
  for(const err of [{code:'TIMEOUT',data},{code:'CALL_EXCEPTION',data:'0x'},{code:'CALL_EXCEPTION',data:abi.encodeErrorResult('EACUnauthorizedAccountRoles',[resource,16n,candidate.authority.owner])}])assert.throws(()=>mod.decodeDenial(err,c));
});
test('remaining mission adds unreserved operations once while retaining historical hold',()=>{
  assert.equal(typeof mod.remainingCommitment,'function');const records=[{state:'mined',actualWei:'100'}, {state:'reserved',worstCaseWei:'50'}];
  const operations=[{gasLimit:'10',maxFeePerGas:'2',valueWei:'30'},{gasLimit:'10',maxFeePerGas:'2',valueWei:'0'}];
  assert.equal(mod.remainingCommitment(records,operations,0,false).projectedWei,'220');
  assert.equal(mod.remainingCommitment([...records,{state:'reserved',worstCaseWei:'50'}],operations,0,true).projectedWei,'220');
  assert.equal(mod.remainingCommitment([{state:'mined',actualWei:'140'},records[1]],operations,1,false).projectedWei,'210');
});
test('exact envelopes allocate ten owner nonces and distinct model nonces priority2',()=>{
  assert.equal(typeof mod.transactionEnvelopes,'function');const start={[candidate.authority.owner]:65,[candidate.models[0].agent]:0,[candidate.models[1].agent]:0};
  const e=mod.transactionEnvelopes(candidate,start);assert.equal(e.length,12);assert.deepEqual(e.filter(x=>x.from===candidate.authority.owner).map(x=>x.nonce),Array.from({length:10},(_,i)=>65+i));assert.equal(e[2].nonce,0);assert.equal(e[8].nonce,0);assert.ok(e.every(x=>x.type===2&&x.maxPriorityFeePerGas==='2'));
});
test('stage prefix rejects unrelated appends or edits and checks before signing/broadcast',()=>{
  assert.equal(typeof mod.validateJournalTransition,'function');const prefix=[{label:'historical',state:'reserved',worstCaseWei:'50'}],op=candidate.operations[0],nonce=65;
  const current={label:op.label,address:op.from,nonce,gasLimit:op.gasLimit,valueWei:op.valueWei,worstCaseWei:String(BigInt(op.gasLimit)*BigInt(op.maxFeePerGas)+BigInt(op.valueWei)),state:'reserved'};
  const expected={prefix,operations:candidate.operations,nonces:[nonce],receipts:[],index:0};
  mod.validateJournalTransition([...prefix,current],expected,'before-signing');
  const signed={...current,sendStage:'signed',preparedIntentHash:'0x'+'11'.repeat(32),signedIntentHash:'0x'+'22'.repeat(32),transactionHash:'0x'+'22'.repeat(32)};
  mod.validateJournalTransition([...prefix,signed],expected,'before-broadcast');
  assert.throws(()=>mod.validateJournalTransition([{...prefix[0],state:'mined'},signed],expected,'before-broadcast'));
  assert.throws(()=>mod.validateJournalTransition([...prefix,{...signed,nonce:66}],expected,'before-broadcast'));
  assert.throws(()=>mod.validateJournalTransition([...prefix,{...signed,extra:'injected'}],expected,'before-broadcast'));
});
test('fourteen actual-grant checks run before next operation and one post-revoke uses its receipt',async()=>{
  assert.equal(typeof mod.runTimedChecks,'function');const abi=new ethers.Interface(['function hasRoles(uint256,uint256,address) view returns(bool)','error EACUnauthorizedAccountRoles(uint256,uint256,address)']);
  let grant=true;const provider={send:async()=>abi.encodeFunctionResult('hasRoles',[grant]),getBlock:async()=>({number:100,hash:'0x'+'44'.repeat(32)}),call:async request=>{const c=candidate.checks.find(c=>c.calldata===request.data&&c.from===request.from&&c.to===request.to);assert.ok(c);if(c.expectRevert)throw {code:'CALL_EXCEPTION',data:abi.encodeErrorResult('EACUnauthorizedAccountRoles',[BigInt(ethers.keccak256(ethers.toUtf8Bytes(c.protectedKey??'version'))),16n,c.from])};return abi.encodeFunctionResult('hasRoles',[false]);}};
  const receipt={blockNumber:100,blockHash:'0x'+'44'.repeat(32),hash:'0x'+'55'.repeat(32)};
  assert.equal((await mod.runTimedChecks(provider,candidate,1,receipt)).length,28);
  grant=false;assert.equal((await mod.runTimedChecks(provider,candidate,4,receipt)).length,2);
  assert.equal((await mod.runTimedChecks(provider,candidate,2,receipt)).length,0);
});
test('financial gate validation requires explicit review and rejects absence before mutation',()=>{
  assert.equal(typeof mod.validateExecutionBinding,'function');assert.throws(()=>mod.validateExecutionBinding('/nonexistent-review','/nonexistent-state'));
});
test('fee freshness and staged gas ceiling fail closed',()=>{
  assert.equal(typeof mod.validateFeeGas,'function');const o=candidate.operations[1];mod.validateFeeGas(o,{baseFeePerGas:100n,maxFeePerGas:100n},100000n);
  assert.throws(()=>mod.validateFeeGas(o,{baseFeePerGas:4023160n,maxFeePerGas:4023160n},100000n),/fee/);
  assert.throws(()=>mod.validateFeeGas(o,{baseFeePerGas:100n,maxFeePerGas:100n},200000n),/gas/);
});
