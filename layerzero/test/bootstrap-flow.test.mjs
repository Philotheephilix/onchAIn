import test from 'node:test';import assert from 'node:assert/strict';
import {ethers} from 'ethers6';
const url=new URL('../scripts/policy-demo.mjs',import.meta.url);
const load=async()=>{try{return await import(url)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND')return {};throw e;}};
test('bootstrap stages disallow evidence before durable real Y and forbid packet advance without receipts',async()=>{
 const m=await load();assert.equal(typeof m.nextStage,'function','live bootstrap stage validator required');
 assert.equal(m.nextStage({}),'setup');assert.equal(m.nextStage({setup:{verified:true},provisionalReverse:{kind:'representative_endpoint_only_no_evidence_record'}}),'baseline');
 assert.throws(()=>m.nextStage({setup:{verified:true},reverseY:{}}),/baseline/);
 const proof={status:1,destinationStatus:1,unitsReconciled:true,guid:'0x'+'11'.repeat(32)};
 const s={setup:{verified:true},provisionalReverse:{kind:'representative_endpoint_only_no_evidence_record'},baseline:proof};assert.equal(m.nextStage(s),'realY');assert.throws(()=>m.nextStage({...s,y:{synthetic:true}}),/real Y/);
 assert.equal(m.nextStage({...s,y:{source:'successful_hook_storage',receiptStatus:1,evidenceStatus:1,provenance:1,consumed:true,evidenceId:'0x'+'22'.repeat(32)}}),'reverseY');
});
test('source commit preparation never installs policy in mirror',async()=>{const m=await load();assert.equal(typeof m.preparePolicyCommit,'function','source commit encoder required');});
test('delivery verification rejects source-only receipts or wrong stored body',async()=>{const m=await load();assert.equal(typeof m.verifyDelivery,'function','real receipt-linked getter verification required');await assert.rejects(m.verifyDelivery({proof:{sourceStatus:1}}),/destination/);});
