import { test } from 'node:test';
import { setup, assert, rejects, ROUTE, ethers, HTS, artifact } from './helpers.mjs';
async function run(fn){const c=await setup();try{await fn(c);}finally{await c.rpc.disconnect();}}
async function reset(c){await(await c.executor.setPaused(true)).wait();await c.rpc.request({method:'evm_setAccountCode',params:[HTS,artifact('MockHTS').deployedBytecode]});}
// Setup's valid first association proves actual 0x167 ABI call against local code.
test('HTS22 association account=self, frozen input and output, two calls',()=>run(async c=>{
  const e=await c.executor.getAddress();assert.equal(await c.hts.calls(),2n);assert.equal(await c.hts.associated(e,await c.input.getAddress()),true);assert.equal(await c.hts.associated(e,await c.output.getAddress()),true);
}));
test('association operator-only; paused-only; cannot inject unrelated token route',()=>run(async c=>{
  await rejects(c.executor.connect(c.agent).associateRouteTokens.staticCall(ROUTE),c.executor,'NotOperator');
  await rejects(c.executor.associateRouteTokens.staticCall(ROUTE),c.executor,'NotPaused');
  await(await c.executor.setPaused(true)).wait();await rejects(c.executor.associateRouteTokens.staticCall(ethers.id('unrelated')),c.executor,'UnknownRoute');
}));
test('association duplicate setup rejected',()=>run(async c=>{
  await(await c.executor.setPaused(true)).wait();await rejects(c.executor.associateRouteTokens.staticCall(ROUTE),c.executor,'AssociationAlreadyDone');
}));
test('association locked permanently after successful execution, even paused',()=>run(async c=>{
  const p=await c.pair();await(await c.execute(p)).wait();await(await c.executor.setPaused(true)).wait();await rejects(c.executor.associateRouteTokens.staticCall(ROUTE),c.executor,'AssociationLocked');
}));
// Fresh executor constructor shares frozen config and registry; association needs no contexts.
async function fresh(c){
  const a=artifact('HederaRiskExecutor'),f=new ethers.ContractFactory(a.abi,a.bytecode,c.operator);
  const e=await f.deploy(await c.bnn.getAddress(),await c.registry.getAddress(),await c.policy.getAddress(),await c.agent.getAddress(),await c.operator.getAddress(),await c.router.getAddress(),[[ROUTE,await c.input.getAddress(),await c.output.getAddress(),3000,100n,200n,50n,3600]],{gasLimit:10000000n});await e.waitForDeployment();return e;
}
for(const [name,config] of [
  ['non22',{code:1}],['reverted',{code:22,reverts:true}],['malformed response',{code:22,malformed:true}],['second token failure',{code:22,failAt:4}]
]) test(`HTS ${name} rolls entire association back`,()=>run(async c=>{
  const e=await fresh(c),address=await e.getAddress();await(await c.hts.setResponseCode(config.code)).wait();await(await c.hts.configure(config.failAt??0,config.reverts??false,config.malformed??false)).wait();const calls=await c.hts.calls();
  await rejects(e.associateRouteTokens.staticCall(ROUTE),e,'HTSAssociationFailed');
  const tx=await e.associateRouteTokens(ROUTE,{gasLimit:1000000n});await assert.rejects(tx.wait());assert.equal(await c.hts.calls(),calls);
  assert.equal(await c.hts.associated(address,await c.input.getAddress()),false);assert.equal(await c.hts.associated(address,await c.output.getAddress()),false);
  await(await c.hts.setResponseCode(22)).wait();await(await c.hts.configure(0,false,false)).wait();await(await e.associateRouteTokens(ROUTE)).wait();assert.equal(await c.hts.associated(address,await c.output.getAddress()),true);
}));
test('missing HTS code fails closed',()=>run(async c=>{
  const e=await fresh(c);await c.rpc.request({method:'evm_setAccountCode',params:[HTS,'0x']});await rejects(e.associateRouteTokens.staticCall(ROUTE),e,'HTSAssociationFailed');
}));
