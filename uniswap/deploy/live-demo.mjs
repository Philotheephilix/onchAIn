import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canonical = path.resolve(root, '../models/risk-guard-bnn/contracts');
const modelRoot = path.resolve(canonical, '../model/fixtures');
const require = createRequire(path.join(canonical, 'package.json'));
export const { ethers } = require('ethers');
const coder = ethers.AbiCoder.defaultAbiCoder();
export const INFRA = Object.freeze({
  poolManager: '0xE03A1074c86CFeDd5C142C4F04F1a1536e203543',
  positionManager: '0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4',
  stateView: '0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c',
  permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3',
  factory: '0x4e59b44847b379578588920cA78FbF26c0B4956C',
});
export const POOL_TYPE = 'tuple(address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks)';
export const CONTEXT_TYPE = 'tuple(uint256 chainId,address actor,address adapter,bytes32 venueId,bool zeroForOne,uint256 amountIn,uint256 minAmountOut,uint64 expiresAt,uint64 nonce,uint64[3] words,bytes32 modelHash,bytes32 schemaHash)';
const PM_ABI = [`function poolManager() view returns(address)`, 'function permit2() view returns(address)', 'function nextTokenId() view returns(uint256)', 'function ownerOf(uint256) view returns(address)', `function initializePool(${POOL_TYPE},uint160) returns(int24)`, 'function modifyLiquidities(bytes,uint256)', 'function multicall(bytes[]) returns(bytes[])'];
const STATE_ABI = ['function poolManager() view returns(address)', 'function getSlot0(bytes32) view returns(uint160,int24,uint24,uint24)', 'function getLiquidity(bytes32) view returns(uint128)', 'function getFeeGrowthGlobals(bytes32) view returns(uint256,uint256)'];
const PERMIT_ABI = ['function approve(address,address,uint160,uint48)', 'function allowance(address,address,address) view returns(uint160,uint48,uint48)'];
const ERC_ABI = ['function balanceOf(address) view returns(uint256)', 'function allowance(address,address) view returns(uint256)', 'function approve(address,uint256) returns(bool)', 'function decimals() view returns(uint8)'];
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const serial = v => JSON.stringify(v, (_, x) => typeof x === 'bigint' ? x.toString() : x, 2);
const eq = (a,b,label) => { if (String(a).toLowerCase() !== String(b).toLowerCase()) throw Error(`${label}: drift`); };
const positive = (v,label) => { v=BigInt(v); if(v<=0n) throw Error(`${label} must be positive`); return v; };

// Source hashes in compiler metadata are checked against the current tree. Never recompile here.
export function loadArtifacts() {
  const all = {};
  for (const name of ['ModelStore','SentinelBNN','ContextRegistry','DemoToken','LocalDemoPolicy','GuardedSwapRouter','RiskGuardHook']) {
    const shared = ['ModelStore','SentinelBNN','ContextRegistry'].includes(name);
    const f = shared ? path.join(canonical,'build',`${name}.json`) : path.join(root,'out',`${name}.sol`,`${name}.json`);
    const raw=json(f), metadata=typeof raw.metadata==='string'?JSON.parse(raw.metadata):raw.metadata;
    const version = metadata?.compiler?.version ?? raw.compilerVersion;
    if (!version?.startsWith('0.8.30+commit.73712a01')) throw Error(`${name}: compiler drift`);
    const s=metadata.settings;
    if(s.evmVersion!==(shared?'shanghai':'cancun') || s.optimizer?.runs!==200 || !s.optimizer?.enabled || s.metadata?.bytecodeHash!=='none' || (shared && s.viaIR!==true)) throw Error(`${name}: settings drift`);
    for (const [n, source] of Object.entries(metadata.sources)) {
      const sourceFile=path.resolve(shared?canonical:root,n);
      eq(ethers.keccak256(fs.readFileSync(sourceFile)), source.keccak256, `${name} source ${n}`);
    }
    const bytecode=typeof raw.bytecode==='string'?raw.bytecode:raw.bytecode.object;
    const deployedBytecode=typeof raw.deployedBytecode==='string'?raw.deployedBytecode:raw.deployedBytecode.object;
    if (!ethers.isHexString(bytecode) || ethers.getBytes(bytecode).length>49152 || ethers.getBytes(deployedBytecode).length>24576) throw Error(`${name}: invalid bytecode/size`);
    const links=raw.linkReferences??raw.bytecode?.linkReferences??{};
    if(Object.values(links).some(x=>Object.keys(x).length)) throw Error(`${name}: unlinked artifact`);
    all[name]={abi:raw.abi,bytecode,deployedBytecode,origin:shared?'canonical':'product',immutableReferences:raw.immutableReferences??raw.deployedBytecode?.immutableReferences??{}};
  }
  all.model=json(path.join(modelRoot,'model-manifest.json'));
  all.payload='0x'+fs.readFileSync(path.join(modelRoot,'payload.bin')).toString('hex');
  all.fixtures=json(path.join(root,'fixtures/contexts.json')).fixtures;
  eq(ethers.keccak256(all.payload),all.model.payloadKeccak,'payload');
  eq(ethers.keccak256('0x00'+all.payload.slice(2)),all.model.dataRuntimeHash,'data runtime');
  eq(ethers.keccak256(all.SentinelBNN.deployedBytecode),json(path.join(canonical,'results/local-runtime-identity.json')).inferenceRuntimeHash,'canonical runtime');
  all.fingerprint=ethers.keccak256(ethers.toUtf8Bytes(serial(all)));
  return all;
}

