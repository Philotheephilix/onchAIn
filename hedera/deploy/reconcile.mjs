/**
 * Fee reconciliation and balance verification for Sentinel Hedera agent.
 *
 * Fetches actual transaction records from Mirror Node and reconciles
 * charged fees, balance deltas, and economic transfers against HCS audit records.
 *
 * Usage:
 *   node hedera/deploy/reconcile.mjs balances --manifest <path>
 *   node hedera/deploy/reconcile.mjs fees --tx <transactionId>
 *   node hedera/deploy/reconcile.mjs full --manifest <path> [--topic <topicId>]
 *
 * Sources:
 *   Mirror transactions: https://docs.hedera.com/hedera/sdks-and-apis/rest-api/transactions
 *   HBAR decimals: https://docs.hedera.com/evm/differences/hbar-decimals
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  CHAIN_ID, MIRROR_URL, EXPLORER_BASE, RESULTS_DIR, loadEnv,
} from './config.mjs';

import { weibarToTinybar, formatHbar, formatToken } from './units.mjs';

const require = createRequire(new URL('../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
const ethers = require('ethers');

/**
 * Fetch transaction details from Mirror Node.
 * Handles parent/child/duplicate rows.
 *
 * Mirror transaction endpoint returns charged fees in tinybars.
 * RPC returns gas estimates in weibars. These are different units.
 *
 * @param {string} txId - Transaction ID in format "accountId@seconds.nanos" or "0xhash"
 */
async function fetchTransaction(txId) {
  let url;
  if (txId.startsWith('0x')) {
    // EVM transaction hash
    url = `${MIRROR_URL}/contracts/results/${txId}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Mirror Node ${resp.status}: ${url}`);
    const result = await resp.json();

    // Get the full HAPI transaction record via consensus timestamp
    const timestamp = result.timestamp;
    const txUrl = `${MIRROR_URL}/transactions?timestamp=${timestamp}`;
    const txResp = await fetch(txUrl);
    if (!txResp.ok) throw new Error(`Mirror Node ${txResp.status}: ${txUrl}`);
    const txData = await txResp.json();
    return { evmResult: result, hapiTransactions: txData.transactions || [] };
  } else {
    // HAPI transaction ID
    url = `${MIRROR_URL}/transactions/${txId.replace('@', '-').replace('.', '-')}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Mirror Node ${resp.status}: ${url}`);
    const data = await resp.json();
    return { hapiTransactions: data.transactions || [data] };
  }
}

/**
 * Reconcile fees from a transaction.
 * Separates charged fee (tinybars), gas used, and economic transfers.
 */
async function reconcileFees(txId) {
  console.log(`Reconciling fees for: ${txId}`);
  const { evmResult, hapiTransactions } = await fetchTransaction(txId);

  const result = {
    txId,
    timestamp: new Date().toISOString(),
    transactions: [],
    totalFeeTinybars: 0n,
    transfers: [],
  };

  if (evmResult) {
    console.log(`  EVM result:`);
    console.log(`    Status: ${evmResult.result}`);
    console.log(`    Gas used: ${evmResult.gas_used}`);
    console.log(`    Block: ${evmResult.block_number}`);
    console.log(`    Hash: ${evmResult.hash}`);
  }

  for (const tx of hapiTransactions) {
    const feeTinybars = BigInt(tx.charged_tx_fee || '0');
    result.totalFeeTinybars += feeTinybars;

    const txRecord = {
      transactionId: tx.transaction_id,
      consensusTimestamp: tx.consensus_timestamp,
      result: tx.result,
      type: tx.name,
      chargedFeeTinybars: feeTinybars.toString(),
      nodeId: tx.node,
      valid: tx.result === 'SUCCESS',
      nonce: tx.nonce,
      parentConsensusTimestamp: tx.parent_consensus_timestamp,
    };

    result.transactions.push(txRecord);

    console.log(`  HAPI tx: ${tx.transaction_id}`);
    console.log(`    Result: ${tx.result} | Type: ${tx.name}`);
    console.log(`    Fee: ${formatHbar(feeTinybars)}`);
    console.log(`    Nonce: ${tx.nonce} | Parent: ${tx.parent_consensus_timestamp || 'none'}`);

    // Extract transfers
    for (const transfer of (tx.transfers || [])) {
      const amount = BigInt(transfer.amount);
      result.transfers.push({
        account: transfer.account,
        amount: amount.toString(),
        isApproval: transfer.is_approval || false,
      });
    }

    // HTS token transfers
    for (const tokenTransfer of (tx.token_transfers || [])) {
      result.transfers.push({
        account: tokenTransfer.account,
        token: tokenTransfer.token_id,
        amount: tokenTransfer.amount?.toString() || '0',
        isApproval: tokenTransfer.is_approval || false,
      });
    }
  }

  console.log(`\n  Total fee: ${formatHbar(result.totalFeeTinybars)}`);
  console.log(`  Transactions: ${result.transactions.length} (${result.transactions.filter(t => t.valid).length} valid)`);

  // Serialize
  result.totalFeeTinybars = result.totalFeeTinybars.toString();
  return result;
}

