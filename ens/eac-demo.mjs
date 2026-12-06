#!/usr/bin/env node
// EAC (Enhanced Access Control) Demonstration on ENSv2 mainnet resolver
// Uses PermissionedResolver grantSetterRoles / revokeRoles / hasRoles interface

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'layerzero/package.json'));
const { ethers } = require('ethers');

// Load ABI
const permissionedResolverAbi = JSON.parse(
  fs.readFileSync(path.join(root, 'ens/vendor/PermissionedResolverImpl.json'), 'utf8')
).abi;

// Load private key
const envContent = fs.readFileSync(path.join(root, '.env'), 'utf8');
const pkMatch = envContent.match(/^PRIVATE_KEY=(.+)$/m);
if (!pkMatch) throw new Error('PRIVATE_KEY not found in .env');
const PRIVATE_KEY = pkMatch[1].startsWith('0x') ? pkMatch[1] : '0x' + pkMatch[1];

// Constants
const RESOLVER = '0xc84dd84A59Cd5B5FE7c2D6f65EBFbEAC7006FDfA';
const AGENT_ADDRESS = '0x44564E7BF95F058184DFb6C44B52275B74DE04D1';
const ROLE_SET_TEXT = 16; // 1 << 4
const NAME = 'klarityy.eth';

// DNS-encode
function dnsEncode(name) {
  const labels = name.split('.');
  const parts = [];
  for (const label of labels) {
    parts.push(label.length);
    for (const c of label) parts.push(c.charCodeAt(0));
  }
  parts.push(0);
  return ethers.utils.hexlify(new Uint8Array(parts));
}

const VERSION_KEY = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('version'));

const evidence = {
  resolverAddress: RESOLVER,
  agentAddress: AGENT_ADDRESS,
  chain: 'ethereum-mainnet',
  chainId: 1,
  name: NAME,
  timestamp: new Date().toISOString(),
  walletAddress: null,
  balanceEth: null,
  roleSetText: ROLE_SET_TEXT,
  versionResource: VERSION_KEY,
  steps: [],
  grantTxHash: null,
  revokeTxHash: null,
  textRecordTxHash: null,
  eacExecuted: false,
  errors: [],
};