export function mineHook(factory, initcode, maxAttempts=200000) {
  const initcodeHash=ethers.keccak256(initcode);
  for(let i=0;i<maxAttempts;i++) {
    const salt=ethers.zeroPadValue(ethers.toBeHex(i),32), address=ethers.getCreate2Address(factory,salt,initcodeHash);
    if((BigInt(address)&0x3fffn)===0x80n) return {salt,address,initcodeHash,attempts:i+1};
  }
  throw Error('Hook mining exhausted bounded attempts');
}

// Exact integer TickMath +/-600 constants, pinned v4 TickMath; floor divisions mirror LiquidityAmounts.
export function liquidityForAmounts(amount0,amount1) {
  amount0=positive(amount0,'amount0'); amount1=positive(amount1,'amount1');
  const sqrtA=76886731765546235930195592750n, sqrtB=81640896826356156310682304526n, sqrtP=1n<<96n;
  const l0=amount0*((sqrtP*sqrtB)/sqrtP)/(sqrtB-sqrtP);
  const l1=amount1*sqrtP/(sqrtP-sqrtA);
  const liquidity=l0<l1?l0:l1;
  if(liquidity<=0n || liquidity>=(1n<<128n)) throw Error('liquidity out of uint128 bounds');
  return {sqrtA,sqrtB,liquidity,tickLower:-600,tickUpper:600};
}
export function decodeDenial(data) {
  const outerI=new ethers.Interface(['error WrappedError(address target,bytes4 selector,bytes reason,bytes details)']);
  const innerI=new ethers.Interface(['error RiskDenied(bytes32 contextId,bytes32 inputHash,bytes32 modelHash,uint16 score,uint64 policyVersion)']);
  let outer=null,inner=null;
  try { const e=outerI.parseError(data); if(e) {outer={name:e.name,target:e.args[0],selector:e.args[1],reason:e.args[2],details:e.args[3]};data=e.args[2];} } catch {}
  try { const e=innerI.parseError(data); if(e) inner={name:e.name,contextId:e.args[0],inputHash:e.args[1],modelHash:e.args[2],score:String(e.args[3]),policyVersion:String(e.args[4])}; } catch {}
  return {outer,inner};
}
function errorData(e) { return e?.data??e?.error?.data??e?.info?.error?.data??null; }

export function createBudgetJournal({maxTotalWei,maxFeePerGas,maxGasPerTx,allowExpectedReverts=false}) {
  maxTotalWei=positive(maxTotalWei,'maxTotalWei');maxFeePerGas=positive(maxFeePerGas,'maxFeePerGas');maxGasPerTx=positive(maxGasPerTx,'maxGasPerTx');
  let reserved=0n;const records=[];
  return {
    maxFeePerGas,maxGasPerTx,allowExpectedReverts,
    reserve(label,gas,expectedRevert=false,value=0n) {
      gas=positive(gas,'gas');value=BigInt(value);
      if(value<0n) throw Error('negative value');
      if(expectedRevert&&!allowExpectedReverts) throw Error('expected reverts not explicitly allowed');
      if(gas>maxGasPerTx) throw Error('per-transaction gas cap exceeded');
      const bound=gas*maxFeePerGas+value;
      if(reserved+bound>maxTotalWei) throw Error('total budget exceeded');
      reserved+=bound;records.push({label,gasLimit:String(gas),worstCaseWei:String(bound),state:'reserved'});
      return records.length-1;
    },
    submitted(i,hash) {records[i].transactionHash=hash;records[i].state='submitted';},
    receipt(i,r) { records[i].state='mined';records[i].receipt=publicReceipt(r); },
    public() {return {maxTotalWei:String(maxTotalWei),maxFeePerGas:String(maxFeePerGas),maxGasPerTx:String(maxGasPerTx),reservedWei:String(reserved),allowExpectedReverts,records};},
  };
}
function publicReceipt(r) {
  return {transactionHash:r.hash,blockNumber:r.blockNumber,blockHash:r.blockHash,status:r.status,gasUsed:String(r.gasUsed),gasPrice:String(r.gasPrice),feeWei:String(r.gasUsed*r.gasPrice),contractAddress:r.contractAddress,logs:r.logs.map(l=>({address:l.address,topics:l.topics,data:l.data,index:l.index})),explorer:`https://sepolia.etherscan.io/tx/${r.hash}`};
}
async function chain(provider) { eq((await provider.getNetwork()).chainId,11155111n,'required chain 11155111'); }

