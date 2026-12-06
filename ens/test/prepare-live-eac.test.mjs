import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLiveEacPlan, readTopology } from '../scripts/prepare-live-eac.mjs';
import { SETTER_ABI, setterCall } from '../src/publish.mjs';
import {
  decodeFunctionData, keccak256, stringToHex, getAddress, parseAbi
} from 'viem';

// ---- Fixtures: actual live deployment addresses ----

const ROOT_RESOLVER      = '0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD';
const BNN_RESOLVER       = '0x5290Fc6cb495BC03a91FC2E5B4A1bF18362D9080';
const BYTECHAT_RESOLVER  = '0x8f6De5735C32458D8560BCceC249f0F42dC357ab';
const ROOT_OWNER         = '0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305';
const AGENT_BNN          = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const AGENT_BYTECHAT     = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';

const ROLE_SET_TEXT = 1n << 4n;
const PROTECTED_KEYS = [
  'model-hash', 'schema', 'input-schema', 'output-schema', 'class', 'payment-preference'
];

function manifest() {
  return {
    rootResolver: ROOT_RESOLVER,
    owner: ROOT_OWNER,
    children: [
      { name: 'risk-bnn.onchainai.eth', resolver: BNN_RESOLVER, plannedAddresses: {} },
      { name: 'bytechat.onchainai.eth', resolver: BYTECHAT_RESOLVER, plannedAddresses: {} },
    ],
    receipts: [
      { feeWei: '58529725200', effectiveGasPrice: '73960' },
      { feeWei: '59067856800', effectiveGasPrice: '74640' },
      { feeWei: '69308283772', effectiveGasPrice: '76726' },
    ],
  };
}

// Extended ABI for decoding all functions in plan
const DECODE_ABI = parseAbi([
  'function grantSetterRoles(bytes setter, address account) returns (bool)',
  'function revokeRoles(uint256 resource, uint256 roleBitmap, address account) returns (bool)',
  'function hasRoles(uint256 resource, uint256 roleBitmap, address account) view returns (bool)',
  'function setText(bytes name, string key, string value)',
  'function multicall(bytes[] calls) returns (bytes[])',
]);

// ===========================================================================
// Topology validation
// ===========================================================================

test('readTopology extracts dedicated resolvers distinct from root', () => {
  const t = readTopology(manifest());
  assert.equal(t.rootResolver, getAddress(ROOT_RESOLVER));
  assert.equal(t.bnnResolver, getAddress(BNN_RESOLVER));
  assert.equal(t.bytechatResolver, getAddress(BYTECHAT_RESOLVER));
  assert.notEqual(t.bnnResolver, t.rootResolver);
  assert.notEqual(t.bytechatResolver, t.rootResolver);
  assert.notEqual(t.bnnResolver, t.bytechatResolver);
});

test('readTopology rejects manifest where child resolver equals root', () => {
  const m = manifest();
  m.children[0].resolver = ROOT_RESOLVER;
  assert.throws(() => readTopology(m), /must not be root/i);
});

test('readTopology rejects manifest where child resolvers are same', () => {
  const m = manifest();
  m.children[1].resolver = BNN_RESOLVER;
  assert.throws(() => readTopology(m), /distinct/i);
});

test('readTopology rejects manifest missing children', () => {
  const m = manifest();
  m.children = [];
  assert.throws(() => readTopology(m), /at least 2/i);
});

// ===========================================================================
// Plan structure
// ===========================================================================

test('buildLiveEacPlan returns structured plan with dedicated topology', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  assert.equal(plan.mode, 'live-eac-plan');
  assert.equal(plan.chainId, 11155111);
  assert.equal(plan.testnetBroadcasts, false);
  assert.equal(plan.rootResolver, getAddress(ROOT_RESOLVER));
  assert.equal(plan.rootOwner, getAddress(ROOT_OWNER));
  assert.equal(plan.models.length, 2);
  assert.equal(plan.agentAddressesBound, true);
  assert.equal(plan.status.complete, false);

  // Topology section
  assert.equal(plan.topology.mode, 'isolated_dedicated_resolvers');
  assert.equal(plan.topology.rootResolverUntouched, true);
  assert.equal(plan.topology.bnnResolver, getAddress(BNN_RESOLVER));
  assert.equal(plan.topology.bytechatResolver, getAddress(BYTECHAT_RESOLVER));
});

test('models use their dedicated resolvers, not root', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const bnn = plan.models.find(m => m.name === 'risk-bnn.onchainai.eth');
  const bc  = plan.models.find(m => m.name === 'bytechat.onchainai.eth');

  assert.equal(bnn.resolver, getAddress(BNN_RESOLVER));
  assert.equal(bc.resolver, getAddress(BYTECHAT_RESOLVER));
  assert.notEqual(bnn.resolver, getAddress(ROOT_RESOLVER));
  assert.notEqual(bc.resolver, getAddress(ROOT_RESOLVER));
});