async function main() {
  const provider = new ethers.providers.JsonRpcProvider('https://ethereum-rpc.publicnode.com');
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  evidence.walletAddress = wallet.address;
  console.log('Wallet:', wallet.address);

  // Step 1: Check balance
  const balance = await provider.getBalance(wallet.address);
  evidence.balanceEth = ethers.utils.formatEther(balance);
  console.log('Balance:', evidence.balanceEth, 'ETH');
  evidence.steps.push({ step: 'check-balance', balance: evidence.balanceEth });

  const feeData = await provider.getFeeData();
  const gasPrice = feeData.maxFeePerGas || feeData.gasPrice;
  console.log('Gas price:', ethers.utils.formatUnits(feeData.gasPrice || 0, 'gwei'), 'gwei');
  console.log('Max fee:', ethers.utils.formatUnits(feeData.maxFeePerGas || 0, 'gwei'), 'gwei');

  // Create contract instance with full ABI
  const resolver = new ethers.Contract(RESOLVER, permissionedResolverAbi, wallet);

  // Step 2: Check current state
  console.log('\n--- PRE-CHECK: Current roles state ---');

  // Check wallet roles at resource 0 (root)
  try {
    const walletRoles0 = await resolver.roles(0, wallet.address);
    console.log('Wallet roles at resource 0:', walletRoles0.toHexString());
    evidence.steps.push({ step: 'check-wallet-root-roles', roles: walletRoles0.toHexString() });
  } catch (e) {
    console.log('roles(0, wallet) failed:', e.message.slice(0, 100));
    evidence.steps.push({ step: 'check-wallet-root-roles', error: e.message.slice(0, 200) });
  }

  // Check wallet hasRootRoles
  try {
    const hasRoot = await resolver.hasRootRoles(ROLE_SET_TEXT, wallet.address);
    console.log('Wallet hasRootRoles(ROLE_SET_TEXT):', hasRoot);
    evidence.steps.push({ step: 'check-wallet-has-root-text-role', hasRoles: hasRoot });
  } catch (e) {
    console.log('hasRootRoles failed:', e.message.slice(0, 100));
  }

  // Check agent hasRoles for version key
  try {
    const agentHas = await resolver.hasRoles(VERSION_KEY, ROLE_SET_TEXT, AGENT_ADDRESS);
    console.log('Agent hasRoles(version, SET_TEXT) BEFORE:', agentHas);
    evidence.steps.push({ step: 'check-agent-roles-before', hasRoles: agentHas, resource: 'version' });
  } catch (e) {
    console.log('hasRoles for agent failed:', e.message.slice(0, 100));
    evidence.steps.push({ step: 'check-agent-roles-before', error: e.message.slice(0, 200) });
  }

  // Check agent roles bitmap
  try {
    const agentRoles = await resolver.roles(VERSION_KEY, AGENT_ADDRESS);
    console.log('Agent roles bitmap at version BEFORE:', agentRoles.toString());
    evidence.steps.push({ step: 'check-agent-roles-bitmap-before', roles: agentRoles.toString() });
  } catch (e) {
    console.log('roles for agent failed:', e.message.slice(0, 100));
  }

  // Cost estimate
  const estimatedGasPerTx = ethers.BigNumber.from('100000');
  const costPer = estimatedGasPerTx.mul(gasPrice);
  const totalCost = costPer.mul(2); // grant + revoke
  console.log(`\nEstimated cost per tx: ${ethers.utils.formatEther(costPer)} ETH`);
  console.log(`Estimated total cost (2 tx): ${ethers.utils.formatEther(totalCost)} ETH`);
  console.log(`Can afford: ${balance.gt(totalCost)}`);
  evidence.steps.push({
    step: 'cost-estimate',
    perTxEth: ethers.utils.formatEther(costPer),
    totalEth: ethers.utils.formatEther(totalCost),
    canAfford: balance.gt(totalCost),
  });

  if (balance.lt(costPer)) {
    console.log('INSUFFICIENT BALANCE');
    evidence.errors.push('Insufficient balance');
    writeEvidence();
    return;
  }

  // Build grant overrides
  const txOverrides = {};
  if (feeData.maxFeePerGas) {
    txOverrides.maxFeePerGas = feeData.maxFeePerGas;
    txOverrides.maxPriorityFeePerGas = feeData.maxPriorityFeePerGas;
  }

  // Step 3a: Grant ROLE_SET_TEXT to agent via grantSetterRoles
  console.log('\n--- STEP 3a: grantSetterRoles ---');

  // Build the inner setText calldata that describes the permission scope
  // setText(bytes name, string key, string value) where value="" means permission grant
  const dnsName = dnsEncode(NAME);
  const setTextIface = new ethers.utils.Interface([
    'function setText(bytes name, string key, string value)',
  ]);
  const innerCalldata = setTextIface.encodeFunctionData('setText', [
    dnsName,
    'version',
    '', // empty value = permission scope only
  ]);

  try {
    // First estimate gas
    const grantGas = await resolver.estimateGas.grantSetterRoles(innerCalldata, AGENT_ADDRESS);
    console.log('grantSetterRoles gas estimate:', grantGas.toString());

    const grantTx = await resolver.grantSetterRoles(innerCalldata, AGENT_ADDRESS, txOverrides);
    console.log('Grant tx hash:', grantTx.hash);
    evidence.grantTxHash = grantTx.hash;

    const grantReceipt = await grantTx.wait(1);
    console.log('Grant confirmed, block:', grantReceipt.blockNumber, 'gas used:', grantReceipt.gasUsed.toString());
    evidence.steps.push({
      step: 'grant-setter-roles',
      txHash: grantTx.hash,
      blockNumber: grantReceipt.blockNumber,
      gasUsed: grantReceipt.gasUsed.toString(),
      status: grantReceipt.status,
    });

    // Verify grant
    const agentHasAfterGrant = await resolver.hasRoles(VERSION_KEY, ROLE_SET_TEXT, AGENT_ADDRESS);
    console.log('Agent hasRoles(version, SET_TEXT) AFTER GRANT:', agentHasAfterGrant);
    evidence.steps.push({ step: 'verify-grant', hasRoles: agentHasAfterGrant });

    const agentRolesAfterGrant = await resolver.roles(VERSION_KEY, AGENT_ADDRESS);
    console.log('Agent roles bitmap at version AFTER GRANT:', agentRolesAfterGrant.toString());
    evidence.steps.push({ step: 'verify-grant-bitmap', roles: agentRolesAfterGrant.toString() });

  } catch (e) {
    console.log('grantSetterRoles failed:', e.message.slice(0, 300));
    evidence.errors.push('grantSetterRoles failed: ' + e.message.slice(0, 500));
    evidence.steps.push({ step: 'grant-setter-roles', error: e.message.slice(0, 500) });

    // Try alternative: grantRootRoles
    console.log('\nTrying grantRootRoles instead...');
    try {
      const grantGas = await resolver.estimateGas.grantRootRoles(ROLE_SET_TEXT, AGENT_ADDRESS);
      console.log('grantRootRoles gas estimate:', grantGas.toString());

      const grantTx = await resolver.grantRootRoles(ROLE_SET_TEXT, AGENT_ADDRESS, txOverrides);
      console.log('grantRootRoles tx hash:', grantTx.hash);
      evidence.grantTxHash = grantTx.hash;

      const grantReceipt = await grantTx.wait(1);
      console.log('grantRootRoles confirmed, block:', grantReceipt.blockNumber);
      evidence.steps.push({
        step: 'grant-root-roles',
        txHash: grantTx.hash,
        blockNumber: grantReceipt.blockNumber,
        gasUsed: grantReceipt.gasUsed.toString(),
        status: grantReceipt.status,
      });
    } catch (e2) {
      console.log('grantRootRoles also failed:', e2.message.slice(0, 300));
      evidence.errors.push('grantRootRoles failed: ' + e2.message.slice(0, 500));
      evidence.steps.push({ step: 'grant-root-roles', error: e2.message.slice(0, 500) });
      writeEvidence();
      return;
    }
  }

  // Step 3b: Revoke ROLE_SET_TEXT from agent via revokeRoles
  console.log('\n--- STEP 3b: revokeRoles ---');
  try {
    // revokeRoles(uint256 resource, uint256 roleBitmap, address account)
    const revokeGas = await resolver.estimateGas.revokeRoles(
      VERSION_KEY,
      ROLE_SET_TEXT,
      AGENT_ADDRESS,
    );
    console.log('revokeRoles gas estimate:', revokeGas.toString());

    const revokeTx = await resolver.revokeRoles(
      VERSION_KEY,
      ROLE_SET_TEXT,
      AGENT_ADDRESS,
      txOverrides,
    );
    console.log('Revoke tx hash:', revokeTx.hash);
    evidence.revokeTxHash = revokeTx.hash;

    const revokeReceipt = await revokeTx.wait(1);
    console.log('Revoke confirmed, block:', revokeReceipt.blockNumber, 'gas used:', revokeReceipt.gasUsed.toString());
    evidence.steps.push({
      step: 'revoke-roles',
      txHash: revokeTx.hash,
      blockNumber: revokeReceipt.blockNumber,
      gasUsed: revokeReceipt.gasUsed.toString(),
      status: revokeReceipt.status,
    });

    // Verify revoke
    const agentHasAfterRevoke = await resolver.hasRoles(VERSION_KEY, ROLE_SET_TEXT, AGENT_ADDRESS);
    console.log('Agent hasRoles(version, SET_TEXT) AFTER REVOKE:', agentHasAfterRevoke);
    evidence.steps.push({ step: 'verify-revoke', hasRoles: agentHasAfterRevoke });

    const agentRolesAfterRevoke = await resolver.roles(VERSION_KEY, AGENT_ADDRESS);
    console.log('Agent roles bitmap at version AFTER REVOKE:', agentRolesAfterRevoke.toString());
    evidence.steps.push({ step: 'verify-revoke-bitmap', roles: agentRolesAfterRevoke.toString() });

  } catch (e) {
    console.log('revokeRoles failed:', e.message.slice(0, 300));
    evidence.errors.push('revokeRoles failed: ' + e.message.slice(0, 500));
    evidence.steps.push({ step: 'revoke-roles', error: e.message.slice(0, 500) });
  }

  // Final verdict
  if (evidence.grantTxHash && evidence.revokeTxHash) {
    evidence.eacExecuted = true;
    console.log('\n=== EAC DEMONSTRATION COMPLETE ===');
    console.log('Grant tx:', evidence.grantTxHash);
    console.log('Revoke tx:', evidence.revokeTxHash);
  } else if (evidence.grantTxHash) {
    console.log('\n=== EAC PARTIALLY COMPLETE (grant succeeded, revoke failed) ===');
  } else {
    console.log('\n=== EAC FAILED ===');
  }

  writeEvidence();
}

function writeEvidence() {
  const outPath = path.join(root, 'ens/results/eac-mainnet-demo.json');
  fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2) + '\n');
  console.log('\nEvidence written to:', outPath);
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  evidence.errors.push('Fatal: ' + err.message.slice(0, 500));
  writeEvidence();
  process.exit(1);
});
