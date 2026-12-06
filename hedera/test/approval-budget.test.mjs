import { test } from 'node:test';
import { setup, assert, rejects, ROUTE, ethers, manifest } from './helpers.mjs';
async function run(fn){const c=await setup();try{await fn(c);}finally{await c.rpc.disconnect();}}
async function approve(c,p,expiry=p.trade.ctx.expiresAt){const d=await c.executor.actionDigest(p.observation.id,p.trade.id);await(await c.executor.approveAction(d,expiry)).wait();return d;}
async function deny(c,p,error){const before=await c.snapshot(p);await rejects(c.preview(p),c.executor,error);assert.deepEqual(await c.snapshot(p),before);}
test('action cap100 exact succeeds with approval; 101 fails even approved',()=>run(async c=>{
  const exact=await c.pair(888,{amountIn:100n});await approve(c,exact);await(await c.execute(exact)).wait();
  const over=await c.pair(888,{amountIn:101n});await approve(c,over);await deny(c,over,'ActionCapExceeded');
}));
test('epoch cap200 exact succeeds; plus1 fails even approved',()=>run(async c=>{
  for(let i=0;i<2;i++){const p=await c.pair(888,{amountIn:100n});await approve(c,p);await(await c.execute(p)).wait();}
  assert.equal((await c.executor.budgetState(ROUTE))[1],200n);
  const p=await c.pair(888,{amountIn:1n,minAmountOut:1n});await deny(c,p,'EpochCapExceeded');
}));
test('epoch rollover resets available budget without resetting frozen limits',()=>run(async c=>{
  for(let i=0;i<2;i++){const p=await c.pair(888,{amountIn:100n});await approve(c,p);await(await c.execute(p)).wait();}
  const before=await c.executor.budgetState(ROUTE);await c.rpc.request({method:'evm_increaseTime',params:[3601]});await c.rpc.request({method:'evm_mine',params:[]});
  const fresh=await c.executor.budgetState(ROUTE);assert.ok(fresh[0]>before[0]);assert.equal(fresh[1],0n);assert.deepEqual(Array.from(fresh).slice(2),[100n,200n,50n]);
  const p=await c.pair();await(await c.execute(p)).wait();assert.equal((await c.executor.budgetState(ROUTE))[1],40n);
}));
test('approval threshold50 exact bypasses approval; 51 requires approval',()=>run(async c=>{
  const exact=await c.pair(888,{amountIn:50n});await(await c.execute(exact)).wait();const over=await c.pair(888,{amountIn:51n});await deny(c,over,'ApprovalRequired');
}));
test('above threshold60 missing approval rejects before reservation',()=>run(async c=>{await deny(c,await c.pair(888,{amountIn:60n}),'ApprovalRequired');}));
test('approval single-use: valid executes, clears, replay and reapprove spent digest rejected',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),d=await approve(c,p);assert.ok(await c.executor.approvals(d)>0n);await(await c.execute(p)).wait();assert.equal(await c.executor.approvals(d),0n);
  await rejects(c.executor.approveAction.staticCall(d,p.trade.ctx.expiresAt),c.executor,'ApprovalAlreadyUsed');await deny(c,p,'InvalidContext');
}));
test('only independent operator approves, expired/zero digest approval rejected',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),d=await c.executor.actionDigest(p.observation.id,p.trade.id);
  await rejects(c.executor.connect(c.agent).approveAction.staticCall(d,p.trade.ctx.expiresAt),c.executor,'NotOperator');
  await rejects(c.executor.approveAction.staticCall(ethers.ZeroHash,p.trade.ctx.expiresAt),c.executor,'InvalidApproval');
  await rejects(c.executor.approveAction.staticCall(d,1n),c.executor,'InvalidApproval');
}));
test('expired stored approval cannot execute, retains budget/context',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),now=BigInt((await c.provider.getBlock('latest')).timestamp);await approve(c,p,now+10n);
  await c.rpc.request({method:'evm_increaseTime',params:[11]});await c.rpc.request({method:'evm_mine',params:[]});await deny(c,p,'ApprovalRequired');
}));
test('approval wrong digest cannot execute',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n});await(await c.executor.approveAction(ethers.id('unrelated'),p.trade.ctx.expiresAt)).wait();await deny(c,p,'ApprovalRequired');
}));
test('policy version change invalidates prior exact approval',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),d=await approve(c,p),until=BigInt((await c.provider.getBlock('latest')).timestamp+3600);
  await(await c.policy.setState(2,until,488,manifest.artifactSha256,manifest.schemaHash)).wait();assert.notEqual(await c.executor.actionDigest(p.observation.id,p.trade.id),d);await deny(c,p,'ApprovalRequired');
}));
test('action digest exact ABI binds every chain/executor/context/route/amount/minimum/expiry/version field',()=>run(async c=>{
  const p=await c.pair(888,{amountIn:60n}),d=await c.executor.actionDigest(p.observation.id,p.trade.id),a=p.trade.ctx;
  const types=['string','uint256','address','bytes32','bytes32','bytes32','uint256','uint256','uint64','uint64'];
  const values=['SENTINEL_ACTION_V1',31337,await c.executor.getAddress(),p.observation.id,p.trade.id,ROUTE,a.amountIn,a.minAmountOut,a.expiresAt,1];
  const coder=ethers.AbiCoder.defaultAbiCoder();assert.equal(d,ethers.keccak256(coder.encode(types,values)));
  for(const [idx,v] of [[1,296],[2,await c.other.getAddress()],[3,ethers.id('other')],[4,ethers.id('other')],[5,ethers.id('other')],[6,61n],[7,21n],[8,a.expiresAt+1n],[9,2]]) {
    const changed=[...values];changed[idx]=v;assert.notEqual(d,ethers.keccak256(coder.encode(types,changed)));
  }
  for(const change of [{amountIn:61n},{minAmountOut:21n},{expiresAt:a.expiresAt+1n}]) {
    const trade=await c.register(304,{amountIn:60n,...change});await approve(c,p);await deny(c,{observation:p.observation,trade},'ApprovalRequired');
  }
}));
test('unknown route budget query rejected',()=>run(async c=>{await rejects(c.executor.budgetState(ethers.id('unknown')),c.executor,'UnknownRoute');}));
