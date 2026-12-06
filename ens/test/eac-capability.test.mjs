import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import * as shared from '../../scripts/live-demo-coordinator.mjs';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
test('ENS capability absent/forged review fails before budget creation',async()=>{
 assert.equal(typeof shared.openEnsEacJournal,'function');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ens-capability-'));try{await assert.rejects(shared.openEnsEacJournal({stateDir:dir,chainId:11155111,address:'0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305',maxFeePerGas:4023160n,maxGasPerTx:200000n},{}));assert.equal(fs.existsSync(path.join(dir,'budget.json')),false);}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('ENS fence verifier rejects unrelated hold, fence nonce or missing continuation',()=>{
 assert.equal(typeof shared.validateEnsEacFence,'function');assert.throws(()=>shared.validateEnsEacFence([],{}),/ENS/);
 const prefix=JSON.parse(fs.readFileSync(new URL('../../.state/live-demo/budget.json',import.meta.url))).chains[11155111].records.slice(0,57);
 const proof={hash:'0x75bb610d0babad5d4696aac64cef7191d61e551d21bf4a63158083a875d8b435',nextNonce:52,actualWei:'1204687872000'};
 assert.equal(shared.validateEnsEacFence(prefix,proof).owner,'0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305');
 for(const mutate of [p=>p.find(r=>r.label==='ens:url-rebind:15').worstCaseWei='0',p=>p.find(r=>r.label==='ens:nonce-fence:51').nonce=52,p=>p.find(r=>r.label==='ens:recovery:27').state='reserved']){const p=structuredClone(prefix);mutate(p);assert.throws(()=>shared.validateEnsEacFence(p,proof),/ENS/);}
});
test('three shared nonce locks reject concurrent acquisition and release after failure',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ens-locks-'));const journals=['01','02','03'].map(n=>shared.openBudgetJournal({stateDir:dir,chainId:11155111,address:'0x'+n.repeat(20),maxFeePerGas:1n,maxGasPerTx:21000n}));
 try{await assert.rejects(shared.withNonceLane(journals[0],()=>shared.withNonceLane(journals[1],()=>shared.withNonceLane(journals[2],async()=>{for(const j of journals)await assert.rejects(shared.withNonceLane(j,async()=>{}),/EEXIST/);throw Error('check failure');}))),/check failure/);assert.equal(fs.readdirSync(dir).filter(f=>f.endsWith('.lock')).length,0);}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('scope-only exact priority does not trust forged public journal fields',()=>{
 assert.equal(typeof shared.exactPriorityFee,'function');assert.equal(shared.exactPriorityFee({maxFeePerGas:4023160n,maxPriorityFeePerGas:2n}),402316n);
});