export async function prepare({provider,signer,amount0Max,amount1Max,amountIn,minAmountOut,initialSupply,contextNonceBase,ttlSeconds=3600,approvedSyntheticVenueScope=null}) {
  await chain(provider);
  if(!signer || signer.provider!==provider) throw Error('common passed signer/provider required');
  const artifacts=loadArtifacts();const actor=await signer.getAddress();
  amount0Max=positive(amount0Max,'amount0Max');amount1Max=positive(amount1Max,'amount1Max');amountIn=positive(amountIn,'amountIn');minAmountOut=positive(minAmountOut,'minAmountOut');initialSupply=positive(initialSupply,'initialSupply');
  if(amount0Max+3n*amountIn>initialSupply||amount1Max>initialSupply||amountIn>=(1n<<127n)||amount0Max>=(1n<<128n)||amount1Max>=(1n<<128n)) throw Error('token caps/supply out of bounds');
  if(!Number.isInteger(ttlSeconds)||ttlSeconds<300||ttlSeconds>86400) throw Error('ttl outside 300..86400');
  contextNonceBase=BigInt(contextNonceBase);if(contextNonceBase<0n||contextNonceBase+3n>=(1n<<64n)) throw Error('context nonce out of bounds');
  const block=await provider.getBlock('latest');const infrastructure={};
  for(const [name,address] of Object.entries(INFRA)) {
    const code=await provider.getCode(address,block.number);if(code==='0x') throw Error(`${name} missing code`);
    infrastructure[name]={address,codeHash:ethers.keccak256(code),bytes:ethers.getBytes(code).length};
  }
  const pm=new ethers.Contract(INFRA.positionManager,PM_ABI,provider),state=new ethers.Contract(INFRA.stateView,STATE_ABI,provider);
  eq(await pm.poolManager({blockTag:block.number}),INFRA.poolManager,'PositionManager manager');
  eq(await pm.permit2({blockTag:block.number}),INFRA.permit2,'PositionManager Permit2');
  eq(await state.poolManager({blockTag:block.number}),INFRA.poolManager,'StateView manager');
  const {validateScope}=await import('../../scripts/live-demo-coordinator.mjs');
  let validatedScope=null;
  if(approvedSyntheticVenueScope) validatedScope=validateScope(approvedSyntheticVenueScope,{model:artifacts.model,actor,reviewPath:approvedSyntheticVenueScope.reviewEvidencePath});
  const approvalValid=!!validatedScope;
  return {version:1,chainId:11155111,actor,block:{number:block.number,hash:block.hash,timestamp:block.timestamp},infrastructure,artifactFingerprint:artifacts.fingerprint,
    caps:{amount0Max:String(amount0Max),amount1Max:String(amount1Max),amountIn:String(amountIn),minAmountOut:String(minAmountOut),initialSupply:String(initialSupply)},
    ttlSeconds,contextNonceBase:String(contextNonceBase),policyMode:'local_core',executionReady:approvalValid,
    modelExecutionReady:artifacts.model.executionReady,modelHash:artifacts.model.artifactSha256,schemaHash:artifacts.model.schemaHash,
    mapping:{scope:'synthetic model categories remain fixed; actual venue binding lives in admitted context registry',syntheticTokenIn:artifacts.fixtures.safe.raw.token_in,syntheticTokenOut:artifacts.fixtures.safe.raw.token_out,approvedSyntheticVenueScope},
    blockers:approvalValid?[]:['Reviewed real venue mapping/common artifact refreeze OR reviewed synthetic_admitted_venue scope approval required; frozen model executionReady remains false'],
    sources:['https://developers.uniswap.org/docs/protocols/v4/deployments','https://developers.uniswap.org/docs/protocols/v4/guides/create-pool','https://github.com/Uniswap/v4-periphery/blob/7ebd04b161745b75ed0c24ba2df3bc7c25f65606/src/PositionManager.sol']};
}

// Read-only dry-run: constructor dependency cycle cannot be fully eth_called without a fork.
export async function dryRun({provider,signer,plan}) {
  await chain(provider);eq(await signer.getAddress(),plan.actor,'actor');
  eq(loadArtifacts().fingerprint,plan.artifactFingerprint,'artifact fingerprint');
  for(const [name,x] of Object.entries(plan.infrastructure)) eq(ethers.keccak256(await provider.getCode(x.address)),x.codeHash,`${name} code`);
  return {mode:'read_only_preflight',broadcast:false,executionReady:plan.executionReady,blockers:plan.blockers,
    liquidity:liquidityForAmounts(plan.caps.amount0Max,plan.caps.amount1Max),
    fullSimulation:false,fullSimulationBlocker:'Run fork integration test; eth_call cannot persist the CREATE/router/hook/registry dependency sequence'};
}

