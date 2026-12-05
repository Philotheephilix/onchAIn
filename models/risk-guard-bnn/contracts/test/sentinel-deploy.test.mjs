import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { assert, artifact, chain, spine, corpus, manifest, runtime, keccak256, root, payload } from './helpers.mjs';

test('one compile artifact yields byte-identical runtimes at two distinct LOCAL store addresses',async()=>{
  const a=artifact('SentinelBNN'); const before=fs.readFileSync(path.join(root,'build','SentinelBNN.json'));
  const c=await chain();
  try{
    const x=await spine(c); const y=await spine(c);
    const xa=await x.bnn.contract.getAddress(),ya=await y.bnn.contract.getAddress();
    const xd=await x.store.contract.getAddress(),yd=await y.store.contract.getAddress();
    assert.notEqual(xa,ya);assert.notEqual(xd,yd);
    const xc=await c.provider.getCode(xa),yc=await c.provider.getCode(ya);
    assert.equal(xc,yc);assert.equal(xc,a.deployedBytecode);assert.equal(keccak256(xc),a.runtimeHash);
    assert.equal(await c.provider.getCode(xd),runtime);assert.equal(await c.provider.getCode(yd),runtime);
    for(const [b,pointer] of [[x.bnn.contract,xd],[y.bnn.contract,yd]]){
      assert.equal(await b.dataContract(),pointer);assert.equal(await b.modelHash(),manifest.artifactSha256);
      assert.equal(await b.schemaHash(),manifest.schemaHash);assert.equal(await b.dataRuntimeHash(),manifest.dataRuntimeHash);
      assert.equal(await b.evaluate.staticCall([0,0,0]).then(r=>r[0]),BigInt(corpus.vectors[0].margin));
    }
    assert.deepEqual(fs.readFileSync(path.join(root,'build','SentinelBNN.json')),before);
    assert.deepEqual(a.immutableReferences,{});assert.deepEqual(a.linkReferences,{});
    assert.equal(JSON.parse(fs.readFileSync(path.join(root,'build','compile-manifest.json'))).compileCount,1);
    const gas=[];
    for(const v of [corpus.vectors[0],corpus.vectors[1],corpus.vectors.find(v=>v.kind==='semantic'),
      ...Object.values(corpus.semanticZones).map(id=>corpus.vectors.find(v=>v.id===id))]){
      const data=x.bnn.contract.interface.encodeFunctionData('evaluate',[v.words.map(BigInt)]);
      const estimate=await c.provider.estimateGas({from:await c.signer.getAddress(),to:xa,data});
      assert.ok(estimate<=10000000n,`Evaluation gas target ${v.id}: ${estimate}`);
      const tx=await c.signer.sendTransaction({to:xa,data,gasLimit:estimate+10000n});const receipt=await tx.wait();
      assert.equal(receipt.status,1);assert.ok(receipt.gasUsed<=10000000n);
      gas.push({id:v.id,estimate:estimate.toString(),actualTxGas:receipt.gasUsed.toString()});
    }
    const result={mode:'local',chainId:31337,compileCount:1,runtimeIdentity:true,
      inferenceAddresses:[xa,ya],dataAddresses:[xd,yd],inferenceRuntimeHash:keccak256(xc),
      dataRuntimeHash:keccak256(runtime),inferenceRuntimeBytes:(xc.length-2)/2,dataRuntimeBytes:(runtime.length-2)/2,
      gas,deployments:[x,y].map(s=>({dataGas:s.store.receipt.gasUsed.toString(),bnnGas:s.bnn.receipt.gasUsed.toString(),
        dataInitcodeBytes:s.store.initcodeBytes,bnnInitcodeBytes:s.bnn.initcodeBytes}))};
    fs.writeFileSync(path.join(root,'results','local-runtime-identity.json'),JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,null,2));
  }finally{await c.rpc.disconnect();}
});
