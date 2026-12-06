#!/usr/bin/env node
// Publish ENS text records for klarityy.eth directory on mainnet ENSv2.
// Resolver: PermissionedResolver proxy at 0xc84dd84A (supports v2 setText).
// Writes go directly on mainnet — no L2 needed.

import { ethers } from '/Users/I740422/projects/onchAIn/layerzero/scripts/ethers.mjs';
import { readFileSync } from 'fs';

const env = Object.fromEntries(
  readFileSync('/Users/I740422/projects/onchAIn/.env', 'utf8')
    .split('\n').filter(l => l && !l.startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; })
);

const RPC = 'https://ethereum-rpc.publicnode.com';
const mainnet = new ethers.JsonRpcProvider(RPC, undefined, { batchMaxCount: 1 });
const wallet = new ethers.Wallet(env.PRIVATE_KEY, mainnet);

const RESOLVER = '0xc84dd84A59Cd5B5FE7c2D6f65EBFbEAC7006FDfA';
const resolver = new ethers.Contract(RESOLVER, [
  'function setText(bytes name, string key, string value)',
], wallet);

function dnsEncode(name) {
  const labels = name.split('.');
  const parts = [];
  for (const label of labels) {
    parts.push(label.length);
    for (const c of label) parts.push(c.charCodeAt(0));
  }
  parts.push(0);
  return ethers.hexlify(new Uint8Array(parts));
}

// --- Record definitions ---

const ROOT = 'klarityy.eth';

const rootContext = {
  v: 2,
  ensName: ROOT,
  type: 'model-directory',
  owner: '0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305',
  description: 'Sentinel — on-chain risk guardian agent. BNN risk model + transformer chatbot, all inference on-chain.',
  models: ['risk-bnn.klarityy.eth', 'davinci.klarityy.eth'],
  routes: [
    { task: 'risk-scoring', model: 'risk-bnn.klarityy.eth' },
    { task: 'text-generation', model: 'davinci.klarityy.eth' },
  ],
};

const riskBnnContext = {
  type: 'onchain-model',
  task: 'risk-scoring',
  kind: 'bnn',
  version: '1',
  class: 'SentinelBNN',
  description: 'Binary neural network for transaction risk scoring. Integer XNOR+popcount — bit-identical across chains.',
  deployedChains: [296, 11155111],
  demo: {
    args: [[[6368006572657034882n, 16582487823020838255n, 13141427650510461246n].map(String)]],
    expected: { score: 304, label: 'Safe' },
  },
};

const davinciContext = {
  type: 'onchain-model',
  task: 'text-generation',
  kind: 'transformer',
  version: '1',
  class: 'DavinciAI',
  description: 'INT8 transformer for on-chain text generation. BPE-268 tokenizer, generates EIP explanations.',
  deployedChains: [296],
  demo: {
    args: [['0x01041a0e1c']],
    expected: { label: 'Token generation' },
  },
};

const RECORDS = [
  // Root klarityy.eth
  { name: ROOT, key: 'agent-context', value: JSON.stringify(rootContext) },
  { name: ROOT, key: 'description', value: rootContext.description },

  // risk-bnn.klarityy.eth
  { name: 'risk-bnn.klarityy.eth', key: 'agent-context', value: JSON.stringify(riskBnnContext) },
  { name: 'risk-bnn.klarityy.eth', key: 'task', value: 'risk-scoring' },
  { name: 'risk-bnn.klarityy.eth', key: 'kind', value: 'bnn' },
  { name: 'risk-bnn.klarityy.eth', key: 'version', value: '1' },
  { name: 'risk-bnn.klarityy.eth', key: 'class', value: 'SentinelBNN' },
  { name: 'risk-bnn.klarityy.eth', key: 'model-hash', value: '0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001' },
  {
    name: 'risk-bnn.klarityy.eth', key: 'input-schema',
    value: 'https://raw.githubusercontent.com/Philotheephilix/onchAIn/main/models/risk-guard-bnn/schema/input.json#sha256=e87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',
  },
  {
    name: 'risk-bnn.klarityy.eth', key: 'output-schema',
    value: 'https://raw.githubusercontent.com/Philotheephilix/onchAIn/main/models/risk-guard-bnn/schema/output.json',
  },
  {
    name: 'risk-bnn.klarityy.eth', key: 'schema',
    value: 'https://raw.githubusercontent.com/Philotheephilix/onchAIn/main/models/risk-guard-bnn/schema/input.json#sha256=e87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',
  },

  // davinci.klarityy.eth
  { name: 'davinci.klarityy.eth', key: 'agent-context', value: JSON.stringify(davinciContext) },
  { name: 'davinci.klarityy.eth', key: 'task', value: 'text-generation' },
  { name: 'davinci.klarityy.eth', key: 'kind', value: 'transformer' },
  { name: 'davinci.klarityy.eth', key: 'version', value: '1' },
  { name: 'davinci.klarityy.eth', key: 'class', value: 'DavinciAI' },
  { name: 'davinci.klarityy.eth', key: 'model-hash', value: '0x0000000000000000000000000000000000000000000000000000000000000000' },
];

// --- Execute ---

async function main() {
  const addr = await wallet.getAddress();
  const bal = await mainnet.getBalance(addr);
  console.log('Wallet:', addr);
  console.log('Balance:', ethers.formatEther(bal), 'ETH');
  console.log(`\nPublishing ${RECORDS.length} records to resolver ${RESOLVER}\n`);

  let nonce = await mainnet.getTransactionCount(addr, 'latest');
  const block = await mainnet.getBlock('latest');
  const baseFee = block.baseFeePerGas;

  const results = [];
  for (const rec of RECORDS) {
    const dns = dnsEncode(rec.name);
    const short = rec.value.length > 60 ? rec.value.slice(0, 57) + '...' : rec.value;
    process.stdout.write(`  ${rec.name} / ${rec.key} = ${short}\n`);

    try {
      const gas = await resolver.setText.estimateGas(dns, rec.key, rec.value);
      const tx = await resolver.setText(dns, rec.key, rec.value, {
        nonce: nonce++,
        maxFeePerGas: baseFee * 2n + 2n,
        maxPriorityFeePerGas: 100000000n, // 0.1 gwei tip
        gasLimit: gas * 3n / 2n,
      });
      process.stdout.write(`    tx: ${tx.hash} (gas est: ${gas})\n`);
      const receipt = await tx.wait(1);
      process.stdout.write(`    confirmed block ${receipt.blockNumber} status ${receipt.status}\n`);
      results.push({ name: rec.name, key: rec.key, tx: tx.hash, status: receipt.status });
    } catch (e) {
      console.error(`    FAILED: ${e.message?.slice(0, 150)}`);
      results.push({ name: rec.name, key: rec.key, error: e.message?.slice(0, 150) });
    }
  }

  console.log('\n=== Summary ===');
  const ok = results.filter(r => r.status === 1).length;
  const fail = results.filter(r => r.error || r.status !== 1).length;
  console.log(`${ok} succeeded, ${fail} failed out of ${RECORDS.length}`);

  const finalBal = await mainnet.getBalance(addr);
  console.log('Remaining balance:', ethers.formatEther(finalBal), 'ETH');
  console.log('Total cost:', ethers.formatEther(bal - finalBal), 'ETH');

  mainnet.destroy();
  if (fail > 0) process.exitCode = 1;
}

main().catch(e => { console.error('FATAL:', e); process.exitCode = 1; mainnet.destroy(); });