// Read-only reconciliation; no signer, reservation mutation, or checkpoint writes.
export async function reconcileTokensOnly({provider,plan,checkpoint,budget}) {
  await chain(provider);const a=loadArtifacts();
  eq(plan.actor,checkpoint.actor,'resume actor');eq(plan.artifactFingerprint,a.fingerprint,'resume artifact');
  for(const k of ['chainId','artifactFingerprint','caps','modelHash','schemaHash','mapping','contextNonceBase','ttlSeconds','infrastructure'])
    eq(serial(checkpoint[k]),serial(plan[k]),`resume ${k}`);
  if(checkpoint.chainId!==11155111||checkpoint.mode!=='sepolia_live_attempt'||checkpoint.complete!==false||serial(Object.keys(checkpoint.deployments).sort())!==serial(['tokenA','tokenB'])||checkpoint.receipts.length!==2||checkpoint.swaps.length!==0)throw Error('Only completed tokenA/tokenB prefix can resume');
  if(budget.maxTotalWei!=='40000000000000000'||budget.pendingWei!=='0'||budget.records.length!==2||serial(checkpoint.journal.records)!==serial(budget.records))throw Error('Resume budget reservations drift');
  let spent=0n,lastNonce=null;
  for(const [i,label] of ['tokenA','tokenB'].entries()) {
    const d=checkpoint.deployments[label],saved=checkpoint.receipts[i],entry=budget.records[i];
    if(entry.state!=='mined'||entry.label!==`deploy:${label}`||saved.label!==entry.label||entry.status!==1||entry.valueWei!=='0'||!Number.isSafeInteger(entry.nonce)||entry.nonce<0)throw Error('Resume mined reservation mismatch');
    eq(entry.address,plan.actor,'resume reservation actor');eq(entry.transactionHash,d.transactionHash,'resume reservation hash');eq(saved.transactionHash,d.transactionHash,'resume saved hash');
    if(lastNonce!==null&&entry.nonce!==lastNonce+1)throw Error('Resume token nonce gap');lastNonce=entry.nonce;
    const t=await provider.getTransaction(d.transactionHash),r=await provider.getTransactionReceipt(d.transactionHash);
    if(!t||!r||t.to!==null||r.to!==null||Number(t.chainId)!==11155111||t.nonce!==entry.nonce||r.status!==1||BigInt(t.value)!==0n)throw Error('Resume transaction identity mismatch');
    eq(t.from,plan.actor,'resume sender');eq(r.from,plan.actor,'resume receipt sender');eq(r.hash,d.transactionHash,'resume receipt hash');
    eq(d.address,ethers.getCreateAddress({from:plan.actor,nonce:entry.nonce}),'resume CREATE');eq(r.contractAddress,d.address,'resume contract');eq(saved.contractAddress,d.address,'resume saved contract');
    const expected=await new ethers.ContractFactory(a.DemoToken.abi,a.DemoToken.bytecode).getDeployTransaction(`Demo Sentinel ${i?'B':'A'}`,i?'DSB':'DSA',BigInt(plan.caps.initialSupply),plan.actor);
    eq(t.data,expected.data,'resume token constructor');
    eq(t.gasLimit,entry.gasLimit,'resume gas reservation');if(BigInt(t.maxFeePerGas??t.gasPrice)*BigInt(t.gasLimit)>BigInt(entry.worstCaseWei))throw Error('Resume fee bound mismatch');
    for(const k of ['status','gasUsed','gasPrice','blockNumber','blockHash'])eq(saved[k],r[k],`resume receipt ${k}`);
    eq(entry.blockNumber,r.blockNumber,'resume budget block');const actual=BigInt(r.gasUsed)*BigInt(r.gasPrice);eq(entry.actualWei,actual,'resume actual cost');if(actual>BigInt(entry.worstCaseWei))throw Error('Resume cost exceeds reservation');spent+=actual;
    const code=await provider.getCode(d.address);eq(ethers.keccak256(code),d.codeHash,'resume recorded runtime');eq(code,a.DemoToken.deployedBytecode,'resume canonical token runtime');
  }
  eq(budget.spentWei,spent,'resume budget spent');eq(checkpoint.journal.spentWei,spent,'resume checkpoint spent');
  const tokens=Object.values(checkpoint.deployments).map(d=>d.address).sort((x,y)=>BigInt(x)<BigInt(y)?-1:1);eq(checkpoint.tokens.currency0,tokens[0],'resume currency0');eq(checkpoint.tokens.currency1,tokens[1],'resume currency1');
  const nextNonce=lastNonce+1;eq(await provider.getTransactionCount(plan.actor,'latest'),nextNonce,'resume latest nonce');eq(await provider.getTransactionCount(plan.actor,'pending'),nextNonce,'resume pending nonce');
  if(await provider.getCode(ethers.getCreateAddress({from:plan.actor,nonce:nextNonce}))!=='0x')throw Error('Resume next CREATE occupied');
  return {verified:true,nextNonce,spentWei:String(spent),tokens:checkpoint.tokens};
}
export function tokensResumeBinding({plan,checkpoint,budget}) {
  return ethers.keccak256(ethers.toUtf8Bytes(serial({plan,checkpoint,budget,implementation:ethers.keccak256(ethers.concat([fs.readFileSync(fileURLToPath(import.meta.url)),fs.readFileSync(path.resolve(root,'../scripts/live-demo-coordinator.mjs'))]))})));
}

/** Coordinator supplies signer, authorization, and durable journal. execute holds the
 * shared nonce lane for durable journals (local fork journals use the result run lock).
 * journal must provide reserve/submitted/receipt/public + maxFeePerGas,maxGasPerTx.
 * persist callback is awaited before sending and immediately after submission/receipt.
 * No automatic retries: rerun requires manual reconciliation of the checkpoint journal.
 */
