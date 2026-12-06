import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';import * as mod from '../scripts/execute-live-eac.mjs';
const c=JSON.parse(fs.readFileSync(new URL('../../.state/live-demo/ens-eac-candidate.json',import.meta.url)));
const manifest=JSON.parse(fs.readFileSync(new URL('../../deployments/ens-live-directory.json',import.meta.url)));
test('preservation completeness rejects empty, missing, duplicate or altered candidate records',()=>{
 assert.equal(typeof mod.requiredPreservation,'function');const records=mod.requiredPreservation(c,manifest,[]);assert.ok(records.length>15);mod.validatePreservation(c,manifest,records,[]);assert.throws(()=>mod.validatePreservation(c,manifest,[],[]));assert.throws(()=>mod.validatePreservation(c,manifest,records.slice(1),[]));assert.throws(()=>mod.validatePreservation(c,manifest,[...records,records[0]],[]));const changed=structuredClone(records);changed[0].value='altered';assert.throws(()=>mod.validatePreservation(c,manifest,changed,[]));
});
test('signed boundary rejects arbitrary journal hashes and mutated persisted intent before wire',async()=>{
 assert.equal(typeof mod.validateDurableBoundary,'function');const root=fs.mkdtempSync(path.join(os.tmpdir(),'ens-intent-')),dir=path.join(root,'signed-intents');fs.mkdirSync(dir,{mode:0o700});
 try{const w=new ethers.Wallet('0x'+'11'.repeat(32)),expected={from:w.address,to:w.address,chainId:11155111,nonce:0,type:2,data:'0x',value:'0',gasLimit:'21000',maxFeePerGas:'4023160',maxPriorityFeePerGas:'2',accessList:[]};const unsigned=ethers.Transaction.from({...expected,from:undefined}).unsignedHash;const raw=await w.signTransaction({...expected,from:undefined}),hash=ethers.keccak256(raw),r={preparedIntentHash:unsigned,signedIntentHash:hash,transactionHash:hash};fs.writeFileSync(path.join(dir,hash+'.json'),JSON.stringify({version:1,raw,hash,preparedIntentHash:unsigned,sender:w.address}),{mode:0o600});mod.validateDurableBoundary(root,r,expected);assert.throws(()=>mod.validateDurableBoundary(root,{...r,preparedIntentHash:'0x'+'aa'.repeat(32)},expected));fs.writeFileSync(path.join(dir,hash+'.json'),JSON.stringify({version:1,raw,hash,preparedIntentHash:unsigned,sender:c.agentAddresses[0]}));assert.throws(()=>mod.validateDurableBoundary(root,r,expected));}finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('restoration status becomes unknown before write and remains unknown until real readback',()=>{
 assert.equal(typeof mod.restorationStatus,'function');const status={};mod.restorationStatus(status,c.operations[2],'attempt');assert.equal(status[c.models[0].name],'unknown');mod.restorationStatus(status,c.operations[3],'attempt');assert.equal(status[c.models[0].name],'unknown');mod.restorationStatus(status,c.operations[3],'verified');assert.equal(status[c.models[0].name],'canonical_verified');
});
test('grant timed denial cannot pass absent positive role evidence at exact receipt/latest block',async()=>{
 const abi=new ethers.Interface(['function hasRoles(uint256,uint256,address) view returns(bool)','error EACUnauthorizedAccountRoles(uint256,uint256,address)']);let deniedCalls=0;
 const provider={getBlock:async()=>({number:100,hash:'0x'+'44'.repeat(32)}),send:async()=>abi.encodeFunctionResult('hasRoles',[false]),call:async()=>{deniedCalls++;throw {code:'CALL_EXCEPTION',data:abi.encodeErrorResult('EACUnauthorizedAccountRoles',[BigInt(c.versionResource),16n,c.agentAddresses[0]])};}};
 await assert.rejects(mod.runTimedChecks(provider,c,1,{blockNumber:100,blockHash:'0x'+'44'.repeat(32),hash:'0x'+'55'.repeat(32)}),/role proof/);assert.equal(deniedCalls,0);
});
