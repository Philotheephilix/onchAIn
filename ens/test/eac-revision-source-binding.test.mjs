import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import * as prep from '../scripts/prepare-exact-live-eac.mjs';import * as execution from '../scripts/execute-live-eac.mjs';
const sha=b=>'0x'+crypto.createHash('sha256').update(b).digest('hex');
test('revision active binding accepts actual new source pins, preserves old pins only as history',()=>{
 assert.equal(typeof prep.bindRevisionSources,'function');assert.equal(typeof execution.validateRevisionSourceBinding,'function');
 const root=new URL('../../',import.meta.url),names=['ens/scripts/prepare-exact-live-eac.mjs','ens/scripts/execute-live-eac.mjs'];const pins=Object.fromEntries(names.map(f=>[f,sha(fs.readFileSync(new URL(f,root)))]));
 const old={sourceHashes:{'ens/scripts/prepare-exact-live-eac.mjs':'0x'+'11'.repeat(32)},sourceReview:{sha256:'0x'+'22'.repeat(32)},authority:{owner:'0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305'},agentAddresses:['0x44564E7BF95F058184DFb6C44B52275B74DE04D1','0x8ed99252ba1ee93C2DcfB5dA9bFA1C57B3C28834']};
 const review={verdict:'PASS',reviewerModel:'fable',scope:'ens-eac-revision-source',sourceHashes:pins};const bytes=Buffer.from(JSON.stringify(review));const revised=prep.bindRevisionSources(old,pins,review,sha(bytes));
 assert.deepEqual(revised.sourceHashes,pins);assert.deepEqual(revised.historicalPreparation.sourceHashes,old.sourceHashes);execution.validateRevisionSourceBinding(revised,review,sha(bytes));assert.throws(()=>execution.validateRevisionSourceBinding(revised,{...review,sourceHashes:old.sourceHashes},sha(bytes)));assert.throws(()=>execution.validateRevisionSourceBinding({...revised,sourceHashes:old.sourceHashes},review,sha(bytes)));
});