export async function execute({provider,signer,plan,journal,persist,resultPath=path.join(root,'results/live-demo.json'),resumeTokensOnly=false,resumeReviewPath=null}) {
  if(resumeTokensOnly&&!resumeReviewPath)throw Error('Fresh independent resume review required');
  if(resumeTokensOnly&&(signer?.provider!==provider||journal?.chainId!==11155111||ethers.getAddress(journal.address)!==ethers.getAddress(plan?.actor)))throw Error('Resume signer/journal identity mismatch');
  if(!plan?.executionReady) throw Error('execution blocked: reviewed deployment scope missing');
  if(!journal||typeof persist!=='function') throw Error('common budget journal and durable persist callback required');
  if(journal.allowExpectedReverts!==true) throw Error('expected reverts must be explicitly budgeted before deployment');
  const scope=plan.mapping?.approvedSyntheticVenueScope;
  if(!scope?.reviewEvidencePath) throw Error('reviewed scope approval missing or drifted');
  const {validateScope,claimPrivate,withNonceLane}=await import('../../scripts/live-demo-coordinator.mjs');
  validateScope(scope,{actor:plan.actor,reviewPath:scope.reviewEvidencePath});
  await dryRun({provider,signer,plan});
  const run=async()=>{
  const checkpointPath=journal.stateDir?path.join(journal.stateDir,'uniswap-checkpoint.json'):resultPath;
  fs.mkdirSync(path.dirname(resultPath),{recursive:true});
  const runLock=resultPath+'.lock',runFd=fs.openSync(runLock,'wx',0o600);
  try {
  let resumed=null,verifiedResume=null;
  if(resumeTokensOnly) {
    if(!journal.stateDir)throw Error('Durable resume journal required');
    resumed=json(checkpointPath);eq(serial(resumed),serial(json(resultPath)),'resume checkpoint/result');
    const review=json(resumeReviewPath),binding=tokensResumeBinding({plan,checkpoint:resumed,budget:journal.public()});
    if(review.verdict!=='PASS'||review.role!=='independent-resume-spec-review'||!review.reviewer||!review.reviewedAt||review.binding!==binding)throw Error('Fresh independent resume review missing or drifted');
    verifiedResume=await reconcileTokensOnly({provider,plan,checkpoint:resumed,budget:journal.public()});
    // Preserve original failed attempt forever; one explicitly reviewed continuation only.
    const continuationCheckpoint=path.join(journal.stateDir,'uniswap-resume-checkpoint.json');
    resultPath=path.join(journal.stateDir,'uniswap-resume-result.json');
    if(fs.existsSync(resultPath)||fs.existsSync(continuationCheckpoint))throw Error('Existing continuation requires reconciliation; no automatic retry');
    claimPrivate(continuationCheckpoint,{complete:false,mode:'claimed-resume'});
    const {atomicPrivate}=await import('../../scripts/live-demo-coordinator.mjs');
    persist=async value=>atomicPrivate(continuationCheckpoint,value);
  } else {
    if(fs.existsSync(resultPath))throw Error('Existing checkpoint requires reconciliation; no redeployment retry');
    claimPrivate(checkpointPath,{complete:false,mode:'claimed'});
  }
  const a=loadArtifacts(),caps=Object.fromEntries(Object.entries(plan.caps).map(([k,v])=>[k,BigInt(v)]));
  const localFork=/anvil/i.test(await provider.send('web3_clientVersion',[]));
  const evidenceMode=localFork?'sepolia_fork':'sepolia_live_attempt';
  const result=resumed??{...plan,mode:evidenceMode,complete:false,deployments:{},receipts:[],swaps:[],model:{...a.model,inferenceRuntimeHash:ethers.keccak256(a.SentinelBNN.deployedBytecode)},journal:journal.public()};
  const save=async()=>{
    result.journal=journal.public();
    if(localFork) {
      // Fork transaction hashes have no public-chain explorer meaning, even if chainId matches.
      for(const r of result.receipts) r.explorer=null;
      for(const s of result.swaps) if(s.receipt) s.receipt.explorer=null;
      for(const r of result.journal.records??[]) if(r.receipt) r.receipt.explorer=null;
    }
    await persist(JSON.parse(serial(result)));fs.mkdirSync(path.dirname(resultPath),{recursive:true});fs.writeFileSync(resultPath,serial(result));
  };
  const contract=(address,abi)=>new ethers.Contract(address,abi,signer);
  let nonce=verifiedResume?.nextNonce??await provider.getTransactionCount(plan.actor,'pending');
  const tx=async(label,request,{expectedRevert=false,gasLimit=null}={})=>{
    await chain(provider);
    eq(await provider.getTransactionCount(plan.actor,'pending'),nonce,'exclusive coordinator nonce lane');
    const limit=gasLimit??((await provider.estimateGas({...request,from:plan.actor}))*120n/100n+10000n);
    const i=journal.reserve(label,limit,expectedRevert,request.value??0n,nonce);await save();
    eq(await provider.getTransactionCount(plan.actor,'pending'),nonce,'reserved nonce drift; no broadcast');
    let sent;try {sent=await signer.sendTransaction({...request,chainId:11155111,nonce,gasLimit:limit,maxFeePerGas:journal.maxFeePerGas,maxPriorityFeePerGas:journal.maxFeePerGas/10n});}catch {throw Error('Send outcome unknown; reconciliation required');}
    nonce++;journal.submitted(i,sent.hash);await save();
    let receipt;try{receipt=await sent.wait();}catch(e){if(!e.receipt) throw e;receipt=e.receipt;}
    journal.receipt(i,receipt);result.receipts.push({label,...publicReceipt(receipt)});await save();
    if(receipt.status!==(expectedRevert?0:1)) throw Error(`${label}: unexpected receipt status ${receipt.status}`);
    return receipt;
  };
  const call=async(label,c,name,args,opts)=>tx(label,await c[name].populateTransaction(...args),opts);
  const deploy=async(name,args,label=name)=>{
    const f=new ethers.ContractFactory(a[name].abi,a[name].bytecode,signer);
    const predicted=ethers.getCreateAddress({from:plan.actor,nonce});
    const receipt=await tx(`deploy:${label}`,await f.getDeployTransaction(...args));
    eq(receipt.contractAddress,predicted,`${label} address`);
    result.deployments[label]={address:predicted,transactionHash:receipt.hash,codeHash:ethers.keccak256(await provider.getCode(predicted))};await save();
    return contract(predicted,a[name].abi);
  };
  const runtime=async(name,c)=>{
    const bytes=ethers.getBytes(await provider.getCode(await c.getAddress()));const expected=ethers.getBytes(a[name].deployedBytecode);
    for(const ranges of Object.values(a[name].immutableReferences)) for(const {start,length} of ranges) {bytes.fill(0,start,start+length);expected.fill(0,start,start+length);}
    eq(ethers.keccak256(bytes),ethers.keccak256(expected),`${name} deployed runtime`);
  };
  try {
    await save();
    let t0=resumed?contract(resumed.deployments.tokenA.address,a.DemoToken.abi):await deploy('DemoToken',['Demo Sentinel A','DSA',caps.initialSupply,plan.actor],'tokenA');
    let t1=resumed?contract(resumed.deployments.tokenB.address,a.DemoToken.abi):await deploy('DemoToken',['Demo Sentinel B','DSB',caps.initialSupply,plan.actor],'tokenB');
    if(BigInt(await t0.getAddress())>BigInt(await t1.getAddress())) [t0,t1]=[t1,t0];
    const c0=await t0.getAddress(),c1=await t1.getAddress();result.tokens={currency0:c0,currency1:c1};
    eq(await t0.decimals(),18,'token0 decimals');eq(await t1.decimals(),18,'token1 decimals');
    await runtime('DemoToken',t0);await runtime('DemoToken',t1);
    const data=await deploy('ModelStore',[a.payload]);eq(ethers.keccak256(await provider.getCode(await data.getAddress())),a.model.dataRuntimeHash,'STOP data');
    const bnn=await deploy('SentinelBNN',[await data.getAddress(),a.model.dataRuntimeHash,plan.modelHash,plan.schemaHash]);await runtime('SentinelBNN',bnn);
    eq(await bnn.modelHash(),plan.modelHash,'model');eq(await bnn.schemaHash(),plan.schemaHash,'schema');
    const policy=await deploy('LocalDemoPolicy',[plan.actor,plan.modelHash,plan.schemaHash]);await runtime('LocalDemoPolicy',policy);
    const expiresAt=BigInt((await provider.getBlock('latest')).timestamp+plan.ttlSeconds);
    await call('policy:install',policy,'installLocalPolicy',[1,expiresAt,488,[],[]]);
    // Registry immutable admission needs actual poolId, which needs mined hook, which needs router.
    // Exactly two EOA txs precede registry CREATE: router CREATE, factory CREATE2 call.
    const registryAddress=ethers.getCreateAddress({from:plan.actor,nonce:nonce+2});
    if(await provider.getCode(registryAddress)!=='0x') throw Error('reserved registry address occupied');
    const router=await deploy('GuardedSwapRouter',[INFRA.poolManager,await bnn.getAddress(),registryAddress,plan.actor,c0,c1,3000,60]);await runtime('GuardedSwapRouter',router);
    eq(await router.hook(),ethers.ZeroAddress,'router starts disabled');
    const hookFactory=new ethers.ContractFactory(a.RiskGuardHook.abi,a.RiskGuardHook.bytecode,signer);
    const init=(await hookFactory.getDeployTransaction(INFRA.poolManager,await bnn.getAddress(),registryAddress,await policy.getAddress(),await router.getAddress(),c0,c1,3000,60)).data;
    const mined=mineHook(INFRA.factory,init);if(await provider.getCode(mined.address)!=='0x') throw Error('mined hook already occupied');
    result.mining={...mined,initcode:init};await save();
    await tx('deploy:RiskGuardHook',{to:INFRA.factory,data:mined.salt+init.slice(2)});
    const hook=contract(mined.address,a.RiskGuardHook.abi);await runtime('RiskGuardHook',hook);
    const key=[c0,c1,3000,60,mined.address],poolId=ethers.keccak256(coder.encode([POOL_TYPE],[key]));result.pool={key,poolId};
    const registry=await deploy('ContextRegistry',[plan.actor,plan.modelHash,plan.schemaHash,[await router.getAddress()],[poolId]]);
    eq(await registry.getAddress(),registryAddress,'reserved registry');await runtime('ContextRegistry',registry);
    eq(await hook.authorizedRouter(),await router.getAddress(),'hook router');eq(await hook.poolId(),poolId,'hook pool');
    await call('router:bind',router,'bindHook',[mined.address]);eq(await router.hook(),mined.address,'router hook');
    result.deployments.RiskGuardHook={address:mined.address,codeHash:ethers.keccak256(await provider.getCode(mined.address))};
    const pm=contract(INFRA.positionManager,PM_ABI),permit=contract(INFRA.permit2,PERMIT_ABI),state=contract(INFRA.stateView,STATE_ABI);
    for(const [t,cap,label] of [[t0,caps.amount0Max,'0'],[t1,caps.amount1Max,'1']]) {
      await call(`lp:erc20-approve${label}`,t,'approve',[INFRA.permit2,cap]);
      await call(`lp:permit2-approve${label}`,permit,'approve',[await t.getAddress(),INFRA.positionManager,cap,expiresAt]);
    }
    const lpBefore=[await t0.balanceOf(plan.actor),await t1.balanceOf(plan.actor)];
    const liquidity=liquidityForAmounts(caps.amount0Max,caps.amount1Max).liquidity;
    const mint=coder.encode([POOL_TYPE,'int24','int24','uint256','uint128','uint128','address','bytes'],[key,-600,600,liquidity,caps.amount0Max,caps.amount1Max,plan.actor,'0x']);
    const settle=coder.encode(['address','address'],[c0,c1]);
    const payload=coder.encode(['bytes','bytes[]'],['0x020d',[mint,settle]]);
    const mintReceipt=await call('pool:initialize-and-mint',pm,'multicall',[
      [pm.interface.encodeFunctionData('initializePool',[key,1n<<96n]),pm.interface.encodeFunctionData('modifyLiquidities',[payload,expiresAt])]]);
    // Derive NFT ID from receipt, not race-prone nextTokenId pre-read.
    const transferI=new ethers.Interface(['event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)']);
    const mintLogs=mintReceipt.logs.filter(l=>l.address.toLowerCase()===INFRA.positionManager.toLowerCase()).map(l=>{try{return transferI.parseLog(l);}catch{return null;}}).filter(l=>l&&l.args.from===ethers.ZeroAddress&&l.args.to.toLowerCase()===plan.actor.toLowerCase());
    if(mintLogs.length!==1) throw Error('expected exactly one LP NFT mint');
    const tokenId=mintLogs[0].args.tokenId;eq(await pm.ownerOf(tokenId),plan.actor,'LP NFT owner');
    const slot0=await state.getSlot0(poolId),activeLiquidity=await state.getLiquidity(poolId);
    eq(slot0[0],1n<<96n,'initialized sqrtPrice');eq(slot0[3],3000,'static LP fee');eq(activeLiquidity,liquidity,'active liquidity');
    const lpAfter=[await t0.balanceOf(plan.actor),await t1.balanceOf(plan.actor)];
    const actualFunding=lpBefore.map((v,i)=>v-lpAfter[i]);
    if(actualFunding.some((v,i)=>v<=0n||v>(i?caps.amount1Max:caps.amount0Max))) throw Error('LP actual funding outside caps');
    result.pool.lp={tokenId:String(tokenId),owner:plan.actor,liquidity:String(activeLiquidity),balanceDeltas:actualFunding.map(v=>String(-v)),receipt:mintReceipt.hash};
    for(const [t,label] of [[t0,'0'],[t1,'1']]) {
      await call(`lp:permit2-revoke${label}`,permit,'approve',[await t.getAddress(),INFRA.positionManager,0,0]);
      await call(`lp:erc20-revoke${label}`,t,'approve',[INFRA.permit2,0]);
      eq(await t.allowance(plan.actor,INFRA.permit2),0,'LP ERC20 allowance revoked');
      eq((await permit.allowance(plan.actor,await t.getAddress(),INFRA.positionManager))[0],0,'LP Permit2 revoked');
    }
    await call('swap:capped-approve',t0,'approve',[await router.getAddress(),3n*caps.amountIn]);
    const snapshot=async(id,blockTag)=>{
      const o={blockTag};return {actorToken0:String(await t0.balanceOf(plan.actor,o)),actorToken1:String(await t1.balanceOf(plan.actor,o)),managerToken0:String(await t0.balanceOf(INFRA.poolManager,o)),managerToken1:String(await t1.balanceOf(INFRA.poolManager,o)),slot0:Array.from(await state.getSlot0(poolId,o)).map(String),liquidity:String(await state.getLiquidity(poolId,o)),feeGrowth:Array.from(await state.getFeeGrowthGlobals(poolId,o)).map(String),consumed:await registry.consumed(id,o),activeActor:await router.activeActor(o),activeContext:await router.activeContext(o),evidenceId:await hook.allowedEvidenceId(id,o),allowance:String(await t0.allowance(plan.actor,await router.getAddress(),o))};
    };
    for(const [index,name] of ['safe','risk','defer'].entries()) {
      const fixture=a.fixtures[name];const raw=await bnn.evaluate(fixture.words);eq(raw[0],fixture.margin,`${name} margin`);eq(raw[1],fixture.score,`${name} score`);
      const expiry=BigInt((await provider.getBlock('latest')).timestamp+plan.ttlSeconds);
      const ctx=[11155111,plan.actor,await router.getAddress(),poolId,true,caps.amountIn,caps.minAmountOut,expiry,BigInt(plan.contextNonceBase)+BigInt(index+1),fixture.words,plan.modelHash,plan.schemaHash];
      const id=ethers.keccak256(coder.encode(['string',CONTEXT_TYPE],['SENTINEL_CONTEXT_V1',ctx]));
      await call(`context:${name}`,registry,'register',[ctx]);eq((await registry.getContext(id)).actor,plan.actor,'context actor');
      const request=await router.swapExactInput.populateTransaction(id,4295128740n);
      const beforeBlock=await provider.getBlockNumber(),before=await snapshot(id,beforeBlock);
      let simulation;try {simulation={success:true,amountOut:String(await router.swapExactInput.staticCall(id,4295128740n))};}catch(e){const data=errorData(e);simulation={success:false,data,decoded:decodeDenial(data??'0x')};}
      if(name==='safe') {if(!simulation.success||BigInt(simulation.amountOut)<caps.minAmountOut) throw Error('safe eth_call did not fully pass');}
      else {if(simulation.success||simulation.decoded.inner?.score!==String(fixture.score)||simulation.decoded.inner?.contextId!==id||simulation.decoded.inner?.modelHash!==plan.modelHash) throw Error(`${name}: eth_call lacks exact nested RiskDenied`);}
      const swap={name,contextId:id,context:ctx,rawInput:fixture.raw,words:fixture.words,inputHash:ethers.keccak256(coder.encode(['uint64[3]'],[fixture.words])),bnn:{margin:String(raw[0]),score:String(raw[1])},simulation,beforeBlock,before};result.swaps.push(swap);await save();
      const receipt=await tx(`swap:${name}`,request,name==='safe'?{}:{expectedRevert:true,gasLimit:journal.maxGasPerTx});
      const after=await snapshot(id,receipt.blockNumber);swap.receipt=publicReceipt(receipt);swap.after=after;
      swap.balanceDeltas={actorToken0:String(BigInt(after.actorToken0)-BigInt(before.actorToken0)),actorToken1:String(BigInt(after.actorToken1)-BigInt(before.actorToken1)),managerToken0:String(BigInt(after.managerToken0)-BigInt(before.managerToken0)),managerToken1:String(BigInt(after.managerToken1)-BigInt(before.managerToken1))};
      if(name==='safe') {
        if(!after.consumed||BigInt(swap.balanceDeltas.actorToken0)!==-caps.amountIn||BigInt(swap.balanceDeltas.actorToken1)<caps.minAmountOut||after.evidenceId===ethers.ZeroHash) throw Error('safe receipt/balances/consumption evidence failed');
        const swapTopic=ethers.id('Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)');
        if(!receipt.logs.some(l=>l.address.toLowerCase()===INFRA.poolManager.toLowerCase()&&l.topics[0]===swapTopic&&l.topics[1]===poolId)) throw Error('safe receipt missing actual PoolManager Swap');
        swap.allowedEvidence=Array.from(await hook.getEvidence(after.evidenceId));
      } else {
        swap.rollback={unchanged:serial(before)===serial(after),provenance:'block-indexed before/receipt snapshots; concurrent pool activity may invalidate comparison',ethereumNonceAndGasNotRolledBack:true};
        if(!swap.rollback.unchanged||receipt.logs.length!==0) throw Error(`${name}: rollback not established`);
        // Mined receipt never contains error bytes. Prefer trace, otherwise honest prior-block replay.
        let traceData=null;
        try{const trace=await provider.send('debug_traceTransaction',[receipt.hash,{tracer:'callTracer'}]);traceData=trace.output;swap.errorProvenance={kind:'debug_traceTransaction',failedTxHash:receipt.hash};}catch {swap.errorProvenance={kind:'prior_block_eth_call_replay',blockNumber:receipt.blockNumber-1,failedTxHash:receipt.hash,limitation:'replay not receipt-contained revert data; same-block intervening state not reconstructed'};try{await provider.call({...request,from:plan.actor,blockTag:receipt.blockNumber-1});}catch(e){traceData=errorData(e);}}
        swap.revertData=traceData;swap.decoded=decodeDenial(traceData??'0x');
        if(swap.decoded.inner?.score!==String(fixture.score)||swap.decoded.inner?.contextId!==id) throw Error(`${name}: mined revert cause provenance unavailable`);
      }
      await save();
    }
    await call('swap:revoke',t0,'approve',[await router.getAddress(),0]);eq(await t0.allowance(plan.actor,await router.getAddress()),0,'swap allowance revoked');
    result.complete=true;await save();return result;
  } catch(e) {
    result.failure={message:'Deployment stopped; inspect redacted checkpoint and reconcile journal before retry',code:null};await save();throw Error('Deployment stopped; reconciliation required');
  }
  } finally {fs.closeSync(runFd);fs.unlinkSync(runLock);}
  };
  return journal.stateDir?withNonceLane(journal,run):run();
}
