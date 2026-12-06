import { test } from 'node:test';
import { setup, assert, rejects, artifact, ethers, ROUTE, manifest } from './helpers.mjs';
async function run(fn){const c=await setup();try{await fn(c);}finally{await c.rpc.disconnect();}}
async function args(c){return [await c.bnn.getAddress(),await c.registry.getAddress(),await c.policy.getAddress(),await c.agent.getAddress(),await c.operator.getAddress(),await c.router.getAddress(),[[ROUTE,await c.input.getAddress(),await c.output.getAddress(),3000,100n,200n,50n,3600]]];}
async function configReject(c,a){const art=artifact('HederaRiskExecutor'),f=new ethers.ContractFactory(art.abi,art.bytecode,c.operator);const req=await f.getDeployTransaction(...a);await rejects(c.provider.call({...req,from:await c.operator.getAddress(),gasLimit:10000000n}),c.executor,'InvalidConfiguration');}
test('constructor rejects zero/code-less bindings, equal roles, empty/invalid/duplicate routes',()=>run(async c=>{
  const original=await args(c);
  for(const i of [0,1,2,3,4,5]) {const a=await args(c);a[i]=ethers.ZeroAddress;await configReject(c,a);}
  for(const i of [0,1,2,5]) {const a=await args(c);a[i]=await c.other.getAddress();await configReject(c,a);}
  const same=await args(c);same[3]=same[4];await configReject(c,same);
  const empty=await args(c);empty[6]=[];await configReject(c,empty);
  const dup=await args(c);dup[6].push([...dup[6][0]]);await configReject(c,dup);
  for(const [index,value] of [[0,ethers.ZeroHash],[1,ethers.ZeroAddress],[2,ethers.ZeroAddress],[1,await c.output.getAddress()],[1,await c.other.getAddress()],[2,await c.other.getAddress()],[4,0n],[5,0n],[5,99n],[6,101n],[7,0n]]) {
    const a=await args(c);a[6][0][index]=value;await configReject(c,a);
  }
}));
test('frozen mock path fee endian, recipient executor, deadline admitted expiry',()=>run(async c=>{
  const p=await c.pair();await(await c.execute(p)).wait();
  assert.equal(await c.router.lastPath(),ethers.solidityPacked(['address','uint24','address'],[await c.input.getAddress(),3000,await c.output.getAddress()]));
  assert.equal(await c.router.lastRecipient(),await c.executor.getAddress());assert.equal(await c.router.lastDeadline(),p.trade.ctx.expiresAt);
}));
test('fresh unassociated executor cannot execute admitted trade',()=>run(async c=>{
  const a=await args(c),nonce=await c.provider.getTransactionCount(await c.operator.getAddress()),address=ethers.getCreateAddress({from:await c.operator.getAddress(),nonce:nonce+1});
  const registry=await new ethers.ContractFactory(artifact('ContextRegistry').abi,artifact('ContextRegistry').bytecode,c.operator).deploy(await c.operator.getAddress(),manifest.artifactSha256,manifest.schemaHash,[address],[ROUTE],{gasLimit:10000000n});await registry.waitForDeployment();a[1]=await registry.getAddress();
  const e=await new ethers.ContractFactory(artifact('HederaRiskExecutor').abi,artifact('HederaRiskExecutor').bytecode,c.operator).deploy(...a,{gasLimit:10000000n});await e.waitForDeployment();assert.equal(await e.getAddress(),address);
  await(await e.setPaused(false)).wait();const obs=await c.context(888,{adapter:address}),trade=await c.context(304,{adapter:address});
  const oid=await registry.register.staticCall(obs);await(await registry.register(obs)).wait();const tid=await registry.register.staticCall(trade);await(await registry.register(trade)).wait();
  await rejects(e.connect(c.agent).executeProtectiveSwap.staticCall(oid,tid),e,'TokensNotAssociated');
}));