test('plan contains grant/write/revoke/restore steps per model (8 total)', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  assert.equal(plan.steps.length, 8);

  const phases = plan.steps.map(s => s.phase);
  assert.deepEqual(phases, [
    'grant', 'positive-write', 'revoke', 'restore',
    'grant', 'positive-write', 'revoke', 'restore',
  ]);

  for (const step of plan.steps) {
    assert.equal(step.type, 'transaction');
  }
});

// ===========================================================================
// Steps target dedicated resolvers, NOT root
// ===========================================================================

test('grant steps target dedicated resolvers', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const bnnGrant = plan.steps.find(s => s.model === 'risk-bnn.onchainai.eth' && s.phase === 'grant');
  const bcGrant  = plan.steps.find(s => s.model === 'bytechat.onchainai.eth' && s.phase === 'grant');

  assert.equal(bnnGrant.to, getAddress(BNN_RESOLVER));
  assert.equal(bcGrant.to, getAddress(BYTECHAT_RESOLVER));
  assert.notEqual(bnnGrant.to, getAddress(ROOT_RESOLVER));
  assert.notEqual(bcGrant.to, getAddress(ROOT_RESOLVER));
});

test('NO step targets root resolver', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const rootAddr = getAddress(ROOT_RESOLVER);

  for (const step of plan.steps) {
    assert.notEqual(step.to, rootAddr, `step "${step.description}" targets root resolver`);
  }
});

test('grant step calldata decodes to grantSetterRoles with correct args', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const grantStep = plan.steps[0];

  const decoded = decodeFunctionData({ abi: DECODE_ABI, data: grantStep.calldata });
  assert.equal(decoded.functionName, 'grantSetterRoles');
  assert.equal(getAddress(decoded.args[1]), getAddress(AGENT_BNN));

  const inner = decodeFunctionData({ abi: DECODE_ABI, data: decoded.args[0] });
  assert.equal(inner.functionName, 'setText');
  assert.equal(inner.args[1], 'version');
});

test('positive write step uses multicall wrapping setText version on dedicated resolver', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const writeStep = plan.steps[1];

  assert.equal(writeStep.from, getAddress(AGENT_BNN));
  assert.equal(writeStep.to, getAddress(BNN_RESOLVER));

  const decoded = decodeFunctionData({ abi: DECODE_ABI, data: writeStep.calldata });
  assert.equal(decoded.functionName, 'multicall');

  const inner = decodeFunctionData({ abi: DECODE_ABI, data: decoded.args[0][0] });
  assert.equal(inner.functionName, 'setText');
  assert.equal(inner.args[1], 'version');
});

test('revoke step targets correct resource and role bitmap on dedicated resolver', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const revokeStep = plan.steps[2];

  assert.equal(revokeStep.to, getAddress(BNN_RESOLVER));
  assert.equal(revokeStep.from, getAddress(ROOT_OWNER));

  const decoded = decodeFunctionData({ abi: DECODE_ABI, data: revokeStep.calldata });
  assert.equal(decoded.functionName, 'revokeRoles');
  const [resource, roleBitmap, account] = decoded.args;
  assert.equal(resource, BigInt(keccak256(stringToHex('version'))));
  assert.equal(roleBitmap, ROLE_SET_TEXT);
  assert.equal(getAddress(account), getAddress(AGENT_BNN));
});

test('restore step re-grants on dedicated resolver after revoke', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const restoreStep = plan.steps[3];

  assert.equal(restoreStep.phase, 'restore');
  assert.equal(restoreStep.to, getAddress(BNN_RESOLVER));
  assert.equal(restoreStep.from, getAddress(ROOT_OWNER));

  const decoded = decodeFunctionData({ abi: DECODE_ABI, data: restoreStep.calldata });
  assert.equal(decoded.functionName, 'grantSetterRoles');
});

// ===========================================================================
// Negative checks: root resolver denial
// ===========================================================================

test('deny-root-resolver checks exist for both agents', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const rootDenials = plan.negativeChecks.filter(c => c.phase === 'deny-root-resolver');

  assert.equal(rootDenials.length, 2);
  for (const check of rootDenials) {
    assert.equal(check.to, getAddress(ROOT_RESOLVER));
    assert.equal(check.type, 'eth_call');
    assert.equal(check.expectRevert, true);
  }
});

// ===========================================================================
// Negative checks: sibling resolver denial
// ===========================================================================

