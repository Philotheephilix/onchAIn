/**
 * HCS audit topic creation and message submission for Sentinel agent.
 *
 * Creates a submission-restricted topic for decision/action/expense audit records.
 * Submits structured JSON messages fitting within 1024 UTF-8 bytes.
 *
 * Usage:
 *   node hedera/deploy/hcs-audit.mjs create-topic [--broadcast]
 *   node hedera/deploy/hcs-audit.mjs submit --topic <topicId> --type decision --data '...' [--broadcast]
 *   node hedera/deploy/hcs-audit.mjs reconcile --topic <topicId>
 *
 * Sources:
 *   Create topic: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic
 *   Submit message: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message
 *   Mirror transactions: https://docs.hedera.com/hedera/sdks-and-apis/rest-api/transactions
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';

import {
  CHAIN_ID, MIRROR_URL, EXPLORER_BASE,
  RESULTS_DIR, OPERATOR_KEY_PATH, loadEnv,
} from './config.mjs';

const require = createRequire(new URL('../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
const ethers = require('ethers');

// HCS message size limit for normal messages (project restriction)
const HCS_MAX_BYTES = 1024;

// ── Audit record types ───────────────────────────────────────────────────
const RECORD_TYPES = [
  'decision', 'approval_required', 'approval',
  'action_result', 'expense', 'funding', 'refund',
  'lz_delivery', 'revenue',
];

/**
 * Build a compact canonical audit record JSON.
 * Keys are sorted lexicographically for deterministic hashing.
 * Integer amounts are decimal strings. Hash excludes own hash field.
 */
export function buildAuditRecord(type, fields, prevRecordHash) {
  if (!RECORD_TYPES.includes(type)) throw new Error(`Unknown record type: ${type}`);

  const record = {
    agentAccountId: fields.agentAccountId || '',
    chainId: String(CHAIN_ID),
    eventId: fields.eventId || crypto.randomUUID(),
    prevRecordHash: prevRecordHash || '0x' + '0'.repeat(64),
    timestamp: fields.timestamp || new Date().toISOString(),
    type,
    v: 1,
    ...sortKeys(fields),
  };

  // Remove hash field before computing
  delete record.recordHash;

  // Canonical compact JSON with sorted keys
  const canonical = JSON.stringify(sortKeys(record));
  const hash = '0x' + crypto.createHash('sha256').update(canonical).digest('hex');

  // Add hash back
  record.recordHash = hash;

  // Verify size
  const bytes = Buffer.from(JSON.stringify(sortKeys(record)));
  if (bytes.length > HCS_MAX_BYTES) {
    throw new Error(`Record ${bytes.length} bytes > ${HCS_MAX_BYTES} limit. Use hash-linked records for large data.`);
  }

  return { record, canonical, hash, byteLength: bytes.length };
}

/**
 * Build a decision audit record.
 */
export function buildDecisionRecord(fields, prevHash) {
  return buildAuditRecord('decision', {
    agentAccountId: fields.agentAccountId,
    contextId: fields.contextId,
    inputHash: fields.inputHash,
    margin: String(fields.margin),
    modelHash: fields.modelHash,
    policyVersion: String(fields.policyVersion),
    schemaHash: fields.schemaHash,
    score: String(fields.score),
    status: fields.status, // 'allow', 'risk', 'defer', 'policy_denied'
    zone: fields.zone, // 'artifact_allow', 'artifact_risk', 'artifact_defer'
  }, prevHash);
}

/**
 * Build an action_result audit record.
 */
export function buildActionResultRecord(fields, prevHash) {
  return buildAuditRecord('action_result', {
    actionDigest: fields.actionDigest,
    agentAccountId: fields.agentAccountId,
    amountIn: String(fields.amountIn),
    amountOut: String(fields.amountOut),
    inputToken: fields.inputToken,
    observationId: fields.observationId,
    outputToken: fields.outputToken,
    receiptHash: fields.receiptHash,
    routeId: fields.routeId,
    status: fields.status, // 'confirmed', 'failed', 'reverted'
    tradeContextId: fields.tradeContextId,
    txId: fields.txId,
  }, prevHash);
}

/**
 * Build an expense audit record.
 */
export function buildExpenseRecord(fields, prevHash) {
  return buildAuditRecord('expense', {
    agentAccountId: fields.agentAccountId,
    amount: String(fields.amount),
    asset: fields.asset, // e.g. 'HBAR'
    category: fields.category, // 'network_fee', 'hcs_fee', 'x402_input', 'trade_notional'
    network: fields.network || 'hedera:testnet',
    receiptId: fields.receiptId,
    unit: fields.unit || 'tinybar',
    workId: fields.workId,
  }, prevHash);
}

function sortKeys(obj) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return obj;
  return Object.fromEntries(
    Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, sortKeys(v)]),
  );
}

// ── HCS Topic management using native Hiero SDK ──────────────────────────

/**
 * Create a submission-restricted audit topic.
 * Uses Hiero SDK for native HAPI topic creation (not EVM contract call).
 */
