/**
 * prepare-live-eac.mjs
 *
 * Builds exact calldata for live ENS Enhanced Access Control grants on Sepolia.
 * Reads the deployment manifest (deployments/ens-live-directory.json), uses the
 * actual dedicated child resolvers for each model -- NOT the root resolver.
 *
 * Topology (from live deployment):
 *   root resolver:    0x991909eFAFD3d15BF18355F4d8Cf7aC359E4A3aD  (parent, untouched)
 *   risk-bnn resolver: 0x5290Fc6cb495BC03a91FC2E5B4A1bF18362D9080 (dedicated)
 *   bytechat resolver: 0x8f6De5735C32458D8560BCceC249f0F42dC357ab (dedicated)
 *
 * Each agent gets grantSetterRoles for "version" key ONLY on its own dedicated
 * resolver. Grants are resolver-wide + key-scoped (no name scope in protocol),
 * so root resolver must NEVER receive agent grants.
 *
 * NO broadcasts, NO private keys, NO .env reads. Agent addresses are parameters.
 * Positive writes (grant/setText/revoke) are real tx targets for later broadcast.
 * Negative checks (deny root/sibling/protected) can be verified via eth_call.
 */

import { readFile, writeFile } from 'node:fs/promises';
import {
  encodeFunctionData, bytesToHex, keccak256, stringToHex,
  encodeAbiParameters, getAddress
} from 'viem';
import { normalize, packetToBytes } from 'viem/ens';
import { SETTER_ABI, setterCall } from '../src/publish.mjs';

// ---- Constants from PermissionedResolverLib.sol ----
const ROLE_SET_TEXT = 1n << 4n;

// Protected text keys that agents must NEVER be granted
const PROTECTED_KEYS = [
  'model-hash', 'schema', 'input-schema', 'output-schema', 'class', 'payment-preference'
];

// The only key agents are granted
const ALLOWED_KEY = 'version';

// ---- Helpers ----

function textResource(key) {
  return BigInt(keccak256(stringToHex(key)));
}

function buildGrantSetterRolesCalldata(name, key, agent) {
  const setter = setterCall(name, 'text', key, '');
  return encodeFunctionData({
    abi: SETTER_ABI,
    functionName: 'grantSetterRoles',
    args: [setter, agent]
  });
}

function buildRevokeCalldata(resource, roleBitmap, agent) {
  return encodeFunctionData({
    abi: SETTER_ABI,
    functionName: 'revokeRoles',
    args: [resource, roleBitmap, agent]
  });
}

function buildHasRolesCalldata(resource, roleBitmap, agent) {
  return encodeFunctionData({
    abi: SETTER_ABI,
    functionName: 'hasRoles',
    args: [resource, roleBitmap, agent]
  });
}

function buildSetTextCalldata(name, key, value) {
  return setterCall(name, 'text', key, value);
}

function buildMulticallCalldata(calls) {
  return encodeFunctionData({
    abi: SETTER_ABI,
    functionName: 'multicall',
    args: [calls]
  });
}

// ---- Manifest reader ----

/**
 * Extract the actual dedicated child resolver addresses from the deployment
 * manifest. The manifest has a `children` array with real deployed resolver
 * proxy addresses, distinct from the root resolver.
 */
