// Canonical pinned Sepolia fork replay ONLY. Never loads keys, writes live journals or submits live transactions.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
import {createResolutionClient} from '../src/infrastructure.mjs';import {readRecord} from '../src/resolve.mjs';
import {proposeCandidateRevision} from '../scripts/prepare-exact-live-eac.mjs';
import {validateCandidate,runTimedChecks,validateFeeGas} from '../scripts/execute-live-eac.mjs';
const ROOT=new URL('../../',import.meta.url),rpc='https://ethereum-sepolia-rpc.publicnode.com';
const candidate=JSON.parse(fs.readFileSync(new URL('.state/live-demo/ens-eac-candidate.json',ROOT)));
const binary=new URL('ens/node_modules/@foundry-rs/anvil-darwin-arm64/bin/anvil',ROOT).pathname;
test('pinned canonical fork replays exact12 and30 checks with actual resolver state', {timeout:240000},async()=>{
 assert.equal(process.env.RUN_ENS_CANONICAL_FORK,'1','Explicit fork-only opt-in required');validateCandidate(candidate);
 const live=new ethers.JsonRpcProvider(rpc);let server,local;
 try {
  const block=await live.getBlock('latest');assert.ok(block.baseFeePerGas>0n);assert.equal((await live.getBlock(block.number)).hash,block.hash);
  const liveFees=await live.getFeeData();const actualBalances=await Promise.all(candidate.agentAddresses.map(a=>live.getBalance(a,'pending')));const proposedFee=liveFees.maxFeePerGas*2n,proposedPriority=liveFees.maxPriorityFeePerGas;for(const o of candidate.operations){o.maxFeePerGas=String(proposedFee);o.maxPriorityFeePerGas=String(proposedPriority);o.worstCaseFeeWei=String(BigInt(o.gasLimit)*proposedFee);if(o.phase==='fund'){const i=candidate.agentAddresses.indexOf(o.to),write=candidate.operations.find(w=>w.model===o.model&&w.phase==='positive-write');const shortfall=BigInt(write.gasLimit)*proposedFee-actualBalances[i];o.valueWei=String(shortfall>0n?shortfall:0n);}}
  server=spawn(binary,['--fork-url',rpc,'--fork-block-number',String(block.number),'--chain-id','11155111','--port','18549','--silent'],{stdio:['ignore','pipe','pipe']});
  let stderr='';server.stderr.on('data',b=>{stderr+=b.toString();});
  local=new ethers.JsonRpcProvider('http://127.0.0.1:18549');
  let ready=false;for(let i=0;i<120;i++){if(server.exitCode!==null)throw Error('Anvil exited: '+stderr.slice(0,300));try{await local.send('eth_chainId',[]);ready=true;break;}catch{await new Promise(r=>setTimeout(r,250));}}assert.equal(ready,true,'Local fork ready');
  const actors=[candidate.authority.owner,...candidate.agentAddresses];
  // Impersonation/owner solvency injection is local-only test machinery, never live permission proof.
  for(const actor of actors)await local.send('anvil_impersonateAccount',[actor]);
  await local.send('anvil_setBalance',[actors[0],ethers.toQuantity(1000000000000000000n)]);
  const abi=new ethers.Interface(['function text(bytes32,string) view returns(string)','function hasRoles(uint256,uint256,address) view returns(bool)']);
  const resource=BigInt(candidate.versionResource),operations=[],checks=[];
  for(const o of candidate.operations){
   const request={from:o.from,to:o.to,data:o.data,value:ethers.toQuantity(BigInt(o.valueWei)),gas:ethers.toQuantity(BigInt(o.gasLimit)),maxFeePerGas:ethers.toQuantity(BigInt(o.maxFeePerGas)),maxPriorityFeePerGas:ethers.toQuantity(BigInt(o.maxPriorityFeePerGas)),type:'0x2'};
   const pending=await local.getBlock('pending');assert.ok(pending.baseFeePerGas>0n);const estimate=BigInt(await local.send('eth_estimateGas',[request]));validateFeeGas(o,{baseFeePerGas:pending.baseFeePerGas,maxFeePerGas:pending.baseFeePerGas*2n+BigInt(o.maxPriorityFeePerGas)},estimate);
    const hash=await local.send('eth_sendTransaction',[request]);const receipt=await local.waitForTransaction(hash);assert.equal(receipt.status,1);assert.ok(receipt.gasUsed<=BigInt(o.gasLimit));
   operations.push({index:o.index,phase:o.phase,model:o.model,estimateGas:String(estimate),gasUsed:String(receipt.gasUsed),gasLimit:o.gasLimit,baseFeePerGas:String(pending.baseFeePerGas),effectiveGasPrice:String(receipt.gasPrice),transactionHash:hash,status:receipt.status});
   checks.push(...await runTimedChecks(local,candidate,o.index,receipt));
   const m=candidate.models.find(m=>m.name===o.model),node=ethers.namehash(m.name);
   if(o.phase==='positive-write'||o.phase==='canonical-restore'||o.phase==='regrant'){
    const v=(await readRecord(createResolutionClient('http://127.0.0.1:18549'),m.name,'text','version',BigInt(receipt.blockNumber))).value;assert.equal(v,o.phase==='positive-write'?`eac-live-${m.name.split('.')[0]}`:candidate.canonicalVersions[candidate.models.indexOf(m)]);
   }
   if(['grant','revoke','regrant'].includes(o.phase)){const raw=await local.call({to:m.resolver,data:abi.encodeFunctionData('hasRoles',[resource,16n,m.agent])});assert.equal(abi.decodeFunctionResult('hasRoles',raw)[0],o.phase!=='revoke');}
  }
  assert.equal(operations.length,12);assert.equal(new Set(checks.map(c=>`${c.model}/${c.phase}/${c.protectedKey}`)).size,30);
  const finalStates=[];for(const model of candidate.models){const record=await readRecord(createResolutionClient('http://127.0.0.1:18549'),model.name,'text','version',BigInt((await local.getBlock('latest')).number));finalStates.push({name:model.name,resolver:record.resolver,version:record.value,versionRole:abi.decodeFunctionResult('hasRoles',await local.call({to:model.resolver,data:abi.encodeFunctionData('hasRoles',[resource,16n,model.agent])}))[0]});}
  const digest=f=>'0x'+crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  const evidence={version:1,pass:true,evidenceDomain:'CANONICAL_FORK_ONLY',mode:'LATEST_CANONICAL_NONZERO_FEE_FORK_ONLY_NOT_LIVE_EVIDENCE',candidateSha256:digest(new URL('.state/live-demo/ens-eac-candidate.json',ROOT)),revisionFeeOnly:true,observedMaxFeePerGas:String(liveFees.maxFeePerGas),proposedMaxFeePerGas:String(proposedFee),proposedPriorityFeePerGas:String(proposedPriority),actualAgentBalancesWei:actualBalances.map(String),replayedOperations:candidate.operations,sourceHashes:{'ens/test/eac-latest-fork.acceptance.mjs':digest(new URL('ens/test/eac-latest-fork.acceptance.mjs',ROOT)),'ens/scripts/execute-live-eac.mjs':digest(new URL('ens/scripts/execute-live-eac.mjs',ROOT))},forkBlock:block.number,forkBaseFeePerGas:String(block.baseFeePerGas),baseFeeOverride:false,forkBlockHash:block.hash,impersonation:true,ownerBalanceInjected:true,operationCount:12,uniqueCheckCount:30,checkCount:30,canonicalRestoration:true,operations,checks,finalStates};
  fs.writeFileSync(new URL('ens/results/eac-latest-staged-evidence.json',ROOT),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({evidencePath:new URL('ens/results/eac-latest-staged-evidence.json',ROOT).pathname,evidenceSha256:digest(new URL('ens/results/eac-latest-staged-evidence.json',ROOT)),forkBlock:block.number,operationCount:12,checkCount:30},null,2));
 }finally{live.destroy();if(local)local.destroy();if(server)server.kill('SIGTERM');}
});
