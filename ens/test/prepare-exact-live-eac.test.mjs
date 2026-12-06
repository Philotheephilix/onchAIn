import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ethers } from '../../uniswap/deploy/live-demo.mjs';
// Removing all-mission holds, changing restoration calldata, or overwriting a key must fail these tests.
const mod = await import('../scripts/prepare-exact-live-eac.mjs').catch(() => ({}));
const manifest = JSON.parse(fs.readFileSync(new URL('../../deployments/ens-live-directory.json', import.meta.url)));
const agents = ['0x70997970C51812dc3A010C7d01b50e0d17dc79C8','0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC'];
test('whole mission includes every mined cost and unresolved hold, even unknown states', () => {
  assert.equal(typeof mod.missionBudget, 'function');
  const budget = {version:1,chains:{11155111:{maxTotalWei:'40000000000000000',records:[{state:'mined',actualWei:'100'},{state:'reserved',worstCaseWei:'50'},{state:'fenced_superseded',worstCaseWei:'70',feeHoldWei:'70'},{state:'reconciled_not_submitted',worstCaseWei:'99'}]}}};
  const b = mod.missionBudget(budget, 20n, 30n);
  assert.equal(b.spentWei,'100'); assert.equal(b.heldWei,'120'); assert.equal(b.projectedWei,'270');
  budget.chains[11155111].records[0].actualWei='40000000000000000';
  assert.throws(() => mod.missionBudget(budget,20n,30n),/budget/);
});
test('exact candidate has 12 bounded operations, restoration and state-timed isolation checks', () => {
  assert.equal(typeof mod.exactOperations,'function');
  const c=mod.exactOperations(manifest,agents,['1','20'],[0n,0n],1000000000n,0n);
  assert.equal(c.operations.length,12);
  const abi=new ethers.Interface(['function grantSetterRoles(bytes,address)','function revokeRoles(uint256,uint256,address)','function multicall(bytes[])','function setText(bytes,string,string)']);
  for(let i=0;i<2;i++){
    const ops=c.operations.slice(i*6,i*6+6);
    assert.deepEqual(ops.map(o=>o.phase),['fund','grant','positive-write','canonical-restore','revoke','regrant']);
    assert.equal(ops[0].to,agents[i]); assert.equal(ops[0].valueWei,'200000000000000');
    assert.equal(ops[2].from,agents[i]);
    const grant=abi.parseTransaction({data:ops[1].data});assert.equal(grant.args[1],agents[i]);
    const inner=abi.parseTransaction({data:grant.args[0]});assert.equal(inner.args[1],'version');assert.equal(inner.args[2],'');
    const revoke=abi.parseTransaction({data:ops[4].data});assert.equal(revoke.args[0],BigInt(ethers.keccak256(ethers.toUtf8Bytes('version'))));assert.equal(revoke.args[1],16n);
    const restore=abi.parseTransaction({data:abi.parseTransaction({data:ops[3].data}).args[0][0]});assert.equal(restore.args[2],['1','20'][i]);
    assert.ok(ops.slice(1).every(o=>o.to!==manifest.rootResolver));
    assert.ok(c.checks.filter(x=>x.model===ops[1].model&&x.phase!=='deny-post-revoke').every(x=>x.afterOperation===ops[1].index));
    assert.equal(c.checks.find(x=>x.model===ops[1].model&&x.phase==='deny-post-revoke').afterOperation,ops[4].index);
  }
  assert.throws(()=>mod.exactOperations(manifest,[manifest.owner,agents[1]],['1','20'],[0n,0n],1000000000n,0n),/agent/);
});
test('reversed manifest children bind restoration, balance and snapshots by canonical model name', () => {
  assert.equal(typeof mod.canonicalChildren,'function');
  const reversed={...manifest,children:[...manifest.children].reverse()};
  const ordered=mod.canonicalChildren(reversed);
  assert.deepEqual(ordered.map(m=>m.name),['risk-bnn.onchainai.eth','bytechat.onchainai.eth']);
  const observations=Object.fromEntries(reversed.children.map(m=>[m.name,{name:m.name,version:m.name.startsWith('risk')?'1':'20',balance:m.name.startsWith('risk')?11n:22n}]));
  const snapshots=ordered.map(m=>observations[m.name]);
  const c=mod.exactOperations(reversed,agents,snapshots.map(s=>s.version),snapshots.map(s=>s.balance),1000000000n,0n);
  const abi=new ethers.Interface(['function multicall(bytes[])','function setText(bytes,string,string)']);
  for(const [i,name] of ['risk-bnn.onchainai.eth','bytechat.onchainai.eth'].entries()){
    const restored=c.operations.find(o=>o.model===name&&o.phase==='canonical-restore');
    const inner=abi.parseTransaction({data:abi.parseTransaction({data:restored.data}).args[0][0]});
    assert.equal(inner.args[2],observations[name].version);
    assert.equal(c.operations.find(o=>o.model===name&&o.phase==='fund').valueWei,String(200000000000000n-observations[name].balance));
    assert.equal(snapshots[i].name,name);
  }
});
test('admin-only owner fails restoration authorization before any model key write', async () => {
  assert.equal(typeof mod.requireOwnerRoles,'function');
  const abi=new ethers.Interface(['function hasRoles(uint256,uint256,address) view returns(bool)']);
  const calls=[];
  const provider={send:async(method,[request,blockTag])=>{assert.equal(method,'eth_call');assert.equal(blockTag,'0x123');const args=abi.parseTransaction({data:request.data}).args;calls.push({to:request.to,resource:args[0],role:args[1],owner:args[2]});return abi.encodeFunctionResult('hasRoles',[args[1]===(16n<<128n)]);}};
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ens-eac-owner-test-')),dir=path.join(root,'keys');
  try {
    await assert.rejects(async()=>{await mod.requireOwnerRoles(provider,mod.canonicalChildren(manifest),manifest.owner,'0x123');mod.modelKeys(dir);},/version setter/);
    assert.equal(fs.existsSync(dir),false);
    assert.equal(calls[1].resource,BigInt(ethers.keccak256(ethers.toUtf8Bytes('version'))));assert.equal(calls[1].role,16n);
    const both={send:async()=>abi.encodeFunctionResult('hasRoles',[true])};
    await mod.requireOwnerRoles(both,mod.canonicalChildren(manifest),manifest.owner,'0x123');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('keys are distinct, private, reused byte-for-byte and unsafe permissions refused', () => {
  assert.equal(typeof mod.modelKeys,'function');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ens-eac-test-'));
  try {const dir=path.join(root,'keys');const a=mod.modelKeys(dir);const before=a.map(x=>fs.readFileSync(x.file));const b=mod.modelKeys(dir);assert.notEqual(a[0].address,a[1].address);assert.deepEqual(a.map(x=>x.address),b.map(x=>x.address));assert.equal(fs.statSync(dir).mode&0o777,0o700);for(let i=0;i<2;i++){assert.equal(fs.statSync(a[i].file).mode&0o777,0o600);assert.deepEqual(fs.readFileSync(a[i].file),before[i]);}fs.chmodSync(a[0].file,0o644);assert.throws(()=>mod.modelKeys(dir),/permissions/);} finally {fs.rmSync(root,{recursive:true,force:true});}
});
