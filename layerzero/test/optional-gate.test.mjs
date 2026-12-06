import test from 'node:test';
import assert from 'node:assert/strict';
import {ethers} from 'ethers6';
test('OApp/config tooling prepares unsigned calldata without transaction attempts',async()=>{
 const {prepareOApps}=await import('../scripts/deploy-oapps.mjs');const {prepareWire,prepareFinalization}=await import('../scripts/wire.mjs');
 const owner='0x0000000000000000000000000000000000000001'; const plan=await prepareOApps({hederaOwner:owner,sepoliaOwner:owner,reporter:owner});
 assert.equal(plan.signing,false); assert.equal(plan.deployments.length,2);assert.deepEqual(plan.deployments.map(x=>x.chainId),[296,11155111]);
 const w=prepareWire({app:owner,endpoint:'0x0000000000000000000000000000000000000002',remoteEid:40161,peer:owner,sendLibrary:owner,receiveLibrary:owner,sendUln:'0x01',receiveUln:'0x01',executor:'0x01',enforcedOptions:'0x0003',msgType:1});
 assert.equal(w.broadcast,false); assert.equal(w.transactions.length,6); assert.equal(prepareFinalization(owner,'0x'+'11'.repeat(32)).signing,false);
 assert.throws(()=>prepareWire({...w,remoteEid:1}));
});
test('dry-run preserves real token/model addresses and N N+1 N+2 sequence',async()=>{
 const {prepareOptionalGate,REUSE}=await import('../scripts/deploy-optional-gate.mjs');
 const plan=await prepareOptionalGate({owner:'0x0000000000000000000000000000000000000001',mirror:'0x0000000000000000000000000000000000000002',latestNonce:7,pendingNonce:7,amount0Max:1n,amount1Max:1n});
 assert.equal(plan.broadcast,false);assert.equal(plan.signing,false);assert.deepEqual(plan.sequence.map(x=>x.nonce),[7,8,9]);
 assert.equal(plan.registry,ethers.getCreateAddress({from:plan.owner,nonce:9})); assert.equal(plan.reuse.bnn,REUSE.bnn);assert.equal(BigInt(plan.hook)&0x3fffn,0x80n);
 assert.equal(plan.sequence[1].to,REUSE.factory);assert.ok(!plan.sequence.some(x=>/token|model/i.test(x.role)));
 await assert.rejects(prepareOptionalGate({owner:plan.owner,mirror:plan.mirror,latestNonce:7,pendingNonce:8,amount0Max:1n,amount1Max:1n}));
});
