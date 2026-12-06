import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const preflightUrl=new URL('../scripts/preflight.mjs',import.meta.url);
test('executor quote uses pinned four-argument ABI and worker-only bytes not Type3 header',()=>{
 const text=fs.readFileSync(preflightUrl,'utf8');
 assert.ok(text.includes('getFee(uint32,address,uint256,bytes)'),'pinned Executor ABI required');
 assert.ok(text.includes('ethers.dataSlice(options,2)'),'MessageLib separates Type3 header before executor quote');
});
test('operator pairing rejects confirmation mismatch and wrong operator identities',async()=>{
 const {assertOperatorPair}=await import(preflightUrl);const u={confirmations:'2',requiredDVNCount:1,optionalDVNCount:0,optionalDVNThreshold:0,dvns:[{operator:'layerzero-labs'}]};
 const a={localEid:40285,remoteEid:40161,sendUln:{...u,confirmations:'1'},receiveUln:u},b={localEid:40161,remoteEid:40285,sendUln:u,receiveUln:{...u,confirmations:'1'}};assert.equal(assertOperatorPair(a,b),true);
 assert.throws(()=>assertOperatorPair(a,{...b,receiveUln:{...u,confirmations:'3'}}),/confirmation/);
 assert.throws(()=>assertOperatorPair(a,{...b,receiveUln:{...u,dvns:[{operator:'unknown'}]}}),/operator/);
});
