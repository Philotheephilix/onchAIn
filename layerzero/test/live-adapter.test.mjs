import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {ethers} from 'ethers6';
const moduleUrl=new URL('../scripts/live-adapter.mjs',import.meta.url);
const load=async()=>{try{return await import(moduleUrl)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND')return {};throw e}};
test('execution adapter is present and rejects author booleans as financial review',async()=>{
 const m=await load();assert.equal(typeof m.validateReview,'function','review hash gate required');
 assert.throws(()=>m.validateReview({approved:true},{}),/review/);
});
test('durable execution uses real shared reservation and retains unresolved holds',async()=>{
 const m=await load();assert.equal(typeof m.executeTransaction,'function','real durable execution required');
 const {openBudgetJournal}=await import('../../scripts/live-demo-coordinator.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lz-budget-')); const wallet=ethers.Wallet.createRandom();
 const journal=openBudgetJournal({stateDir:dir,chainId:296,address:wallet.address,maxFeePerGas:1n,maxGasPerTx:15000000n});
 journal.reserve('existing:hedera:held',100n,false,6866822460000000000n,3);
 const before=fs.readFileSync(path.join(dir,'budget.json'),'utf8');
 await assert.rejects(m.executeTransaction({journal,plan:{},review:{approved:true}}));
 assert.equal(fs.readFileSync(path.join(dir,'budget.json'),'utf8'),before);fs.rmSync(dir,{recursive:true});
});
test('option decoder rejects native value, undergas and oversized payload without local cap inflation',async()=>{
 const m=await load();assert.equal(typeof m.validateOptions,'function','official type3 option validation required');
 const options=ethers.concat(['0x000301001101',ethers.zeroPadValue(ethers.toBeHex(8000000n),16)]);
 assert.equal(m.validateOptions(options,6231816n,6528,10000).receiveGas,8000000n);
 assert.throws(()=>m.validateOptions(options,8000001n,6528,10000),/gas/);
 assert.throws(()=>m.validateOptions(options,1n,6528,6000),/size/);
 assert.throws(()=>m.validateOptions(options+'00',1n,512,10000),/option/);
});
test('plan digest binds calldata nonce fee value and source pins',async()=>{
 const m=await load();assert.equal(typeof m.planHash,'function','canonical public plan digest required');
 const p={chainId:296,nonce:9,value:'70000000000',data:'0x12',sourcePins:{a:'abc'}};
 assert.equal(m.planHash(p),m.planHash({...p,sourcePins:{a:'abc'}}));assert.notEqual(m.planHash(p),m.planHash({...p,value:'7'}));
});