test('deny-sibling-resolver checks prevent cross-resolver writes', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const siblingDenials = plan.negativeChecks.filter(c => c.phase === 'deny-sibling-resolver');

  assert.equal(siblingDenials.length, 2);

  const bnnCheck = siblingDenials.find(c => c.model === 'risk-bnn.onchainai.eth');
  const bcCheck  = siblingDenials.find(c => c.model === 'bytechat.onchainai.eth');

  // BNN agent denied on bytechat resolver
  assert.equal(bnnCheck.to, getAddress(BYTECHAT_RESOLVER));
  assert.equal(bnnCheck.from, getAddress(AGENT_BNN));
  assert.equal(bnnCheck.expectRevert, true);

  // Bytechat agent denied on BNN resolver
  assert.equal(bcCheck.to, getAddress(BNN_RESOLVER));
  assert.equal(bcCheck.from, getAddress(AGENT_BYTECHAT));
  assert.equal(bcCheck.expectRevert, true);
});

// ===========================================================================
// Negative checks: protected keys
// ===========================================================================

test('negative checks deny all protected keys per model on dedicated resolvers', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const denyProtected = plan.negativeChecks.filter(c => c.phase === 'deny-protected-key');
  assert.equal(denyProtected.length, PROTECTED_KEYS.length * 2);

  for (const check of denyProtected) {
    assert.equal(check.type, 'eth_call');
    assert.equal(check.expectRevert, true);
    assert.ok(PROTECTED_KEYS.includes(check.protectedKey));
    // Must target own dedicated resolver, not root
    assert.notEqual(check.to, getAddress(ROOT_RESOLVER));
  }
});

test('hasRoles checks return false for protected resources on dedicated resolvers', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const hasRolesChecks = plan.negativeChecks.filter(c => c.phase === 'deny-protected-hasRoles');
  assert.equal(hasRolesChecks.length, PROTECTED_KEYS.length * 2);

  for (const check of hasRolesChecks) {
    assert.equal(check.expectResult, false);
    assert.notEqual(check.to, getAddress(ROOT_RESOLVER));

    const decoded = decodeFunctionData({ abi: DECODE_ABI, data: check.calldata });
    assert.equal(decoded.functionName, 'hasRoles');
    const [resource, roleBitmap] = decoded.args;
    assert.equal(roleBitmap, ROLE_SET_TEXT);
    assert.equal(resource, BigInt(keccak256(stringToHex(check.protectedKey))));
  }
});

// ===========================================================================
// Post-revoke denial
// ===========================================================================

test('post-revoke deny checks exist for both models on their own resolver', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const postRevoke = plan.negativeChecks.filter(c => c.phase === 'deny-post-revoke');
  assert.equal(postRevoke.length, 2);

  const bnnCheck = postRevoke.find(c => c.model === 'risk-bnn.onchainai.eth');
  const bcCheck  = postRevoke.find(c => c.model === 'bytechat.onchainai.eth');

  assert.equal(bnnCheck.to, getAddress(BNN_RESOLVER));
  assert.equal(bnnCheck.from, getAddress(AGENT_BNN));
  assert.equal(bnnCheck.expectRevert, true);

  assert.equal(bcCheck.to, getAddress(BYTECHAT_RESOLVER));
  assert.equal(bcCheck.from, getAddress(AGENT_BYTECHAT));
  assert.equal(bcCheck.expectRevert, true);
});

// ===========================================================================
// Resource hashes
// ===========================================================================

test('version resource matches keccak256 of "version"', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const expected = '0x' + BigInt(keccak256(stringToHex('version'))).toString(16).padStart(64, '0');
  assert.equal(plan.versionResource, expected);
});

test('protected resources match keccak256 of their keys', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  for (const pr of plan.protectedResources) {
    const expected = '0x' + BigInt(keccak256(stringToHex(pr.key))).toString(16).padStart(64, '0');
    assert.equal(pr.resource, expected, `resource mismatch for ${pr.key}`);
  }
});

// ===========================================================================
// Calldata encoding integrity
// ===========================================================================

test('all calldata is valid hex with correct 4-byte selector', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const selectors = new Set(Object.values(plan.selectors));

  for (const step of [...plan.steps, ...plan.negativeChecks]) {
    assert.match(step.calldata, /^0x[0-9a-f]+$/i, `invalid hex for ${step.description}`);
    assert.ok(step.calldata.length >= 10, `calldata too short for ${step.description}`);
    const sel = step.calldata.slice(0, 10).toLowerCase();
    assert.ok(selectors.has(sel), `unknown selector ${sel} in ${step.description}`);
  }
});

test('calldata is 32-byte aligned ABI encoding', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  for (const step of [...plan.steps, ...plan.negativeChecks]) {
    const dataHex = step.calldata.slice(10);
    assert.equal(dataHex.length % 64, 0, `non-aligned calldata in ${step.description}`);
  }
});

// ===========================================================================
// Fee budget with actual gas prices
// ===========================================================================

