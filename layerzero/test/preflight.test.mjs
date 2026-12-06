import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../scripts/lib/',import.meta.url);
async function optional(name){try{return await import(new URL(name,root))}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND')return {};throw e}}
test('Hedera ABI quote is converted exactly once at RPC boundary',async()=>{
 const {rpcNativeValue}=await optional('hbar-units.mjs'); assert.equal(typeof rpcNativeValue,'function','unit conversion implementation required');
 assert.equal(rpcNativeValue(296,7n),70000000000n); assert.equal(rpcNativeValue(11155111,7n),7n);
 assert.throws(()=>rpcNativeValue(1,7n)); assert.throws(()=>rpcNativeValue(296,-1n)); assert.throws(()=>rpcNativeValue(296,7));
});
test('bounded bootstrap requires baseline receipt before Y then actual reverse quote',async()=>{
 const {validateBootstrap}=await optional('manifest.mjs'); assert.equal(typeof validateBootstrap,'function','bootstrap validator implementation required');
 const p={setupReady:true,pathwayVerified:true,provisionalReverse:{kind:'representative_endpoint',bytes:512,nativeFee:'7'},baseline:{version:'1',actualQuote:'7',exactValueSimulation:true}};
 assert.equal(validateBootstrap(p),'baseline_prepared');
 assert.throws(()=>validateBootstrap({...p,reverse:{evidenceId:'0x1',actualQuote:'7'}}));
 const receipt={status:1,guid:'0x'+'11'.repeat(32),destinationStatus:1,appliedVersion:'1',unitsReconciled:true};
 assert.equal(validateBootstrap({...p,baseline:{...p.baseline,receipt},y:{durable:true,status:1,provenance:1,evidenceId:'0x'+'22'.repeat(32)},reverse:{evidenceId:'0x'+'22'.repeat(32),actualQuote:'9'}}),'reverse_prepared');
});
test('dry-run uses authoritative budget as read-only consumer and fails closed',async()=>{
 const {checkBudget}=await optional('budget-adapter.mjs'); assert.equal(typeof checkBudget,'function','budget inspection implementation required');
 const h={ceilingTinybar:'6000000000',spentTinybar:'1937373166',pendingTinybar:'686682246',otherReservedTinybar:'1000000000'};
 const saved=JSON.stringify(h); assert.equal(checkBudget(296,h,100n).available,2375944588n); assert.equal(JSON.stringify(h),saved);
 assert.throws(()=>checkBudget(296,h,2375944589n)); assert.throws(()=>checkBudget(11155111,{},1n));
});
