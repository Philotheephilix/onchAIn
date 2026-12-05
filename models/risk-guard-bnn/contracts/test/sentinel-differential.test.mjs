import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { assert, artifact, chain, deploy, spine, corpus, manifest, payload, keccak256, AbiCoder,
  root, fixtures } from './helpers.mjs';

test('every independent Python vector matches evaluator raw ABI and true hidden traces', async () => {
  artifact('SentinelBNN'); artifact('SentinelTraceHarness');
  const c = await chain();
  const results = [];
  const proof = { version:1, mode:'local', chainId:31337, complete:false, testedCount:0, mismatchCount:0,
    modelHash:manifest.artifactSha256, schemaHash:manifest.schemaHash, corpusSha256:manifest.corpusSha256, results };
  const proofPath=path.join(root,'results','local-proof.json');
  try {
    const {bnn,store}=await spine(c); const h=(await deploy(c,'SentinelTraceHarness')).contract;
    const abi=AbiCoder.defaultAbiCoder();
    assert.ok(corpus.vectors.length>=1000);
    assert.equal(corpus.vectors.length,manifest.corpusCount);
    const block=await c.provider.getBlock('latest'); proof.blockNumber=block.number; proof.blockHash=block.hash;
    proof.dataContract=await store.contract.getAddress(); proof.bnn=await bnn.contract.getAddress();
    proof.inferenceRuntimeHash=keccak256(await c.provider.getCode(proof.bnn));
    for(const v of corpus.vectors){
      const words=v.words.map(BigInt);
      const input=abi.encode(['uint64[3]'],[words]);
      assert.equal(input,v.abiWords,`${v.id}: input ABI endianness`); assert.equal(keccak256(input),v.inputHash);
      const raw=await c.provider.call({to:proof.bnn,data:bnn.contract.interface.encodeFunctionData('evaluate',[words]),blockTag:block.number});
      const expected=abi.encode(['int32','uint16'],[v.margin,v.score]);
      assert.equal(raw,expected,`${v.id}: final raw ABI margin/score`);
      const trace=await h.trace(words,payload,{blockTag:block.number});
      for(const [index,name] of [[0,'hidden0'],[1,'hidden1']])
        assert.deepEqual(Array.from(trace[index],String),v[name],`${v.id}: ${name} packed words; Python dots=${v.layerDots[index]}`);
      assert.equal(trace[2],BigInt(v.outputDot),`${v.id}: outputDot`);
      assert.equal(trace[3],BigInt(v.margin),`${v.id}: trace margin`); assert.equal(trace[4],BigInt(v.score));
      results.push({id:v.id,words:v.words,inputHash:v.inputHash,rawReturn:raw,margin:v.margin,score:v.score});
      proof.testedCount++;
      if(proof.testedCount%100===0) console.log(`Exact evaluator + golden trace ${proof.testedCount}/${corpus.vectors.length}`);
    }
    assert.equal((await c.provider.getBlock(block.number)).hash,block.hash);
    proof.complete=true;
    console.log(`Differential complete: ${proof.testedCount}/${corpus.vectors.length}; math=${corpus.vectors.filter(v=>v.kind==='math').length}, semantic=${corpus.vectors.filter(v=>v.kind==='semantic').length}; zero mismatches`);
  } catch(e){proof.mismatchCount++;proof.error=String(e);throw e;}
  finally { fs.writeFileSync(proofPath,JSON.stringify(proof,null,2)); await c.rpc.disconnect(); }
});