/**
 * Check all relevant balances for the deployment.
 */
async function reconcileBalances(manifest) {
  console.log('=== Balance Reconciliation ===');
  const env = loadEnv();
  const provider = new ethers.JsonRpcProvider(env.HEDERA_TESTNET_RPC_URL);

  const result = {
    timestamp: new Date().toISOString(),
    chainId: CHAIN_ID,
    accounts: {},
  };

  // Agent account
  const wallet = new ethers.Wallet(env.HEDERA_PRIVATE_KEY, provider);
  const agentBal = await provider.getBalance(wallet.address);
  const agentTinybars = weibarToTinybar(agentBal);
  result.accounts.agent = {
    address: wallet.address,
    nativeBalance: { weibars: agentBal.toString(), tinybars: agentTinybars.toString(), hbar: formatHbar(agentTinybars) },
  };
  console.log(`Agent: ${wallet.address} = ${formatHbar(agentTinybars)}`);

  // Executor token balances (if deployed)
  if (manifest.deployments?.executor?.address) {
    const executorAddr = manifest.deployments.executor.address;
    const executorNativeBal = await provider.getBalance(executorAddr);
    const executorTinybars = weibarToTinybar(executorNativeBal);
    result.accounts.executor = {
      address: executorAddr,
      nativeBalance: { weibars: executorNativeBal.toString(), tinybars: executorTinybars.toString(), hbar: formatHbar(executorTinybars) },
      tokens: {},
    };
    console.log(`Executor: ${executorAddr} = ${formatHbar(executorTinybars)}`);

    // Check token balances
    const erc20Abi = ['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)'];
    for (const [tokenName, tokenAddr] of Object.entries({
      WHBAR: '0x0000000000000000000000000000000000003ad2',
      SAUCE: '0x0000000000000000000000000000000000120f46',
      USDC: '0x0000000000000000000000000000000000001549',
    })) {
      try {
        const token = new ethers.Contract(tokenAddr, erc20Abi, provider);
        const bal = await token.balanceOf(executorAddr);
        const dec = Number(await token.decimals());
        result.accounts.executor.tokens[tokenName] = {
          address: tokenAddr,
          balance: bal.toString(),
          decimals: dec,
          formatted: formatToken(bal, dec, tokenName),
        };
        if (bal > 0n) console.log(`  ${tokenName}: ${formatToken(bal, dec, tokenName)}`);
      } catch (e) {
        result.accounts.executor.tokens[tokenName] = { error: e.message.slice(0, 100) };
      }
    }
  }

  return result;
}

/**
 * Full reconciliation: balances + recent transaction fees + HCS audit.
 */
