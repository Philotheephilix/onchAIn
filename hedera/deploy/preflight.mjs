/**
 * Read-only preflight checks for Sentinel Hedera deployment.
 *
 * Verifies account identity, funded balance, router/quoter code, token metadata,
 * and obtains fresh positive quotes. No broadcasts, no state changes.
 *
 * Usage: node hedera/deploy/preflight.mjs [--route WHBAR_USDC|WHBAR_SAUCE]
 *
 * Sources:
 *   Mirror Node API: https://docs.hedera.com/hedera/sdks-and-apis/rest-api
 *   SaucerSwap QuoterV2: https://docs.saucerswap.finance/developers/v2/swap/swap-quote
 *   Gas fees: https://docs.hedera.com/evm/development/gas-fees
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  CHAIN_ID, RPC_URL, MIRROR_URL, EXPLORER_BASE,
  SAUCERSWAP_ROUTER, SAUCERSWAP_QUOTER,
  ROUTES, MODEL, MAX_SLIPPAGE_BPS, QUOTE_AGE_LIMIT_S,
  MISSION_BUDGET_TINYBARS, RESULTS_DIR, OPERATOR_KEY_PATH,
  loadEnv, loadArtifact,
} from './config.mjs';

import {
  tinybarToWeibar, weibarToTinybar, formatHbar, formatToken,
  minOutputWithSlippage, encodeSingleHopPath, nativeIdToEvmAlias,
} from './units.mjs';

const require = createRequire(new URL('../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
const ethers = require('ethers');

const QUOTER_ABI = [
  'function quoteExactInput(bytes memory path, uint256 amountIn) external returns (uint256 amountOut, uint160[] memory sqrtPriceX96AfterList, uint32[] memory initializedTicksCrossedList, uint256 gasEstimate)',
];

const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function allowance(address owner, address spender) view returns (uint256)',
];

class PreflightReport {
  constructor() {
    this.checks = [];
    this.blockers = [];
    this.warnings = [];
    this.quotes = {};
  }

  pass(name, detail) {
    this.checks.push({ name, status: 'PASS', detail });
    console.log(`  [PASS] ${name}: ${detail}`);
  }

  fail(name, detail) {
    this.checks.push({ name, status: 'FAIL', detail });
    this.blockers.push(`${name}: ${detail}`);
    console.log(`  [FAIL] ${name}: ${detail}`);
  }

  warn(name, detail) {
    this.checks.push({ name, status: 'WARN', detail });
    this.warnings.push(`${name}: ${detail}`);
    console.log(`  [WARN] ${name}: ${detail}`);
  }

  get ready() { return this.blockers.length === 0; }
}

async function mirrorGet(path) {
  const url = `${MIRROR_URL}${path}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Mirror Node ${resp.status}: ${url}`);
  return resp.json();
}

async function run() {
  const routeArg = process.argv.find(a => a === '--route');
  const routeIdx = process.argv.indexOf('--route');
  const routeName = routeIdx >= 0 ? process.argv[routeIdx + 1] : 'WHBAR_USDC';
  const routeConfig = ROUTES[routeName];
  if (!routeConfig) {
    console.error(`Unknown route: ${routeName}. Available: ${Object.keys(ROUTES).join(', ')}`);
    process.exit(1);
  }

  console.log('=== Sentinel Hedera Preflight ===');
  console.log(`Route: ${routeName} | Chain: ${CHAIN_ID} | Time: ${new Date().toISOString()}`);
  console.log('');

  const report = new PreflightReport();
  const env = loadEnv();

  // ── 1. Chain ID ──────────────────────────────────────────────────────
  console.log('1. Chain verification');
  const provider = new ethers.JsonRpcProvider(env.HEDERA_TESTNET_RPC_URL || RPC_URL);
  try {
    const network = await provider.getNetwork();
    if (network.chainId === BigInt(CHAIN_ID)) {
      report.pass('chain_id', `${network.chainId}`);
    } else {
      report.fail('chain_id', `Expected ${CHAIN_ID}, got ${network.chainId}`);
    }
  } catch (e) {
    report.fail('chain_id', `RPC unreachable: ${e.message}`);
  }

  // ── 2. Agent account ─────────────────────────────────────────────────
  console.log('\n2. Agent account');
  const wallet = new ethers.Wallet(env.HEDERA_PRIVATE_KEY, provider);
  const agentAddress = wallet.address;
  report.pass('agent_evm_address', agentAddress);

  try {
    const mirrorData = await mirrorGet(`/accounts/${agentAddress}`);
    const accounts = mirrorData.account ? [mirrorData] : [];
    if (accounts.length === 0) {
      report.fail('agent_account', 'No Hedera account found for this key');
    } else {
      const acct = accounts[0];
      const balanceTinybars = BigInt(acct.balance.balance);
      report.pass('agent_native_id', acct.account);
      report.pass('agent_balance', formatHbar(balanceTinybars));
      report.pass('agent_key_type', acct.key._type);

      if (balanceTinybars < MISSION_BUDGET_TINYBARS) {
        report.warn('agent_funding', `Balance ${formatHbar(balanceTinybars)} < mission budget ${formatHbar(MISSION_BUDGET_TINYBARS)}`);
      }

      // Check EVM address matches
      if (acct.evm_address.toLowerCase() !== agentAddress.toLowerCase()) {
        report.fail('agent_evm_match', `Mirror ${acct.evm_address} != derived ${agentAddress}`);
      } else {
        report.pass('agent_evm_match', 'Mirror EVM address matches derived');
      }

      // Check token associations
      const tokens = acct.balance.tokens || [];
      report.pass('agent_token_associations', `${tokens.length} tokens associated`);
    }
  } catch (e) {
    report.fail('agent_account', `Mirror query failed: ${e.message}`);
  }

  // ── 3. Operator key ──────────────────────────────────────────────────
  console.log('\n3. Operator key');
  if (fs.existsSync(OPERATOR_KEY_PATH)) {
    try {
      const opData = JSON.parse(fs.readFileSync(OPERATOR_KEY_PATH, 'utf8'));
      report.pass('operator_key', `Address: ${opData.address}`);
      if (opData.address.toLowerCase() === agentAddress.toLowerCase()) {
        report.fail('operator_distinct', 'Operator must be distinct from agent');
      } else {
        report.pass('operator_distinct', 'Operator address differs from agent');
      }
    } catch (e) {
      report.fail('operator_key', `Cannot read: ${e.message}`);
    }
  } else {
    report.fail('operator_key', `Not found at ${OPERATOR_KEY_PATH}. Run operator-keygen.mjs first.`);
  }

  // ── 4. Router and Quoter code ────────────────────────────────────────
  console.log('\n4. Router/Quoter verification');
  for (const [label, contract] of [['Router', SAUCERSWAP_ROUTER], ['Quoter', SAUCERSWAP_QUOTER]]) {
    try {
      const code = await provider.getCode(contract.evm);
      if (code && code !== '0x' && code.length > 2) {
        report.pass(`${label.toLowerCase()}_code`, `${contract.nativeId} (${contract.evm}) has ${(code.length - 2) / 2} bytes`);
      } else {
        report.fail(`${label.toLowerCase()}_code`, `${contract.nativeId} has no code`);
      }

      // Verify via Mirror Node
      const mirrorContract = await mirrorGet(`/contracts/${contract.nativeId}`);
      if (mirrorContract.deleted) {
        report.fail(`${label.toLowerCase()}_deleted`, `${contract.nativeId} is deleted`);
      } else {
        report.pass(`${label.toLowerCase()}_active`, `${contract.nativeId} not deleted`);
      }
    } catch (e) {
      report.fail(`${label.toLowerCase()}_code`, e.message);
    }
  }

  // ── 5. Token verification ────────────────────────────────────────────
  console.log('\n5. Token verification');
  for (const token of [routeConfig.tokenIn, routeConfig.tokenOut]) {
    try {
      // Mirror Node token check
      const mirrorToken = await mirrorGet(`/tokens/${token.nativeId}`);
      if (mirrorToken.deleted) {
        report.fail(`token_${token.symbol}`, `${token.nativeId} is deleted`);
        continue;
      }
      if (mirrorToken.type !== 'FUNGIBLE_COMMON') {
        report.fail(`token_${token.symbol}`, `${token.nativeId} type=${mirrorToken.type}, expected FUNGIBLE_COMMON`);
        continue;
      }

      // Verify decimals
      const mirrorDecimals = parseInt(mirrorToken.decimals, 10);
      if (mirrorDecimals !== token.decimals) {
        report.fail(`token_${token.symbol}_decimals`, `Mirror ${mirrorDecimals} != config ${token.decimals}`);
      } else {
        report.pass(`token_${token.symbol}`, `${token.nativeId} (${token.evm}) decimals=${token.decimals} active`);
      }

      // Verify EVM alias computation
      const computedAlias = nativeIdToEvmAlias(token.nativeId);
      if (computedAlias.toLowerCase() !== token.evm.toLowerCase()) {
        report.fail(`token_${token.symbol}_alias`, `Computed ${computedAlias} != config ${token.evm}`);
      } else {
        report.pass(`token_${token.symbol}_alias`, 'EVM alias matches computed');
      }

      // On-chain ERC20 check
      const erc20 = new ethers.Contract(token.evm, ERC20_ABI, provider);
      const onChainDecimals = await erc20.decimals();
      if (Number(onChainDecimals) !== token.decimals) {
        report.fail(`token_${token.symbol}_onchain`, `On-chain decimals ${onChainDecimals} != ${token.decimals}`);
      }
    } catch (e) {
      report.fail(`token_${token.symbol}`, e.message);
    }
  }

  // ── 6. Fresh quote ───────────────────────────────────────────────────
  console.log('\n6. Route quote');
  const quoter = new ethers.Contract(SAUCERSWAP_QUOTER.evm, QUOTER_ABI, provider);
  const pathBytes = encodeSingleHopPath(routeConfig.tokenIn.evm, routeConfig.fee, routeConfig.tokenOut.evm);

  // Quote for a small test amount: 0.1 HBAR = 10_000_000 tinybars
  const testAmountIn = 10_000_000n;
  try {
    const quoteTimestamp = Date.now();
    const result = await quoter.quoteExactInput.staticCall(pathBytes, testAmountIn);
    const quoteAge = (Date.now() - quoteTimestamp) / 1000;
    const quotedOutput = result[0];
    const gasEstimate = result[3];

    if (quotedOutput <= 0n) {
      report.fail('quote', 'Zero output');
    } else {
      const minOut = minOutputWithSlippage(quotedOutput, MAX_SLIPPAGE_BPS);
      report.pass('quote', [
        `${formatToken(testAmountIn, routeConfig.tokenIn.decimals, routeConfig.tokenIn.symbol)}`,
        `-> ${formatToken(quotedOutput, routeConfig.tokenOut.decimals, routeConfig.tokenOut.symbol)}`,
        `(min: ${formatToken(minOut, routeConfig.tokenOut.decimals, routeConfig.tokenOut.symbol)})`,
        `gas_est=${gasEstimate}`,
      ].join(' '));

      report.quotes[routeName] = {
        amountIn: testAmountIn.toString(),
        amountOut: quotedOutput.toString(),
        minOutput: minOut.toString(),
        gasEstimate: gasEstimate.toString(),
        path: pathBytes,
        fee: routeConfig.fee,
        tokenIn: routeConfig.tokenIn.nativeId,
        tokenOut: routeConfig.tokenOut.nativeId,
        timestamp: new Date().toISOString(),
        ageMs: Math.round(quoteAge * 1000),
      };
    }

    // Also quote for actionCap amount
    const capResult = await quoter.quoteExactInput.staticCall(pathBytes, routeConfig.actionCap);
    if (capResult[0] > 0n) {
      report.pass('quote_at_cap', [
        `${formatToken(routeConfig.actionCap, routeConfig.tokenIn.decimals, routeConfig.tokenIn.symbol)}`,
        `-> ${formatToken(capResult[0], routeConfig.tokenOut.decimals, routeConfig.tokenOut.symbol)}`,
        `gas_est=${capResult[3]}`,
      ].join(' '));
    }
  } catch (e) {
    report.fail('quote', `${routeConfig.tokenIn.symbol}->${routeConfig.tokenOut.symbol}: ${e.message.slice(0, 200)}`);
  }

  // ── 7. Build artifacts ───────────────────────────────────────────────
  console.log('\n7. Build artifacts');
  for (const name of ['SentinelBNN', 'ContextRegistry', 'ModelStore', 'HederaRiskExecutor', 'MockPolicy']) {
    try {
      const artifact = loadArtifact(name);
      const runtimeSize = (artifact.deployedBytecode.length - 2) / 2;
      if (runtimeSize > 24576) {
        report.fail(`artifact_${name}`, `Runtime ${runtimeSize} B > 24576 B limit`);
      } else {
        report.pass(`artifact_${name}`, `Runtime ${runtimeSize} B`);
      }
    } catch (e) {
      report.fail(`artifact_${name}`, e.message);
    }
  }

  // ── 8. Model identity ────────────────────────────────────────────────
  console.log('\n8. Model identity');
  try {
    const manifestPath = path.join(RESULTS_DIR, '..', '..', 'models', 'risk-guard-bnn', 'model', 'fixtures', 'model-manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.artifactSha256 === MODEL.artifactSha256) {
      report.pass('model_hash', `Artifact SHA-256 matches: ${MODEL.artifactSha256}`);
    } else {
      report.fail('model_hash', `Manifest ${manifest.artifactSha256} != config ${MODEL.artifactSha256}`);
    }
    if (manifest.schemaHash === MODEL.schemaHash) {
      report.pass('schema_hash', 'Schema hash matches');
    } else {
      report.fail('schema_hash', `Manifest ${manifest.schemaHash} != config ${MODEL.schemaHash}`);
    }
    if (manifest.dataRuntimeHash === MODEL.dataRuntimeHash) {
      report.pass('data_runtime_hash', 'Data runtime hash matches');
    } else {
      report.fail('data_runtime_hash', `Manifest ${manifest.dataRuntimeHash} != config ${MODEL.dataRuntimeHash}`);
    }
  } catch (e) {
    report.fail('model_identity', e.message);
  }

  // ── Summary ──────────────────────────────────────────────────────────
  console.log('\n=== Preflight Summary ===');
  console.log(`Checks: ${report.checks.length} | Pass: ${report.checks.filter(c => c.status === 'PASS').length} | Fail: ${report.checks.filter(c => c.status === 'FAIL').length} | Warn: ${report.checks.filter(c => c.status === 'WARN').length}`);

  if (report.blockers.length > 0) {
    console.log('\nBLOCKERS:');
    for (const b of report.blockers) console.log(`  - ${b}`);
  }
  if (report.warnings.length > 0) {
    console.log('\nWARNINGS:');
    for (const w of report.warnings) console.log(`  - ${w}`);
  }

  console.log(`\nStatus: ${report.ready ? 'READY' : 'BLOCKED'}`);

  // Save report
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const reportPath = path.join(RESULTS_DIR, 'preflight-report.json');
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    chainId: CHAIN_ID,
    route: routeName,
    ready: report.ready,
    checks: report.checks,
    blockers: report.blockers,
    warnings: report.warnings,
    quotes: report.quotes,
    agentAddress: agentAddress,
    explorerBase: EXPLORER_BASE,
  }, null, 2));
  console.log(`\nReport saved: ${reportPath}`);

  process.exit(report.ready ? 0 : 1);
}

run().catch(e => { console.error('Preflight failed:', e); process.exit(2); });
