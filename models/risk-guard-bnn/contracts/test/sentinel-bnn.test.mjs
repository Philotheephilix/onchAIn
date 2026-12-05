import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { assert, artifact, chain, deploy, spine, rejectsDeployment, manifest, payload, runtime,
  keccak256, root } from './helpers.mjs';

test('constructor rejects untrusted, malformed and identity-free model stores', async () => {
  artifact('SentinelBNN');
  const c = await chain();
  try {
    const args = [manifest.dataRuntimeHash, manifest.artifactSha256, manifest.schemaHash];
    for (const address of ['0x' + '0'.repeat(40), await c.signer.getAddress()])
      await rejectsDeployment(c, 'SentinelBNN', [address, ...args], 'InvalidRuntimeSize');
    const valid = await deploy(c, 'ModelStore', [payload]);
    const address = await valid.contract.getAddress();
    await rejectsDeployment(c, 'SentinelBNN', [address, '0x'+'11'.repeat(32), ...args.slice(1)], 'InvalidCodehash');
    for (const which of [1, 2]) {
      const hashes = [...args]; hashes[which] = '0x'+'00'.repeat(32);
      await rejectsDeployment(c, 'SentinelBNN', [address, ...hashes], 'ZeroIdentity');
    }
    for (const size of [9937, 9939]) {
      const bytes = Buffer.alloc(size); const s = await deploy(c, 'ModelStore', ['0x'+bytes.toString('hex')]);
      await rejectsDeployment(c, 'SentinelBNN', [await s.contract.getAddress(), ...args], 'InvalidRuntimeSize');
    }
    const badPrefix = '0x01' + runtime.slice(4);
    const raw = await deploy(c, 'RawRuntimeStore', [badPrefix]);
    await rejectsDeployment(c, 'SentinelBNN', [await raw.contract.getAddress(), keccak256(badPrefix), ...args.slice(1)], 'InvalidStopPrefix');
    for (const [offset, value] of [[9232,-193], [9232,194], [9744,-257], [9744,258], [9936,-97], [9936,98]]) {
      const bytes = Buffer.from(payload.slice(2), 'hex'); bytes.writeInt16LE(value, offset);
      const p = '0x'+bytes.toString('hex'); const s = await deploy(c, 'ModelStore', [p]);
      await rejectsDeployment(c, 'SentinelBNN', [await s.contract.getAddress(), keccak256('0x00'+p.slice(2)), ...args.slice(1)], 'ThresholdOutOfRange');
    }
    const padded = Buffer.from(payload.slice(2), 'hex'); padded[9231] = 128;
    const p = '0x'+padded.toString('hex'); const s = await deploy(c, 'ModelStore', [p]);
    await rejectsDeployment(c, 'SentinelBNN', [await s.contract.getAddress(), keccak256('0x00'+p.slice(2)), ...args.slice(1)], 'NonZeroOutputPadding');
  } finally { await c.rpc.disconnect(); }
});

test('primitive math preserves signed comparisons, LE, bit order, low32 mask and clamps', async () => {
  artifact('SentinelTraceHarness'); const c = await chain();
  try {
    const h = (await deploy(c, 'SentinelTraceHarness')).contract;
    for (const [x, count] of [[0n,0n], [(1n<<64n)-1n,64n], [0xAAAAAAAAAAAAAAAAn,32n], [0x0102030405060708n,13n]])
      assert.equal(await h.popcount(x), count);
    assert.equal(await h.readWord('0x0807060504030201'), 0x0102030405060708n);
    for (const [bytes,value] of [['0xffff',-1n],['0x0080',-32768n],['0xff7f',32767n]])
      assert.equal(await h.readSigned(bytes), value);
    for (const dot of [-192, -64, 0, 64, 192])
      for (const delta of [-1,0,1]) assert.equal(await h.activates(dot,dot+delta), delta<=0);
    for (const [margin,score] of [[-129,0n],[-128,0n],[-127,4n],[121,996n],[122,1000n],[123,1000n]])
      assert.equal(await h.clamp(margin), score);
    const words = [0x123456789ABCDEFn, 0x12345678n];
    const weights = [0xFEDCBA9876543210n, 0x87654321n];
    const clean = await h.dot96(words, weights);
    assert.equal(await h.dot96([words[0],words[1]|0xFFFFFFFF00000000n], weights), clean);
    assert.equal(await h.dot96(words, [weights[0],weights[1]|0xFFFFFFFF00000000n]), clean);
  } finally { await c.rpc.disconnect(); }
});

test('BNN has only exact read ABI, constructor storage and no forbidden executable opcodes', () => {
  const a = artifact('SentinelBNN');
  const functions = a.abi.filter(x => x.type==='function');
  assert.deepEqual(functions.map(x=>x.name).sort(), ['dataContract','dataRuntimeHash','evaluate','modelHash','schemaHash']);
  assert.ok(functions.every(x=>x.stateMutability==='view'));
  assert.deepEqual(a.abi.find(x=>x.type==='constructor').inputs.map(x=>x.type), ['address','bytes32','bytes32','bytes32']);
  assert.deepEqual(functions.find(x=>x.name==='evaluate').inputs.map(x=>x.type), ['uint64[3]']);
  assert.deepEqual(functions.find(x=>x.name==='evaluate').outputs.map(x=>x.type), ['int32','uint16']);
  assert.deepEqual(a.immutableReferences, {}); assert.deepEqual(a.linkReferences, {});
  assert.deepEqual(a.deployedLinkReferences, {});
  const bytecode = Buffer.from(a.deployedBytecode.slice(2),'hex');
  // Strip actual CBOR metadata, then decode PUSH lengths; do not grep hex/data.
  const metadataBytes = bytecode.readUInt16BE(bytecode.length-2);
  const executable = bytecode.subarray(0, bytecode.length-2-metadataBytes);
  const forbidden = new Set([0x31,0x3a,0x40,0x41,0x42,0x43,0x44,0x46,0x47,0x48,0x49,0x4a,
    0x55,0x5d,0xf0,0xf1,0xf2,0xf4,0xf5,0xfa,0xff]);
  for (let pc=0;pc<executable.length;pc++) {
    const opcode=executable[pc]; assert.ok(!forbidden.has(opcode), `Forbidden opcode ${opcode.toString(16)} at ${pc}`);
    if(opcode>=0x60&&opcode<=0x7f) pc+=opcode-0x5f;
  }
});