export async function createAuditTopic(env, execute=false, options={}) {
  if(!execute)return {topicId:null,dryRun:true,memo:'sentinel-audit-v1:296'};
  return nativeOperation(env,'hcs:create',null,null,options);
}
export async function submitAuditMessage(env,topicId,record,execute=false,options={}) {
  if(!/^0\.0\.\d+$/.test(topicId))throw Error('Invalid testnet topic');
  const bytes=Buffer.from(JSON.stringify(sortKeys(record)));if(bytes.length>HCS_MAX_BYTES)throw Error('HCS message too large');
  if(!execute)return {topicId,record,dryRun:true};
  return nativeOperation(env,'hcs:submit',topicId,bytes,options);
}
async function nativeOperation(env,label,topicId,bytes,{journal,scope,reviewPath,maxFeeTinybars=100000000n}={}) {
  const {openBudgetJournal,validateScope,ROOT}=await import('../../scripts/live-demo-coordinator.mjs');
  const sdk=await import('@hashgraph/sdk');
  if(!scope){const common=JSON.parse(fs.readFileSync(path.join(ROOT,'.state/live-demo/plan.json'),'utf8'));scope=common.scope;reviewPath=scope?.reviewEvidencePath;}
  validateScope(scope,{reviewPath});
  const wallet=new ethers.Wallet(env.HEDERA_PRIVATE_KEY);
  const resp=await fetch(`${MIRROR_URL}/accounts/${wallet.address}`);if(!resp.ok)throw Error('Agent account lookup failed');const account=await resp.json();
  if(account.evm_address?.toLowerCase()!==wallet.address.toLowerCase())throw Error('Agent account address mismatch');
  const op=JSON.parse(fs.readFileSync(OPERATOR_KEY_PATH,'utf8'));if(op.address.toLowerCase()===wallet.address.toLowerCase()||(fs.statSync(OPERATOR_KEY_PATH).mode&0o777)!==0o600)throw Error('Distinct protected operator required');
  if(scope.hederaAgent.toLowerCase()!==wallet.address.toLowerCase()||scope.hederaOperator.toLowerCase()!==op.address.toLowerCase())throw Error('Reviewed HCS roles drift');
  journal??=openBudgetJournal({chainId:296,address:wallet.address,maxFeePerGas:1n,maxGasPerTx:1n});
  const client=sdk.Client.forTestnet();client.setMaxAttempts(1);const key=sdk.PrivateKey.fromStringECDSA(env.HEDERA_PRIVATE_KEY.replace(/^0x/,''));client.setOperator(sdk.AccountId.fromString(account.account),key);
  const submit=sdk.PrivateKey.fromStringECDSA(op.privateKeyHex),id=sdk.TransactionId.generate(sdk.AccountId.fromString(account.account));
  const tx=topicId?new sdk.TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(new Uint8Array(bytes)):new sdk.TopicCreateTransaction().setTopicMemo('sentinel-audit-v1:296').setSubmitKey(submit.publicKey);
  tx.setTransactionId(id).setMaxTransactionFee(sdk.Hbar.fromTinybars(String(maxFeeTinybars)));
  const index=journal.reserveNative(label,maxFeeTinybars,id.toString());
  try{
    const frozen=await tx.freezeWith(client);const signed=topicId?await frozen.sign(submit):frozen;
    let response;try{response=await signed.execute(client);}catch{throw Error('Native send outcome unknown; reconcile reserved transaction ID before retry');}
    journal.submittedNative(index,id.toString());const receipt=await response.getReceipt(client);
    // Keep reservation pending until Mirror Node reports charged fee (gas estimates are not HAPI fee evidence).
    const mirrorId=id.toString().replace('@','-').replace(/\.(\d+)$/, '-$1');
    const mr=await fetch(`${MIRROR_URL}/transactions/${mirrorId}`);let reconciled=false;
    if(mr.ok){const data=await mr.json();const rows=data.transactions??[];if(rows.length){const fee=rows.reduce((s,r)=>s+BigInt(r.charged_tx_fee??0),0n);journal.nativeReceipt(index,{transactionId:id.toString(),chargedTinybars:String(fee),status:receipt.status.toString()});reconciled=true;}}
    return {transactionId:id.toString(),topicId:receipt.topicId?.toString()??topicId,sequence:receipt.topicSequenceNumber?.toString()??null,status:receipt.status.toString(),feeReconciled:reconciled};
  }finally{client.close();}
}

/**
 * Reconcile HCS audit messages from Mirror Node.
 * Reads all messages from a topic and verifies the hash chain.
 */
