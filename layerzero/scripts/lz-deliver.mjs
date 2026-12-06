// Minimal LayerZero policy delivery: commitPolicy + sendPolicy on the Hedera source OApp.
// Reads HEDERA_PRIVATE_KEY from .env. No keys in stdout.
import fs from 'node:fs';
import {ethers} from './ethers.mjs';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n').filter(l => l && !l.startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
);

const pk = env.HEDERA_PRIVATE_KEY;
if (!pk) { console.error('HEDERA_PRIVATE_KEY not set'); process.exit(1); }

const provider = new ethers.JsonRpcProvider('https://testnet.hashio.io/api', undefined, {batchMaxCount: 1});
const wallet = new ethers.Wallet(pk, provider);
console.log('Signer ready (address hidden for safety)');

const SOURCE_APP = '0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0';
const BNN = '0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5';

const sourceAbi = [
  'function commitPolicy((uint64 version, uint64 validUntil, uint16 allowCutoff, bytes32 modelHash, bytes32 schemaHash, (uint256 targetChainId, uint8 subjectType, bytes32 subjectId)[] blocked)) external',
  'function sendPolicy(uint64 expectedVersion, bytes calldata options) external payable returns ((bytes32 guid, uint64 nonce, (uint256 nativeFee, uint256 lzTokenFee) fee))',
  'function quotePolicy(uint64 expectedVersion, bytes calldata options) external view returns (uint256 nativeFee, uint256 lzTokenFee)',
  'function policyState() external view returns (uint64, uint64, uint16, bytes32, bytes32)',
  'function setupReady() external view returns (bool)',
  'event PolicySent(bytes32 indexed guid, uint64 indexed version, bytes32 policyHash)',
];

const bnnAbi = ['function modelHash() view returns(bytes32)', 'function schemaHash() view returns(bytes32)'];

const source = new ethers.Contract(SOURCE_APP, sourceAbi, wallet);
const bnn = new ethers.Contract(BNN, bnnAbi, provider);

async function main() {
  if (!await source.setupReady()) throw new Error('Source OApp not ready');
  const [modelHash, schemaHash] = await Promise.all([bnn.modelHash(), bnn.schemaHash()]);

  // Check if policy already committed
  let [ver] = await source.policyState();
  const POLICY_VERSION = 1n;
  const VALID_UNTIL = BigInt(Math.floor(Date.now() / 1000) + 86400 * 30); // 30 days
  const ALLOW_CUTOFF = 488;

  if (ver >= POLICY_VERSION) {
    console.log(`Policy version ${ver} already committed, skipping commitPolicy`);
  } else {
    console.log('Committing baseline policy v1...');
    const policy = {
      version: POLICY_VERSION,
      validUntil: VALID_UNTIL,
      allowCutoff: ALLOW_CUTOFF,
      modelHash,
      schemaHash,
      blocked: [],
    };
    const tx1 = await source.commitPolicy(policy);
    console.log('commitPolicy tx:', tx1.hash);
    const r1 = await tx1.wait();
    console.log('commitPolicy confirmed, block:', r1.blockNumber, 'status:', r1.status);
  }

  // Re-read version
  [ver] = await source.policyState();
  if (ver === 0n) throw new Error('Policy not committed');
  console.log('Policy version on-chain:', ver.toString());

  // Quote the send
  const [nativeFee] = await source.quotePolicy(ver, '0x');
  console.log('LZ fee (tinybar):', nativeFee.toString(), '=', (Number(nativeFee) / 1e8).toFixed(4), 'HBAR');

  // Send policy via LayerZero
  // Hedera: LZ returns fees in tinybars, but msg.value needs weibars (tinybar * 10^10)
  const weibarFee = nativeFee * 10000000000n;
  console.log('Sending policy via LayerZero (weibar value:', weibarFee.toString(), ')...');
  const tx2 = await source.sendPolicy(ver, '0x', {value: weibarFee});
  console.log('sendPolicy tx:', tx2.hash);
  const r2 = await tx2.wait();
  console.log('sendPolicy confirmed, block:', r2.blockNumber, 'status:', r2.status);

  // Extract GUID from event
  const iface = new ethers.Interface(sourceAbi);
  for (const log of r2.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === 'PolicySent') {
        console.log('PolicySent event:');
        console.log('  guid:', parsed.args.guid);
        console.log('  version:', parsed.args.version.toString());
        console.log('  policyHash:', parsed.args.policyHash);
      }
    } catch {}
  }

  // Write evidence
  const evidence = {
    timestamp: new Date().toISOString(),
    commitTx: ver >= POLICY_VERSION && !('tx1' in {}) ? 'already committed' : undefined,
    sendTx: tx2.hash,
    sendBlock: r2.blockNumber,
    sendStatus: r2.status,
    policyVersion: ver.toString(),
    nativeFee: nativeFee.toString(),
    nativeFeeHBAR: (Number(nativeFee) / 1e8).toFixed(4),
    guid: null,
  };
  for (const log of r2.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === 'PolicySent') {
        evidence.guid = parsed.args.guid;
        evidence.policyHash = parsed.args.policyHash;
      }
    } catch {}
  }

  fs.writeFileSync(
    new URL('../results/lz-baseline-delivery.json', import.meta.url),
    JSON.stringify(evidence, null, 2) + '\n'
  );
  console.log('\nEvidence written to layerzero/results/lz-baseline-delivery.json');
  console.log('Done. LZ delivery in progress — DVN will relay to Sepolia mirror.');

  provider.destroy();
}

main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