export function readTopology(manifest) {
  const rootResolver = getAddress(manifest.rootResolver);
  const rootOwner = getAddress(manifest.owner);
  const children = manifest.children;

  if (!Array.isArray(children) || children.length < 2) {
    throw Error('Manifest must have at least 2 children with dedicated resolvers');
  }

  const bnn = children.find(c => c.name === 'risk-bnn.onchainai.eth') || children.find(c => c.name === 'risk-bnn.klarityy.eth');
  const bytechat = children.find(c => c.name === 'bytechat.onchainai.eth') || children.find(c => c.name === 'davinci.klarityy.eth');
  if (!bnn || !bytechat) throw Error('Missing risk-bnn or bytechat child in manifest');

  const bnnResolver = getAddress(bnn.resolver);
  const bytechatResolver = getAddress(bytechat.resolver);

  // Critical: dedicated resolvers must be distinct from each other AND from root
  if (bnnResolver === bytechatResolver) throw Error('Child resolvers must be distinct');
  if (bnnResolver === rootResolver) throw Error('BNN resolver must not be root resolver');
  if (bytechatResolver === rootResolver) throw Error('Bytechat resolver must not be root resolver');

  return { rootResolver, rootOwner, bnnResolver, bytechatResolver, bnnName: bnn.name, bytechatName: bytechat.name };
}

/**
 * Compute the fee budget from actual deployment receipt gas prices,
 * including already-spent gas as an aggregate.
 */
function computeFeeBudget(manifest, txCount) {
  const sharedBudgetWei = 40000000000000000n; // 0.04 ETH

  // Sum actual gas spent from receipts
  let alreadySpentWei = 0n;
  const gasPrices = [];
  for (const r of (manifest.receipts || [])) {
    if (r.feeWei) alreadySpentWei += BigInt(r.feeWei);
    if (r.effectiveGasPrice) gasPrices.push(BigInt(r.effectiveGasPrice));
  }

  // Use actual observed gas prices (Sepolia ~70k wei), not arbitrary 30 gwei
  const observedMaxGasPrice = gasPrices.length > 0
    ? gasPrices.reduce((a, b) => a > b ? a : b, 0n)
    : 100000n; // 100k wei fallback if no receipts
  // 2x headroom over observed max for safety
  const estimatedGasPrice = observedMaxGasPrice * 2n;

  const maxGasPerTx = 200000n; // grantSetterRoles ~100k, multicall ~150k, headroom
  const estimatedEacCostWei = BigInt(txCount) * maxGasPerTx * estimatedGasPrice;
  const totalProjectedWei = alreadySpentWei + estimatedEacCostWei;

  return {
    estimatedTxCount: txCount,
    maxEstimatedGasPerTx: Number(maxGasPerTx),
    observedMaxGasPriceWei: String(observedMaxGasPrice),
    estimatedGasPriceWei: String(estimatedGasPrice),
    alreadySpentWei: String(alreadySpentWei),
    alreadySpentEth: (Number(alreadySpentWei) / 1e18).toFixed(10),
    estimatedEacCostWei: String(estimatedEacCostWei),
    estimatedEacCostEth: (Number(estimatedEacCostWei) / 1e18).toFixed(10),
    totalProjectedWei: String(totalProjectedWei),
    totalProjectedEth: (Number(totalProjectedWei) / 1e18).toFixed(10),
    sharedBudgetWei: String(sharedBudgetWei),
    sharedBudgetEth: '0.04',
    withinBudget: totalProjectedWei < sharedBudgetWei,
  };
}

// ---- Main plan builder ----

