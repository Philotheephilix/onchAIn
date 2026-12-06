import test from 'node:test';import assert from 'node:assert/strict';
import {checkedOAppArtifact} from '../scripts/live-adapter.mjs';
test('deployed runtime verification compares immutable-normalized full artifact not size alone',async()=>{
 const m=await import('../scripts/live-adapter.mjs');assert.equal(typeof m.verifyArtifactRuntime,'function','exact normalized runtime verification required');const a=checkedOAppArtifact('SepoliaPolicyMirrorOApp').artifact;assert.equal(m.verifyArtifactRuntime('0x'+a.evm.deployedBytecode.object,a),true);let code=a.evm.deployedBytecode.object;code=(code.startsWith('60')?'61':'60')+code.slice(2);assert.throws(()=>m.verifyArtifactRuntime('0x'+code,a),/runtime/);
});
