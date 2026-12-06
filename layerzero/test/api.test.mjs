import test from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../scripts/compile.mjs';
test('production OApps expose only approved source/mirror setup and evidence APIs',()=>{
 const c=compile();
 const source=Object.values(c).flatMap(x=>Object.entries(x)).find(([n])=>n==='HederaPolicySourceOApp')?.[1];
 const mirror=Object.values(c).flatMap(x=>Object.entries(x)).find(([n])=>n==='SepoliaPolicyMirrorOApp')?.[1];
 assert.ok(source,'source OApp implementation required'); assert.ok(mirror,'mirror OApp implementation required');
 const names=a=>a.abi.filter(x=>x.type==='function').map(x=>x.name);
 for(const n of ['commitPolicy','quotePolicy','sendPolicy','getReceivedEvidence','finalizeSetup','setupReady','localConfigHash']) assert.ok(names(source).includes(n));
 for(const n of ['policyState','bindEvidenceSource','recordRejectedEvaluation','quoteEvidence','sendEvidence','finalizeSetup','setupReady']) assert.ok(names(mirror).includes(n));
 assert.ok(!names(mirror).includes('install')); assert.ok(!names(mirror).includes('commitPolicy'));
});