export function buildLiveEacPlan(manifest, bnnAgent, bytechatAgent) {
  // Validate agent addresses
  const bnnAddr = getAddress(bnnAgent);
  const bytechatAddr = getAddress(bytechatAgent);
  if (bnnAddr === bytechatAddr) throw Error('Agent addresses must be distinct');

  // Read actual topology from deployment manifest
  const { rootResolver, rootOwner, bnnResolver, bytechatResolver, bnnName, bytechatName } = readTopology(manifest);

  const versionResource = textResource(ALLOWED_KEY);
  const protectedResources = PROTECTED_KEYS.map(k => ({
    key: k,
    resource: textResource(k)
  }));

  const models = [
    { name: bnnName, agent: bnnAddr, resolver: bnnResolver },
    { name: bytechatName, agent: bytechatAddr, resolver: bytechatResolver },
  ];

  const steps = [];
  const negativeChecks = [];

  for (const model of models) {
    const { name, agent, resolver } = model;
    const otherModel = models.find(m => m.name !== name);

    // --- STEP: Grant version text setter role on model's DEDICATED resolver ---
    const grantCalldata = buildGrantSetterRolesCalldata(name, ALLOWED_KEY, agent);
    steps.push({
      phase: 'grant',
      description: `Grant ROLE_SET_TEXT for "version" to ${agent} on dedicated resolver ${resolver}`,
      model: name,
      to: resolver,
      calldata: grantCalldata,
      functionName: 'grantSetterRoles',
      type: 'transaction',
      from: rootOwner,
    });

    // --- STEP: Positive write - setText version on own dedicated resolver ---
    const setVersionCall = buildSetTextCalldata(name, ALLOWED_KEY, `eac-live-${name.split('.')[0]}`);
    const writeCalldata = buildMulticallCalldata([setVersionCall]);
    steps.push({
      phase: 'positive-write',
      description: `Agent sets version text record on own dedicated resolver`,
      model: name,
      to: resolver,
      calldata: writeCalldata,
      functionName: 'multicall',
      type: 'transaction',
      from: agent,
    });

    // --- NEGATIVE: Agent denied on ROOT resolver (never granted there) ---
    const rootWriteCalldata = buildMulticallCalldata([setVersionCall]);
    negativeChecks.push({
      phase: 'deny-root-resolver',
      description: `Agent MUST NOT write on root resolver ${rootResolver}`,
      model: name,
      to: rootResolver,
      calldata: rootWriteCalldata,
      functionName: 'multicall',
      type: 'eth_call',
      from: agent,
      expectRevert: true,
    });

    // --- NEGATIVE: Agent denied on SIBLING's dedicated resolver ---
    const siblingWriteCalldata = buildMulticallCalldata([
      buildSetTextCalldata(otherModel.name, ALLOWED_KEY, 'cross-write-attempt')
    ]);
    negativeChecks.push({
      phase: 'deny-sibling-resolver',
      description: `Agent MUST NOT write on sibling resolver ${otherModel.resolver}`,
      model: name,
      to: otherModel.resolver,
      calldata: siblingWriteCalldata,
      functionName: 'multicall',
      type: 'eth_call',
      from: agent,
      expectRevert: true,
      siblingResolver: otherModel.resolver,
      siblingModel: otherModel.name,
    });

    // --- NEGATIVE: Deny protected key writes on own resolver ---
    for (const pk of PROTECTED_KEYS) {
      const protectedSetCall = buildSetTextCalldata(name, pk, 'forbidden');
      const protectedMulticall = buildMulticallCalldata([protectedSetCall]);
      negativeChecks.push({
        phase: 'deny-protected-key',
        description: `Agent MUST NOT write key "${pk}" on own resolver`,
        model: name,
        to: resolver,
        calldata: protectedMulticall,
        functionName: 'multicall',
        type: 'eth_call',
        from: agent,
        expectRevert: true,
        protectedKey: pk,
      });
    }

    // --- NEGATIVE: hasRoles false for protected resources on own resolver ---
    for (const pk of protectedResources) {
      negativeChecks.push({
        phase: 'deny-protected-hasRoles',
        description: `hasRoles for "${pk.key}" must return false on own resolver`,
        model: name,
        to: resolver,
        calldata: buildHasRolesCalldata(pk.resource, ROLE_SET_TEXT, agent),
        functionName: 'hasRoles',
        type: 'eth_call',
        from: agent,
        expectResult: false,
        protectedKey: pk.key,
      });
    }

    // --- STEP: Revoke version grant ---
    const revokeCalldata = buildRevokeCalldata(versionResource, ROLE_SET_TEXT, agent);
    steps.push({
      phase: 'revoke',
      description: `Revoke ROLE_SET_TEXT for "version" from ${agent} on ${resolver}`,
      model: name,
      to: resolver,
      calldata: revokeCalldata,
      functionName: 'revokeRoles',
      type: 'transaction',
      from: rootOwner,
    });

    // --- NEGATIVE: Post-revoke deny on own resolver ---
    negativeChecks.push({
      phase: 'deny-post-revoke',
      description: `Agent MUST NOT write version after revocation on ${resolver}`,
      model: name,
      to: resolver,
      calldata: writeCalldata,
      functionName: 'multicall',
      type: 'eth_call',
      from: agent,
      expectRevert: true,
    });

    // --- STEP: Restore version grant (final desired state) ---
    const restoreCalldata = buildGrantSetterRolesCalldata(name, ALLOWED_KEY, agent);
    steps.push({
      phase: 'restore',
      description: `Restore ROLE_SET_TEXT for "version" to ${agent} on ${resolver} (final grant)`,
      model: name,
      to: resolver,
      calldata: restoreCalldata,
      functionName: 'grantSetterRoles',
      type: 'transaction',
      from: rootOwner,
    });
  }

  const feeBudget = computeFeeBudget(manifest, steps.length);

  return {
    mode: 'live-eac-plan',
    chainId: 11155111,
    prepared: new Date().toISOString(),
    testnetBroadcasts: false,
    agentAddressesBound: bnnAddr !== getAddress('0x' + '00'.repeat(20)),
    rootResolver,
    rootOwner,
    models: models.map(m => ({ name: m.name, agent: m.agent, resolver: m.resolver })),
    topology: {
      mode: 'isolated_dedicated_resolvers',
      rootResolver,
      bnnResolver,
      bytechatResolver,
      distinctResolvers: true,
      rootResolverUntouched: true,
    },
    allowedKey: ALLOWED_KEY,
    protectedKeys: PROTECTED_KEYS,
    versionResource: '0x' + versionResource.toString(16).padStart(64, '0'),
    protectedResources: protectedResources.map(p => ({
      key: p.key,
      resource: '0x' + p.resource.toString(16).padStart(64, '0'),
    })),
    feeBudget,
    steps,
    negativeChecks,
    selectors: {
      grantSetterRoles: '0xccd3eaff',
      revokeRoles: '0xdfa70d8b',
      hasRoles: '0xd3bf89b1',
      setText: '0xc7279f88',
      multicall: '0xac9650d8',
    },
    status: {
      complete: false,
      blockers: [
        'Agent wallet addresses are fixture placeholders until real addresses bound',
        'Runtime UR fetch of version records before/after not yet executed',
        'Fable spec review required after real agent addresses are bound',
      ],
    },
  };
}

