import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assert, artifact, root, fixtures, manifest } from './helpers.mjs';

test('test suite consumes unchanged captured compiler and frozen fixture bytes',()=>{
  const input=JSON.parse(fs.readFileSync(path.join(root,'build','standard-input.json')));
  for(const [name,source] of Object.entries(input.sources))
    assert.equal(fs.readFileSync(path.join(root,name),'utf8'),source.content,`Stale compilation: ${name}`);
  assert.equal(input.settings.optimizer.enabled,true);assert.equal(input.settings.optimizer.runs,200);
  assert.equal(input.settings.viaIR,true);assert.equal(input.settings.evmVersion,'shanghai');
  assert.equal(input.settings.metadata.bytecodeHash,'none');
  const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  assert.equal(hash(path.join(fixtures,'corpus.json')),manifest.corpusSha256,'Corpus bytes changed');
  assert.equal(hash(path.join(root,'..','model','model.json')),manifest.artifactFileSha256);
  assert.equal(artifact('SentinelBNN').compilerVersion,'0.8.30+commit.73712a01.Emscripten.clang');
});