test('fee budget uses observed gas prices not arbitrary assumption', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  assert.equal(plan.feeBudget.withinBudget, true);
  // Observed max was 76726 wei, estimated should be 2x = 153452 wei
  assert.equal(plan.feeBudget.observedMaxGasPriceWei, '76726');
  assert.equal(plan.feeBudget.estimatedGasPriceWei, '153452');

  // Already spent should be sum of receipt feeWei
  assert.equal(plan.feeBudget.alreadySpentWei, String(58529725200n + 59067856800n + 69308283772n));

  // Total projected must be within 0.04 ETH
  assert.ok(BigInt(plan.feeBudget.totalProjectedWei) < 40000000000000000n);
  assert.equal(plan.feeBudget.estimatedTxCount, 8);
});

// ===========================================================================
// Sender correctness
// ===========================================================================

test('grant/revoke/restore from rootOwner, write from agent', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  for (const step of plan.steps) {
    if (['grant', 'revoke', 'restore'].includes(step.phase)) {
      assert.equal(step.from, getAddress(ROOT_OWNER), `${step.phase} must be from root owner`);
    }
    if (step.phase === 'positive-write') {
      const expectedAgent = step.model === 'risk-bnn.onchainai.eth'
        ? getAddress(AGENT_BNN) : getAddress(AGENT_BYTECHAT);
      assert.equal(step.from, expectedAgent, `write must be from model agent`);
    }
  }
});

// ===========================================================================
// Validation errors
// ===========================================================================

test('distinct agents required', () => {
  assert.throws(
    () => buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BNN),
    /distinct/i
  );
});

test('manifest with root resolver as child rejected (the original bug)', () => {
  const m = manifest();
  m.children[0].resolver = ROOT_RESOLVER;
  assert.throws(
    () => buildLiveEacPlan(m, AGENT_BNN, AGENT_BYTECHAT),
    /must not be root/i
  );
});

test('plan selectors match known function signatures', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  assert.equal(plan.selectors.grantSetterRoles, '0xccd3eaff');
  assert.equal(plan.selectors.revokeRoles, '0xdfa70d8b');
  assert.equal(plan.selectors.hasRoles, '0xd3bf89b1');
  assert.equal(plan.selectors.setText, '0xc7279f88');
  assert.equal(plan.selectors.multicall, '0xac9650d8');
});

test('bytechat model uses bytechat resolver with correct agent', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const bcSteps = plan.steps.filter(s => s.model === 'bytechat.onchainai.eth');
  assert.equal(bcSteps.length, 4);

  for (const step of bcSteps) {
    assert.equal(step.to, getAddress(BYTECHAT_RESOLVER));
  }

  const grantStep = bcSteps.find(s => s.phase === 'grant');
  const decoded = decodeFunctionData({ abi: DECODE_ABI, data: grantStep.calldata });
  assert.equal(getAddress(decoded.args[1]), getAddress(AGENT_BYTECHAT));
});

test('no fake addresses claimed real in plan output', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  const json = JSON.stringify(plan);

  // Real addresses present
  assert.ok(json.includes(getAddress(ROOT_RESOLVER)));
  assert.ok(json.includes(getAddress(BNN_RESOLVER)));
  assert.ok(json.includes(getAddress(BYTECHAT_RESOLVER)));
  assert.ok(json.includes(getAddress(ROOT_OWNER)));

  // No zero addresses
  assert.ok(!json.includes('0x' + '00'.repeat(20)));
});

test('root resolver preserved untouched in topology', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  assert.equal(plan.topology.rootResolverUntouched, true);
  assert.equal(plan.topology.rootResolver, getAddress(ROOT_RESOLVER));
});

test('status honestly reports incomplete with blockers', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);
  assert.equal(plan.status.complete, false);
  assert.ok(plan.status.blockers.length >= 2);
  assert.ok(plan.status.blockers.some(b => /version/i.test(b) || /runtime/i.test(b)));
  assert.ok(plan.status.blockers.some(b => /fable/i.test(b) || /review/i.test(b)));
});

// ===========================================================================
// Negative check counts
// ===========================================================================

test('negative checks total: 2 root + 2 sibling + 12 protected + 12 hasRoles + 2 post-revoke = 30', () => {
  const plan = buildLiveEacPlan(manifest(), AGENT_BNN, AGENT_BYTECHAT);

  const byPhase = {};
  for (const c of plan.negativeChecks) {
    byPhase[c.phase] = (byPhase[c.phase] || 0) + 1;
  }

  assert.equal(byPhase['deny-root-resolver'], 2);
  assert.equal(byPhase['deny-sibling-resolver'], 2);
  assert.equal(byPhase['deny-protected-key'], 12);     // 6 keys * 2 models
  assert.equal(byPhase['deny-protected-hasRoles'], 12); // 6 keys * 2 models
  assert.equal(byPhase['deny-post-revoke'], 2);
  assert.equal(plan.negativeChecks.length, 30);
});
