import { test } from 'node:test';
import { setup, assert, vectors, ROUTE, ethers, artifact, spine, root } from './helpers.mjs';
import fs from 'node:fs';
import path from 'node:path';
test('real BNN fixtures recompute 304 safe / 520 defer / 888 risk',async()=>{
  const c=await setup(); try {for(const score of [304,520,888]) {const result=await c.bnn.evaluate(vectors[score].words); assert.equal(result.score,BigInt(score)); assert.equal(result.margin,BigInt(vectors[score].margin));}}finally{await c.rpc.disconnect();}
});
for(const score of [888,520]) test(`BNN ${score} observation executes distinct BNN-safe protective swap with positive deltas`,async()=>{
  const c=await setup(); try {
    const p=await c.pair(score),before=await c.snapshot(p);
    assert.equal(await c.preview(p),80n);
    const receipt=await(await c.execute(p)).wait(); assert.equal(receipt.status,1);
    assert.ok(receipt.gasUsed<=10000000n,`Mock full action target: ${receipt.gasUsed}`);
    const after=await c.snapshot(p); assert.equal(before.input-after.input,40n); assert.equal(after.output-before.output,80n);
    assert.equal(after.consumed,true); assert.equal(await c.registry.consumed(p.observation.id),false);
    assert.equal(after.budget[1],40n); assert.equal(after.allowance,0n);
    const event=receipt.logs.map(l=>{try{return c.executor.interface.parseLog(l);}catch{return null;}}).find(l=>l?.name==='ProtectiveSwapExecuted');
    assert.ok(event); assert.equal(event.args.observationId,p.observation.id); assert.equal(event.args.tradeContextId,p.trade.id); assert.equal(event.args.observationScore,BigInt(score)); assert.equal(event.args.tradeScore,304n);
    fs.mkdirSync(path.join(root,'results'),{recursive:true}); fs.writeFileSync(path.join(root,`results/local-action-${score}.json`),JSON.stringify({localOnly:true,mockRouter:true,chainId:31337,receiptStatus:receipt.status,gasUsed:String(receipt.gasUsed),observationScore:score,tradeScore:304,inputDelta:'40',outputDelta:'80'},null,2));
  }finally{await c.rpc.disconnect();}
});
test('shared contracts byte-for-byte equal committed spine, executor no escape hatches',()=>{
  for(const name of ['SentinelBNN','ContextRegistry','ModelStore']) {
    const a=artifact(name),f=JSON.parse(fs.readFileSync(path.join(spine,'build',`${name}.json`))); assert.equal(a.bytecode,f.bytecode); assert.equal(a.deployedBytecode,f.deployedBytecode);
  }
  const funcs=artifact('HederaRiskExecutor').abi.filter(x=>x.type==='function').map(x=>x.name);
  assert.ok(!funcs.some(n=>/withdraw|multicall|setRoute|setLimit|transfer|upgrade/.test(n)));
  const router=new ethers.Interface(artifact('ISaucerSwapV2').abi); assert.equal(router.getFunction('exactInput').selector,ethers.id('exactInput((bytes,address,uint256,uint256,uint256))').slice(0,10));
});
