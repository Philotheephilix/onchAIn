import { test } from 'node:test';
import { setup, assert, rejects, ROUTE, OBS, ethers, manifest, alternateRisk } from './helpers.mjs';
async function run(fn){const c=await setup();try{await fn(c);}finally{await c.rpc.disconnect();}}
async function fail(c,p,error,signer=c.agent){const before=await c.snapshot(p);await rejects(c.preview(p,signer),c.executor,error);assert.deepEqual(await c.snapshot(p),before);}
test('safe304 observation never triggers',()=>run(async c=>{await fail(c,await c.pair(304),'SafeObservation');}));
test('safe304 observation policy denial alone cannot trigger an otherwise permitted trade',()=>run(async c=>{
  const p=await c.pair(304);await(await c.policy.setBlocked(31337,2,OBS,true)).wait(); await fail(c,p,'SafeObservation');
}));
test('unauthorized caller fails before spending',()=>run(async c=>{await fail(c,await c.pair(),'NotAgent',c.other);}));
test('paused execution rejects and only operator pauses or unpauses',()=>run(async c=>{
  const p=await c.pair();await rejects(c.executor.connect(c.agent).setPaused.staticCall(true),c.executor,'NotOperator');
  await(await c.executor.setPaused(true)).wait();await fail(c,p,'Paused');
  await rejects(c.executor.connect(c.other).setPaused.staticCall(false),c.executor,'NotOperator');
}));
test('unknown observation and unknown trade context rejected',()=>run(async c=>{
  const p=await c.pair();for(const q of [{...p,observation:{id:ethers.ZeroHash}}, {...p,trade:{id:ethers.ZeroHash}}]) await rejects(c.preview(q),c.registry,'UnknownContext');
}));
test('same context cannot be observation and protective action',()=>run(async c=>{
  const p=await c.pair();await rejects(c.executor.connect(c.agent).executeProtectiveSwap.staticCall(p.observation.id,p.observation.id,{gasLimit:10000000n}),c.executor,'InvalidContext');
}));
for(const score of [520,888]) test(`protective trade score${score} rejects independent of trigger`,()=>run(async c=>{
  const p={observation:await c.register(888,{venueId:OBS}),trade:await c.register(score,score===888?{words:alternateRisk.words.map(BigInt)}:{})};await fail(c,p,'UnsafeTrade');
}));
for(const [name,override] of [
  ['wrong actor',async c=>({actor:await c.other.getAddress()})],
  ['wrong adapter',async c=>({adapter:await c.other.getAddress()})],
  ['wrong direction',async()=>({zeroForOne:true})],
  ['unsupported frozen route',async()=>({venueId:OBS})],
]) test(`admitted ${name} trade rejected`,()=>run(async c=>{await fail(c,await c.pair(888,await override(c)),name==='unsupported frozen route'?'UnknownRoute':'InvalidContext');}));
for(const side of ['observation','trade']) {
  test(`revoked ${side} rejected`,()=>run(async c=>{const p=await c.pair();await(await c.registry.revoke(p[side].id)).wait();await fail(c,p,'InvalidContext');}));
  test(`expired ${side} rejected`,()=>run(async c=>{const p=await c.pair();await c.rpc.request({method:'evm_increaseTime',params:[1801]});await c.rpc.request({method:'evm_mine',params:[]});await fail(c,p,'InvalidContext');}));
}
test('consumed trade replay rejects; observed context is not falsely consumed',()=>run(async c=>{
  const p=await c.pair();await(await c.execute(p)).wait();assert.equal(await c.registry.consumed(p.observation.id),false);await fail(c,p,'InvalidContext');
}));
for(const [name,fields] of [
  ['missing',{v:0n}],['expired',{until:0n}],['weakened cutoff',{cutoff:489}],['wrong model',{m:ethers.id('bad')}],['wrong schema',{s:ethers.id('bad')}]
]) test(`${name} policy rejects`,()=>run(async c=>{
  const p=await c.pair();const until=BigInt((await c.provider.getBlock('latest')).timestamp+3600);
  await(await c.policy.setState(fields.v??1n,fields.until??until,fields.cutoff??488,fields.m??manifest.artifactSha256,fields.s??manifest.schemaHash)).wait();await fail(c,p,'InvalidPolicy');
}));
test('tightened policy denies BNN304 protective action',()=>run(async c=>{
  const p=await c.pair();const until=BigInt((await c.provider.getBlock('latest')).timestamp+3600);
  await(await c.policy.setState(2,until,303,manifest.artifactSha256,manifest.schemaHash)).wait();await fail(c,p,'UnsafeTrade');
}));
for(const kind of [1,2]) test(`blocked ${kind===1?'agent':'protective route'} denies protective action`,()=>run(async c=>{
  const p=await c.pair();await(await c.policy.setBlocked(31337,kind,kind===1?ethers.zeroPadValue(await c.agent.getAddress(),32):ROUTE,true)).wait();await fail(c,p,'PolicyBlocked');
}));
for(const [name,override] of [
  ['wrong chain',{chainId:296}],['wrong model',{modelHash:ethers.id('wrong')}],['wrong schema',{schemaHash:ethers.id('wrong')}],['zero amount',{amountIn:0}],['zero min output',{minAmountOut:0}],['unknown venue',{venueId:ethers.id('unknown')}]
]) test(`registry rejects ${name} admission`,()=>run(async c=>{
  await rejects(c.registry.register.staticCall(await c.context(304,override)),c.registry,'InvalidContext');
}));
test('fixture admission only publisher, nonce cannot be reused',()=>run(async c=>{
  const ctx=await c.context(304);await rejects(c.registry.connect(c.agent).register.staticCall(ctx),c.registry,'NotPublisher');
  await(await c.registry.register(ctx)).wait();await rejects(c.registry.register.staticCall({...ctx,amountIn:41n}),c.registry,'NonceAlreadyUsed');
}));
for(const [mode,error] of [[2,'InputDeltaMismatch'],[3,'OutputDeltaMismatch'],[4,'OutputDeltaMismatch'],[5,'OutputDeltaMismatch']]) test(`router mode${mode} cannot fake/partially fill swap; full rollback`,()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n});const digest=await c.executor.actionDigest(p.observation.id,p.trade.id);
  await(await c.executor.approveAction(digest,p.trade.ctx.expiresAt)).wait();await(await c.router.configure(mode,ethers.ZeroAddress,'0x')).wait();
  const before=await c.snapshot(p);await fail(c,p,error);
  const tx=await c.execute(p);await assert.rejects(tx.wait(),e=>{assert.equal(e.receipt.status,0);assert.equal(e.receipt.logs.length,0);return true;});
  assert.deepEqual(await c.snapshot(p),before);assert.equal(await c.router.swaps(),0n);
  await(await c.router.configure(0,ethers.ZeroAddress,'0x')).wait();await(await c.execute(p)).wait();assert.equal(await c.executor.approvals(digest),0n);
}));
test('router revert preserves tokens, approval, context, allowance and budget',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),digest=await c.executor.actionDigest(p.observation.id,p.trade.id);await(await c.executor.approveAction(digest,p.trade.ctx.expiresAt)).wait();
  await(await c.router.configure(1,ethers.ZeroAddress,'0x')).wait();const before=await c.snapshot(p);
  const tx=await c.execute(p);await assert.rejects(tx.wait());assert.deepEqual(await c.snapshot(p),before);
}));
test('false approve fails closed and returns no residual allowance or state',()=>run(async c=>{
  const p=await c.pair();await(await c.input.configure(true,false,0)).wait();await fail(c,p,'TokenApprovalFailed');
}));
test('nonstandard empty approve return is safely supported with bounded reset',()=>run(async c=>{
  const p=await c.pair();await(await c.input.configure(false,true,0)).wait();await(await c.execute(p)).wait();assert.equal((await c.snapshot(p)).allowance,0n);
}));
test('fee-on-transfer output cannot fake promised balance delta',()=>run(async c=>{
  const p=await c.pair();await(await c.output.configure(false,false,1000)).wait();await fail(c,p,'OutputDeltaMismatch');
}));
test('router callback into executor cannot execute unauthorized/reentrant action',()=>run(async c=>{
  const p=await c.pair();const data=c.executor.interface.encodeFunctionData('executeProtectiveSwap',[p.observation.id,p.trade.id]);
  await(await c.router.configure(6,await c.executor.getAddress(),data)).wait();await(await c.execute(p)).wait();assert.equal(await c.router.swaps(),1n);
}));