async function reconcileTopic(topicId) {
  console.log(`Reconciling HCS audit topic ${topicId}...`);

  const url = `${MIRROR_URL}/topics/${topicId}/messages?limit=100&order=asc`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Mirror Node ${resp.status}: ${url}`);
  const data = await resp.json();
  const messages = data.messages || [];

  console.log(`  Found ${messages.length} messages`);

  let prevHash = '0x' + '0'.repeat(64);
  const records = [];
  const errors = [];
  const eventIds = new Set();

  for (const msg of messages) {
    try {
      const decoded = Buffer.from(msg.message, 'base64').toString('utf8');
      const record = JSON.parse(decoded);

      // Verify hash chain
      if (record.prevRecordHash !== prevHash) {
        errors.push({
          sequence: msg.sequence_number,
          error: `Hash chain break: expected ${prevHash}, got ${record.prevRecordHash}`,
        });
      }

      // Dedup by eventId
      if (eventIds.has(record.eventId)) {
        errors.push({
          sequence: msg.sequence_number,
          error: `Duplicate eventId: ${record.eventId}`,
        });
      }
      eventIds.add(record.eventId);

      // Verify self-hash
      const recordCopy = { ...record };
      delete recordCopy.recordHash;
      const canonical = JSON.stringify(sortKeys(recordCopy));
      const computedHash = '0x' + crypto.createHash('sha256').update(canonical).digest('hex');
      if (computedHash !== record.recordHash) {
        errors.push({
          sequence: msg.sequence_number,
          error: `Hash mismatch: computed ${computedHash} != stored ${record.recordHash}`,
        });
      }

      prevHash = record.recordHash;
      records.push({
        sequence: msg.sequence_number,
        consensusTimestamp: msg.consensus_timestamp,
        type: record.type,
        eventId: record.eventId,
        recordHash: record.recordHash,
        valid: computedHash === record.recordHash,
      });
    } catch (e) {
      errors.push({ sequence: msg.sequence_number, error: `Parse error: ${e.message}` });
    }
  }

  // Compute ledger totals by category
  const totals = {};
  for (const msg of messages) {
    try {
      const decoded = Buffer.from(msg.message, 'base64').toString('utf8');
      const record = JSON.parse(decoded);
      if (record.type === 'expense' && record.amount) {
        const key = `${record.category || 'unknown'}:${record.asset || 'unknown'}`;
        totals[key] = (totals[key] || 0n) + BigInt(record.amount);
      }
    } catch { /* skip unparseable */ }
  }

  const result = {
    topicId,
    messageCount: messages.length,
    validRecords: records.filter(r => r.valid).length,
    errors,
    lastHash: prevHash,
    totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v.toString()])),
    timestamp: new Date().toISOString(),
  };

  console.log(`  Valid: ${result.validRecords}/${result.messageCount}`);
  console.log(`  Errors: ${errors.length}`);
  if (Object.keys(totals).length > 0) {
    console.log('  Expense totals:');
    for (const [k, v] of Object.entries(totals)) {
      console.log(`    ${k}: ${v}`);
    }
  }

  return result;
}

// ── CLI ──────────────────────────────────────────────────────────────────

async function main() {
  const command = process.argv[2];
  const broadcast = process.argv.includes('--execute');
  const env = loadEnv();

  switch (command) {
    case 'create-topic': {
      const result = await createAuditTopic(env, broadcast);
      fs.mkdirSync(RESULTS_DIR, { recursive: true });
      fs.writeFileSync(
        path.join(RESULTS_DIR, 'hcs-topic.json'),
        JSON.stringify(result, null, 2),
      );
      break;
    }

    case 'submit': {
      const topicIdx = process.argv.indexOf('--topic');
      const typeIdx = process.argv.indexOf('--type');
      const dataIdx = process.argv.indexOf('--data');
      if (topicIdx < 0 || typeIdx < 0 || dataIdx < 0) {
        console.error('Usage: hcs-audit.mjs submit --topic <id> --type <type> --data <json>');
        process.exit(1);
      }
      const topicId = process.argv[topicIdx + 1];
      const recordType = process.argv[typeIdx + 1];
      const data = JSON.parse(process.argv[dataIdx + 1]);
      const { record } = buildAuditRecord(recordType, data, null);
      await submitAuditMessage(env, topicId, record, broadcast);
      break;
    }

    case 'reconcile': {
      const topicIdx = process.argv.indexOf('--topic');
      if (topicIdx < 0) {
        console.error('Usage: hcs-audit.mjs reconcile --topic <id>');
        process.exit(1);
      }
      const topicId = process.argv[topicIdx + 1];
      const result = await reconcileTopic(topicId);
      fs.mkdirSync(RESULTS_DIR, { recursive: true });
      fs.writeFileSync(
        path.join(RESULTS_DIR, 'hcs-reconciliation.json'),
        JSON.stringify(result, null, 2),
      );
      console.log(`\nReconciliation saved: ${path.join(RESULTS_DIR, 'hcs-reconciliation.json')}`);
      break;
    }

    default:
      console.log('Usage: hcs-audit.mjs <create-topic|submit|reconcile> [options]');
      console.log('  create-topic [--broadcast]    Create submission-restricted audit topic');
      console.log('  submit --topic <id> --type <type> --data <json> [--broadcast]');
      console.log('  reconcile --topic <id>        Verify hash chain from Mirror Node');
      process.exit(1);
  }
}

// Only run CLI when invoked directly
import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.error('HCS stopped; reconcile private native journal before retry.'); process.exitCode=1; });
}
