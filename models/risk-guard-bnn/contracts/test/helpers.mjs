import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ganache from 'ganache';
import { BrowserProvider, ContractFactory, keccak256, Interface, AbiCoder } from 'ethers';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const fixtures = path.join(root, '..', 'model', 'fixtures');
export function artifact(name) {
  const p = path.join(root, 'build', `${name}.json`);
  assert.ok(fs.existsSync(p), `Missing compiled behavior: ${name}`);
  return JSON.parse(fs.readFileSync(p));
}
export function readJSON(p) { return JSON.parse(fs.readFileSync(p)); }
export const manifest = readJSON(path.join(fixtures, 'model-manifest.json'));
export const corpus = readJSON(path.join(fixtures, 'corpus.json'));
export const payload = '0x' + fs.readFileSync(path.join(fixtures, 'payload.bin')).toString('hex');
export const runtime = '0x' + fs.readFileSync(path.join(fixtures, 'data-runtime.bin')).toString('hex');
export async function chain() {
  // In-process LOCAL chain only; no RPC URL, no dotenv, no user key, no network listener.
  const rpc = ganache.provider({ logging: { quiet: true }, chain: { chainId: 31337, hardfork: 'shanghai' },
    miner: { blockGasLimit: 15000000 }, wallet: { totalAccounts: 4, defaultBalance: 1000 } });
  const provider = new BrowserProvider(rpc); provider.pollingInterval = 10;
  const signer = await provider.getSigner(0);
  return { rpc, provider, signer, other: await provider.getSigner(1), adapterSigner: await provider.getSigner(2) };
}
export async function deploy(c, name, args=[]) {
  const a = artifact(name);
  const factory = new ContractFactory(a.abi, a.bytecode, c.signer);
  const txRequest = await factory.getDeployTransaction(...args);
  assert.ok((txRequest.data.length - 2) / 2 <= 49152, `${name}: full initcode bound`);
  const estimate = await c.provider.estimateGas({ ...txRequest, from: await c.signer.getAddress() });
  assert.ok(estimate <= 10000000n, `${name}: deployment project gas target (${estimate})`);
  const contract = await factory.deploy(...args, { gasLimit: estimate + 10000n });
  await contract.waitForDeployment();
  const receipt = await contract.deploymentTransaction().wait();
  assert.equal(receipt.status, 1); assert.ok(receipt.gasUsed <= 10000000n);
  return { contract, receipt, estimate, initcodeBytes: (txRequest.data.length - 2) / 2 };
}
export async function spine(c) {
  const store = await deploy(c, 'ModelStore', [payload]);
  assert.equal(await c.provider.getCode(await store.contract.getAddress()), runtime);
  const bnn = await deploy(c, 'SentinelBNN', [await store.contract.getAddress(), manifest.dataRuntimeHash,
    manifest.artifactSha256, manifest.schemaHash]);
  return { store, bnn };
}
export async function rejectsDeployment(c, name, args, errorName) {
  const a = artifact(name); const f = new ContractFactory(a.abi, a.bytecode, c.signer);
  const tx = await f.getDeployTransaction(...args);
  await assert.rejects(c.provider.call({ ...tx, from: await c.signer.getAddress() }), e => {
    const data = e.data ?? e.info?.error?.data?.result;
    assert.ok(data, `No revert data for ${errorName}: ${e}`);
    assert.equal(new Interface(a.abi).parseError(data)?.name, errorName);
    return true;
  });
}
export async function rejectsCall(promise, iface, errorName) {
  await assert.rejects(promise, e => {
    const data = e.data ?? e.info?.error?.data?.result;
    assert.equal(iface.parseError(data)?.name, errorName, String(e)); return true;
  });
}
export { assert, keccak256, Interface, AbiCoder };