async function fullReconciliation(manifest, topicId) {
  const result = {
    timestamp: new Date().toISOString(),
    chainId: CHAIN_ID,
    balances: null,
    recentFees: [],
    hcsReconciliation: null,
  };

  // Balances
  result.balances = await reconcileBalances(manifest);

  // If we have a live-demo result, reconcile its tx fees
  const demoResultPath = path.join(RESULTS_DIR, 'live-demo.json');
  if (fs.existsSync(demoResultPath)) {
    const demoResult = JSON.parse(fs.readFileSync(demoResultPath, 'utf8'));
    if (demoResult.transactionHash) {
      console.log('\n=== Trade Transaction Fees ===');
      try {
        const txFees = await reconcileFees(demoResult.transactionHash);
        result.recentFees.push(txFees);
      } catch (e) {
        console.log(`  Fee reconciliation failed: ${e.message}`);
        result.recentFees.push({ error: e.message });
      }
    }
  }

  // HCS reconciliation
  if (topicId) {
    console.log('\n=== HCS Audit Reconciliation ===');
    try {
      const url = `${MIRROR_URL}/topics/${topicId}/messages?limit=100&order=asc`;
      const resp = await fetch(url);
      if (resp.ok) {
        const data = await resp.json();
        const messages = data.messages || [];
        const expenses = [];
        let totalExpenseTinybars = 0n;

        for (const msg of messages) {
          try {
            const record = JSON.parse(Buffer.from(msg.message, 'base64').toString('utf8'));
            if (record.type === 'expense') {
              expenses.push(record);
              if (record.unit === 'tinybar') {
                totalExpenseTinybars += BigInt(record.amount || '0');
              }
            }
          } catch { /* skip */ }
        }

        result.hcsReconciliation = {
          topicId,
          totalMessages: messages.length,
          expenseRecords: expenses.length,
          totalExpenseTinybars: totalExpenseTinybars.toString(),
          totalExpenseHbar: formatHbar(totalExpenseTinybars),
        };
        console.log(`  Messages: ${messages.length} | Expenses: ${expenses.length}`);
        console.log(`  Total expense: ${formatHbar(totalExpenseTinybars)}`);
      }
    } catch (e) {
      console.log(`  HCS reconciliation failed: ${e.message}`);
      result.hcsReconciliation = { error: e.message };
    }
  }

  return result;
}

async function main() {
  const command = process.argv[2];

  switch (command) {
    case 'balances': {
      const manifestIdx = process.argv.indexOf('--manifest');
      const manifestPath = manifestIdx >= 0
        ? process.argv[manifestIdx + 1]
        : path.join(RESULTS_DIR, 'deployment-manifest.json');
      const manifest = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
        : { deployments: {} };
      const result = await reconcileBalances(manifest);
      fs.mkdirSync(RESULTS_DIR, { recursive: true });
      fs.writeFileSync(path.join(RESULTS_DIR, 'balance-reconciliation.json'), JSON.stringify(result, null, 2));
      console.log(`\nSaved: ${path.join(RESULTS_DIR, 'balance-reconciliation.json')}`);
      break;
    }

    case 'fees': {
      const txIdx = process.argv.indexOf('--tx');
      if (txIdx < 0) { console.error('Usage: reconcile.mjs fees --tx <transactionId>'); process.exit(1); }
      const result = await reconcileFees(process.argv[txIdx + 1]);
      fs.mkdirSync(RESULTS_DIR, { recursive: true });
      fs.writeFileSync(path.join(RESULTS_DIR, 'fee-reconciliation.json'), JSON.stringify(result, null, 2));
      break;
    }

    case 'full': {
      const manifestIdx = process.argv.indexOf('--manifest');
      const topicIdx = process.argv.indexOf('--topic');
      const manifestPath = manifestIdx >= 0
        ? process.argv[manifestIdx + 1]
        : path.join(RESULTS_DIR, 'deployment-manifest.json');
      const topicId = topicIdx >= 0 ? process.argv[topicIdx + 1] : null;
      const manifest = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
        : { deployments: {} };
      const result = await fullReconciliation(manifest, topicId);
      fs.mkdirSync(RESULTS_DIR, { recursive: true });
      fs.writeFileSync(path.join(RESULTS_DIR, 'full-reconciliation.json'), JSON.stringify(result, null, 2));
      console.log(`\nFull reconciliation saved: ${path.join(RESULTS_DIR, 'full-reconciliation.json')}`);
      break;
    }

    default:
      console.log('Usage: reconcile.mjs <balances|fees|full> [options]');
      console.log('  balances --manifest <path>              Check all account/token balances');
      console.log('  fees --tx <transactionId|0xHash>        Reconcile fees from Mirror Node');
      console.log('  full --manifest <path> [--topic <id>]   Full reconciliation with HCS');
      process.exit(1);
  }
}

main().catch(e => { console.error('Reconciliation error:', e); process.exit(1); });
