/**
 * Generate and securely store a local operator key for the HederaRiskExecutor.
 *
 * The operator is distinct from the agent. The operator approves actions,
 * pauses/unpauses, and manages HTS associations. This key is gitignored
 * and never exposed in logs, commits, or browser.
 *
 * Usage: node hedera/deploy/operator-keygen.mjs [--force]
 */

import fs from 'node:fs';
import path from 'node:path';
import { OPERATOR_KEY_PATH, HEDERA_ROOT } from './config.mjs';

// Use ethers from spine (pinned dependency, no new install)
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
const ethers = require('ethers');

function main() {
  const force = process.argv.includes('--force');

  if (fs.existsSync(OPERATOR_KEY_PATH) && !force) {
    console.log('Operator key already exists at:', OPERATOR_KEY_PATH);
    console.log('Use --force to regenerate (WARNING: invalidates any deployed executor).');
    const existing = JSON.parse(fs.readFileSync(OPERATOR_KEY_PATH, 'utf8'));
    console.log('Operator EVM address:', existing.address);
    process.exit(0);
  }

  // Ensure the deploy/.operator-key.json is gitignored
  const gitignorePath = path.join(HEDERA_ROOT, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    if (!gitignore.includes('.operator-key.json')) {
      fs.appendFileSync(gitignorePath, '\n# Operator key - never commit\ndeploy/.operator-key.json\n');
      console.log('Added .operator-key.json to .gitignore');
    }
  }

  // Generate a fresh secp256k1 key
  const wallet = ethers.Wallet.createRandom();
  const keyData = {
    address: wallet.address,
    // Store only the hex private key (no 0x prefix) for compatibility
    // with both ethers and Hiero SDK
    privateKeyHex: wallet.privateKey.slice(2),
    generated: new Date().toISOString(),
    purpose: 'HederaRiskExecutor operator - approves actions, manages HTS associations, pauses/unpauses',
    warning: 'NEVER commit, log, or expose this key. This account must be funded minimally and only for operator transactions.',
  };

  fs.writeFileSync(OPERATOR_KEY_PATH, JSON.stringify(keyData, null, 2), { mode: 0o600 });
  console.log('Generated operator key:');
  console.log('  EVM address:', wallet.address);
  console.log('  Stored at:', OPERATOR_KEY_PATH);
  console.log('  File permissions: 600 (owner read/write only)');
  console.log('');
  console.log('NEXT STEPS:');
  console.log('  1. The operator needs a Hedera account. Either:');
  console.log('     a) Create via portal with this key, or');
  console.log('     b) Fund the EVM alias to auto-create (requires ECDSA key).');
  console.log('  2. Fund the operator account minimally for approval/admin transactions only.');
  console.log('  3. The operator address will be passed to HederaRiskExecutor constructor.');
}

main();
