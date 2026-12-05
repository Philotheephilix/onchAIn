import { test } from 'node:test';
import { assert, artifact, chain, deploy, spine, manifest, rejectsCall, AbiCoder, keccak256 } from './helpers.mjs';

async function setup(){
  const c=await chain();const s=await spine(c);const adapter=(await deploy(c,'ContextAdapterHarness')).contract;
  const venue='0x'+'22'.repeat(32);const publisher=await c.signer.getAddress();
  const registry=(await deploy(c,'ContextRegistry',[publisher,manifest.artifactSha256,manifest.schemaHash,
    [await adapter.getAddress()],[venue]])).contract;
  const block=await c.provider.getBlock('latest');
  const ctx={chainId:31337n,actor:await c.other.getAddress(),adapter:await adapter.getAddress(),venueId:venue,
    zeroForOne:true,amountIn:100n,minAmountOut:90n,expiresAt:BigInt(block.timestamp+3600),nonce:1n,
    words:[1n,2n,3n],modelHash:manifest.artifactSha256,schemaHash:manifest.schemaHash};
  return {c,registry,adapter,ctx};
}
const tuple='tuple(uint256 chainId,address actor,address adapter,bytes32 venueId,bool zeroForOne,uint256 amountIn,uint256 minAmountOut,uint64 expiresAt,uint64 nonce,uint64[3] words,bytes32 modelHash,bytes32 schemaHash)';

test('registry exact tuple IDs and trusted publisher/adapter lifecycle',async()=>{
  artifact('ContextRegistry');const {c,registry:r,adapter:h,ctx}=await setup();
  try{
    const id=keccak256(AbiCoder.defaultAbiCoder().encode(['string',tuple],['SENTINEL_CONTEXT_V1',ctx]));
    assert.equal(await r.register.staticCall(ctx),id);await(await r.register(ctx)).wait();
    const stored=await r.getContext(id);assert.equal(stored.actor,ctx.actor);assert.deepEqual(Array.from(stored.words),ctx.words);
    assert.equal(await r.revoked(id),false);assert.equal(await r.consumed(id),false);
    await rejectsCall(r.connect(c.other).register.staticCall({...ctx,nonce:2}),r.interface,'NotPublisher');
    await rejectsCall(r.connect(c.other).revoke.staticCall(id),r.interface,'NotPublisher');
    await rejectsCall(r.consume.staticCall(id),r.interface,'NotContextAdapter');
    await rejectsCall(r.register.staticCall(ctx),r.interface,'NonceAlreadyUsed');
    await rejectsCall(r.register.staticCall({...ctx,words:[4,5,6]}),r.interface,'NonceAlreadyUsed');
    const nonexistent='0x'+'99'.repeat(32);
    await rejectsCall(r.getContext(nonexistent),r.interface,'UnknownContext');
    await rejectsCall(r.revoke.staticCall(nonexistent),r.interface,'UnknownContext');
    await rejectsCall(r.consume.staticCall(nonexistent),r.interface,'UnknownContext');
    // Whole-call revert must roll consumption back.
    await rejectsCall(h.consumeThenRevert.staticCall(await r.getAddress(),id),h.interface,'ForcedRollback');
    await assert.rejects(async()=>{const tx=await h.consumeThenRevert(await r.getAddress(),id,{gasLimit:200000});await tx.wait();});
    assert.equal(await r.consumed(id),false);
    await(await h.consume(await r.getAddress(),id)).wait();assert.equal(await r.consumed(id),true);
    await rejectsCall(h.consume.staticCall(await r.getAddress(),id),r.interface,'ContextUnavailable');
    const ctx2={...ctx,nonce:2};const id2=await r.register.staticCall(ctx2);await(await r.register(ctx2)).wait();
    await(await r.revoke(id2)).wait();assert.equal(await r.revoked(id2),true);assert.equal(await r.consumed(id2),false);
    await rejectsCall(h.consume.staticCall(await r.getAddress(),id2),r.interface,'ContextUnavailable');
  }finally{await c.rpc.disconnect();}
});

test('registry rejects wrong chain, identities, venue, adapter, amounts and expired contexts',async()=>{
  artifact('ContextRegistry');const {c,registry:r,adapter:h,ctx}=await setup();
  try{
    for(const patch of [{chainId:296},{actor:'0x'+'00'.repeat(20)},{adapter:await c.other.getAddress()},
      {venueId:'0x'+'33'.repeat(32)},{modelHash:'0x'+'44'.repeat(32)},{schemaHash:'0x'+'44'.repeat(32)},
      {amountIn:0},{minAmountOut:0},{expiresAt:0}])
      await rejectsCall(r.register.staticCall({...ctx,...patch}),r.interface,'InvalidContext');
    const id=await r.register.staticCall(ctx);await(await r.register(ctx)).wait();
    await c.rpc.request({method:'evm_increaseTime',params:[3601]});await c.rpc.request({method:'evm_mine',params:[]});
    await rejectsCall(h.consume.staticCall(await r.getAddress(),id),r.interface,'ContextUnavailable');
  }finally{await c.rpc.disconnect();}
});