// ---- CLI entrypoint ----

const isMain = process.argv[1]?.endsWith('prepare-live-eac.mjs');
if (isMain) {
  const bnnAgent = process.argv[2];
  const bytechatAgent = process.argv[3];
  if (!bnnAgent || !bytechatAgent) {
    console.error('Usage: node scripts/prepare-live-eac.mjs <bnn-agent-address> <bytechat-agent-address>');
    process.exit(1);
  }

  const manifest = JSON.parse(
    await readFile(new URL('../../deployments/ens-live-directory.json', import.meta.url), 'utf8')
  );

  const plan = buildLiveEacPlan(manifest, bnnAgent, bytechatAgent);

  await writeFile(
    new URL('../results/eac-live-plan.json', import.meta.url),
    JSON.stringify(plan, (_, v) => typeof v === 'bigint' ? String(v) : v, 2) + '\n'
  );

  console.log(`EAC live plan written: ${plan.steps.length} tx steps, ${plan.negativeChecks.length} negative checks`);
  console.log(`Fee estimate: ${plan.feeBudget.estimatedEacCostEth} ETH for EAC (${plan.feeBudget.alreadySpentEth} already spent)`);
  if (!plan.agentAddressesBound) {
    console.log('WARNING: Agent addresses are placeholder zero addresses. Re-run with real addresses.');
  }
}
