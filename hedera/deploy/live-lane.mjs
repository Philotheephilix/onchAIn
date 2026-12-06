// Hedera live lane: canonical artifacts, fixed route, bounded coordinator-only sends.
import fs from 'node:fs';import path from 'node:path';
import {ethers,loadArtifacts} from '../../uniswap/deploy/live-demo.mjs';
import {ROOT,openBudgetJournal,sendBounded,withNonceLane,claimPrivate,atomicPrivate,reservedCreateSequence,loadRootEnv,validateScope} from '../../scripts/live-demo-coordinator.mjs';
import {ROUTES,WHBAR,WHBAR_WRAPPER,SAUCERSWAP_ROUTER,SAUCERSWAP_QUOTER} from './config.mjs';
import {tinybarToWeibar,encodeSingleHopPath,minOutputWithSlippage} from './units.mjs';
const same=(a,b,label)=>{if(String(a).toLowerCase()!==String(b).toLowerCase())throw Error(`${label} drift`);};
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export function routePlan(){const r=ROUTES.WHBAR_USDC;return {name:'WHBAR_USDC',id:r.id,routeId:ethers.id(r.id),observationVenueId:ethers.id('HEDERA_SYNTHETIC_OBSERVATION'),tokenIn:r.tokenIn.evm,tokenOut:r.tokenOut.evm,fee:r.fee,amountIn:'10000000',actionCap:String(r.actionCap),epochCap:String(r.epochCap),approvalThreshold:String(r.approvalThreshold),epochDuration:String(r.epochDuration)};}
export function loadLaneArtifacts(){
  const a=loadArtifacts(),raw=json(path.join(ROOT,'hedera/build/HederaRiskExecutor.json'));
  const meta=typeof raw.metadata==='string'?JSON.parse(raw.metadata):raw.metadata;
  if(!meta?.compiler.version.startsWith('0.8.30+commit.73712a01')||meta.settings.evmVersion!=='shanghai'||!meta.settings.viaIR||meta.settings.optimizer.runs!==200||meta.settings.metadata.bytecodeHash!=='none')throw Error('Hedera compiler drift');
  for(const [name,s]of Object.entries(meta.sources)){const file=path.resolve(name.startsWith('src/')?path.join(ROOT,'models/risk-guard-bnn/contracts'):path.join(ROOT,'hedera'),name);same(ethers.keccak256(fs.readFileSync(file)),s.keccak256,'Hedera source');}
  const bytecode=raw.bytecode.object??raw.bytecode,deployedBytecode=raw.deployedBytecode.object??raw.deployedBytecode;
  if(ethers.getBytes(bytecode).length>49152||ethers.getBytes(deployedBytecode).length>24576)throw Error('Executor code size exceeded');
  const policy=json(path.join(ROOT,'hedera/build/LocalDemoPolicy.json'));
  const policyMeta=JSON.parse(policy.metadata);same(ethers.keccak256(fs.readFileSync(path.join(ROOT,'uniswap/src/LocalDemoPolicy.sol'))),policyMeta.sources['live/LocalDemoPolicy.sol'].keccak256,'local policy source');
  if(policyMeta.settings.evmVersion!=='shanghai')throw Error('Hedera policy EVM drift');
  return {...a,LocalDemoPolicy:{...policy,origin:'product'},HederaRiskExecutor:{abi:raw.abi,bytecode,deployedBytecode,immutableReferences:raw.immutableReferences??{},origin:'product'},fingerprint:ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify({canonical:a.fingerprint,policy:ethers.keccak256(policy.deployedBytecode),executor:ethers.keccak256(deployedBytecode)})))};
}
const QUOTER=['function quoteExactInput(bytes,uint256) returns(uint256,uint160[],uint32[],uint256)'];
const ERC=['function balanceOf(address) view returns(uint256)','function transfer(address,uint256) returns(bool)','function allowance(address,address) view returns(uint256)'];
export async function prepareHedera({provider,signer,operatorAddress}){
  if(Number((await provider.getNetwork()).chainId)!==296)throw Error('Required Hedera chain 296');
  const agent=await signer.getAddress();if(signer.provider!==provider||ethers.getAddress(operatorAddress)===ethers.getAddress(agent))throw Error('Distinct operator/common provider required');
  const a=loadLaneArtifacts(),route=routePlan(),infra={};const block=await provider.getBlock('latest');
  for(const [name,address]of Object.entries({router:SAUCERSWAP_ROUTER.evm,quoter:SAUCERSWAP_QUOTER.evm,wrapper:WHBAR_WRAPPER.evm,tokenIn:route.tokenIn,tokenOut:route.tokenOut})){const code=await provider.getCode(address,block.number);if(code==='0x')throw Error(`${name} missing code`);infra[name]={address,codeHash:ethers.keccak256(code)};}
  const nonce=await provider.getTransactionCount(agent,'pending');
  const q=await new ethers.Contract(SAUCERSWAP_QUOTER.evm,QUOTER,provider).quoteExactInput.staticCall(encodeSingleHopPath(route.tokenIn,3000,route.tokenOut),BigInt(route.amountIn));
  const minimum=minOutputWithSlippage(q[0],100n);if(minimum<=0n)throw Error('Quote/minimum must be positive');
  return {version:1,chainId:296,agent,operatorAddress,mode:'prepare',broadcast:false,route,artifactFingerprint:a.fingerprint,modelHash:a.model.artifactSha256,schemaHash:a.model.schemaHash,modelExecutionReady:false,infrastructure:infra,nonce,sequence:reservedCreateSequence(agent,nonce,['modelStore','bnn','policy','registry','executor']),quote:{amountOut:String(q[0]),minimum:String(minimum),timestamp:block.timestamp},pausedOnDeployment:true};
}
async function verifyRuntime(provider,address,artifact,label){let code=ethers.getBytes(await provider.getCode(address)),expected=ethers.getBytes(artifact.deployedBytecode);if(!code.length)throw Error(`${label} code absent`);for(const ranges of Object.values(artifact.immutableReferences??{}))for(const {start,length}of ranges){code.fill(0,start,start+length);expected.fill(0,start,start+length);}same(ethers.keccak256(code),ethers.keccak256(expected),label+' runtime');}
export async function executeHedera({provider,signer,operatorSigner,plan,stateDir=path.join(ROOT,'.state/live-demo'),deployOnly=false}){
  const a=loadLaneArtifacts();same(a.fingerprint,plan.artifactFingerprint,'artifacts');same(await signer.getAddress(),plan.agent,'agent');same(await operatorSigner.getAddress(),plan.operatorAddress,'operator');if(operatorSigner.provider!==provider)throw Error('Operator provider mismatch');
  if(Number((await provider.getNetwork()).chainId)!==296)throw Error('Wrong Hedera chain');
  if(!plan.infrastructure?.wrapper?.codeHash)throw Error('Verified WHBAR wrapper preparation required');
  same(plan.infrastructure.wrapper.address,WHBAR_WRAPPER.evm,'wrapper address');same(plan.route.tokenIn,WHBAR.evm,'WHBAR token address');
  for(const x of Object.values(plan.infrastructure))same(ethers.keccak256(await provider.getCode(x.address)),x.codeHash,'infrastructure');
  const fees=await provider.getFeeData(),fee=fees.maxFeePerGas??fees.gasPrice;
  const journalFor=async s=>openBudgetJournal({stateDir,chainId:296,address:await s.getAddress(),maxFeePerGas:fee,maxGasPerTx:10000000n});
  const agentJournal=await journalFor(signer),operatorJournal=await journalFor(operatorSigner);
  const result={chainId:296,mode:'hedera_live_attempt',complete:false,deployments:{},receipts:[],model:{modelHash:a.model.artifactSha256,schemaHash:a.model.schemaHash,dataRuntimeHash:a.model.dataRuntimeHash,inferenceRuntimeHash:ethers.keccak256(a.SentinelBNN.deployedBytecode)},route:plan.route};
  const save=()=>atomicPrivate(path.join(stateDir,'hedera-checkpoint.json'),result);
  return withNonceLane(agentJournal,async sendAgent=>{
  claimPrivate(path.join(stateDir,'hedera-checkpoint.json'),result);
  let nextNonce=await provider.getTransactionCount(plan.agent,'pending');
  const tx=async(label,request,s=signer)=>{const r=await (s===signer?sendAgent:sendBounded)({provider,signer:s,journal:s===signer?agentJournal:operatorJournal,label,request,...(s===signer?{expectedNonce:nextNonce}:{})});if(s===signer)nextNonce++;result.receipts.push({label,transactionHash:r.hash,status:r.status,gasUsed:String(r.gasUsed),blockNumber:r.blockNumber});save();return r;};
  const contract=(address,art,s=signer)=>new ethers.Contract(address,art.abi,s);
  const call=async(label,c,name,args,s=signer)=>tx(label,await c[name].populateTransaction(...args),s);
  const deploy=async(name,args)=>{const nonce=nextNonce;const predicted=ethers.getCreateAddress({from:plan.agent,nonce});const art=a[name];const f=new ethers.ContractFactory(art.abi,art.bytecode,signer);const r=await tx('deploy:'+name,await f.getDeployTransaction(...args));same(r.contractAddress,predicted,'CREATE address');if(name!=='ModelStore')await verifyRuntime(provider,predicted,art,name);result.deployments[name]={address:predicted,codeHash:ethers.keccak256(await provider.getCode(predicted)),transactionHash:r.hash};save();return contract(predicted,art);};
  save();
  const store=await deploy('ModelStore',[a.payload]);same(ethers.keccak256(await provider.getCode(await store.getAddress())),a.model.dataRuntimeHash,'STOP payload');
  const bnn=await deploy('SentinelBNN',[await store.getAddress(),a.model.dataRuntimeHash,a.model.artifactSha256,a.model.schemaHash]);
  const policy=await deploy('LocalDemoPolicy',[plan.agent,a.model.artifactSha256,a.model.schemaHash]);
  const n=nextNonce;const predictedExecutor=reservedCreateSequence(plan.agent,n,['registry','executor']).executor.address;if(await provider.getCode(predictedExecutor)!=='0x')throw Error('Reserved executor occupied');
  const route=plan.route;const registry=await deploy('ContextRegistry',[plan.agent,a.model.artifactSha256,a.model.schemaHash,[predictedExecutor,predictedExecutor],[route.routeId,route.observationVenueId]]);
  same(await provider.getTransactionCount(plan.agent,'pending'),n+1,'exclusive reserved executor nonce');
  const r=ROUTES.WHBAR_USDC;const executor=await deploy('HederaRiskExecutor',[await bnn.getAddress(),await registry.getAddress(),await policy.getAddress(),plan.agent,plan.operatorAddress,SAUCERSWAP_ROUTER.evm,[[route.routeId,r.tokenIn.evm,r.tokenOut.evm,3000,r.actionCap,r.epochCap,r.approvalThreshold,r.epochDuration]]]);same(await executor.getAddress(),predictedExecutor,'executor reservation');
  for(const [getter,address]of [['bnn',await bnn.getAddress()],['registry',await registry.getAddress()],['policy',await policy.getAddress()],['agent',plan.agent],['operator',plan.operatorAddress],['router',SAUCERSWAP_ROUTER.evm]])same(await executor[getter](),address,getter);
  if(!await executor.paused())throw Error('Executor not initially paused');
  // Minimal operator funding is itself counted at full value, not subtracted on later spend.
  const operatorMinimum=tinybarToWeibar(100000000n);if(await provider.getBalance(plan.operatorAddress)<operatorMinimum)await tx('fund:operator',{to:plan.operatorAddress,value:operatorMinimum});
  await call('operator:associate',executor,'associateRouteTokens',[route.routeId],operatorSigner);
  const until=BigInt((await provider.getBlock('latest')).timestamp+3600);await call('policy:install',policy,'installLocalPolicy',[1,until,488,[],[]]);
  if(deployOnly){result.preliminaryDeploymentsComplete=true;save();return result;}
  const input=new ethers.Contract(route.tokenIn,ERC,signer),output=new ethers.Contract(route.tokenOut,ERC,provider);const amount=BigInt(route.amountIn);
  const beforeWrap=await input.balanceOf(plan.agent);
  if(beforeWrap<amount){
    const mirror=await fetch(`https://testnet.mirrornode.hedera.com/api/v1/accounts/${plan.agent}/tokens?token.id=${WHBAR.nativeId}`);if(!mirror.ok)throw Error('WHBAR association lookup failed');
    const associations=await mirror.json();if(!associations.tokens?.length){const associate=new ethers.Contract(route.tokenIn,['function associate() returns(int64)'],signer);const code=await associate.associate.staticCall();if(code!==22n)throw Error('Agent WHBAR association would fail');await call('fund:associate-whbar',associate,'associate',[]);}
    const wrapper=new ethers.Contract(WHBAR_WRAPPER.evm,['function deposit() payable'],signer);
    await tx('fund:wrap',{...(await wrapper.deposit.populateTransaction()),value:tinybarToWeibar(amount)});
    if((await input.balanceOf(plan.agent))-beforeWrap!==amount)throw Error('WHBAR minted token delta mismatch');
  }
  if(await input.balanceOf(plan.agent)<amount)throw Error('Agent WHBAR balance insufficient; cannot silently fund more');
  await call('fund:executor',input,'transfer',[predictedExecutor,amount]);same(await input.balanceOf(predictedExecutor),amount,'executor input custody');
  await call('operator:unpause',executor,'setPaused',[false],operatorSigner);
  const quoteBlock=await provider.getBlock('latest');const q=await new ethers.Contract(SAUCERSWAP_QUOTER.evm,QUOTER,provider).quoteExactInput.staticCall(encodeSingleHopPath(route.tokenIn,3000,route.tokenOut),amount);const minimum=minOutputWithSlippage(q[0],100n);if(minimum<=0n)throw Error('Nonpositive trade minimum');
  const corpus=json(path.join(ROOT,'models/risk-guard-bnn/model/fixtures/corpus.json'));const risk=corpus.vectors.find(v=>v.score>=552),safe=corpus.vectors.find(v=>v.score<=488);if(!risk||!safe)throw Error('Missing synthetic vectors');
  const contexts=[];for(const [i,v]of [risk,safe].entries()){const raw=await bnn.evaluate(v.words);same(raw[1],v.score,'on-chain score');const ctx=[296,plan.agent,predictedExecutor,i?route.routeId:route.observationVenueId,false,amount,i?minimum:1n,quoteBlock.timestamp+1800,BigInt(Date.now())+BigInt(i),v.words,a.model.artifactSha256,a.model.schemaHash];const receipt=await call('context:'+i,registry,'register',[ctx]);const events=receipt.logs.map(l=>{try{return registry.interface.parseLog(l);}catch{return null;}}).filter(e=>e?.name==='ContextRegistered');if(events.length!==1)throw Error('Context receipt missing');contexts.push(events[0].args.contextId);}
  if((await provider.getBlock('latest')).timestamp-quoteBlock.timestamp>60)throw Error('Quote expired before trade');
  const beforeIn=await input.balanceOf(predictedExecutor),beforeOut=await output.balanceOf(predictedExecutor);const receipt=await call('trade:protective',executor,'executeProtectiveSwap',contexts);
  const debit=beforeIn-await input.balanceOf(predictedExecutor),credit=await output.balanceOf(predictedExecutor)-beforeOut;
  if(debit!==amount||credit<minimum||!await registry.consumed(contexts[1])||await input.allowance(predictedExecutor,SAUCERSWAP_ROUTER.evm)!==0n)throw Error('Trade balance/consumption/allowance evidence failed');
  result.trade={transactionHash:receipt.hash,observationId:contexts[0],tradeContextId:contexts[1],inputDelta:String(debit),outputDelta:String(credit),minimum:String(minimum),syntheticOnly:true};result.complete=true;save();return result;
  });
}
export function operatorFundingPlan({balanceWeibar,feePerGas,gasLimits,spentWeibar,pendingWeibar,fundingGas}){
  const balance=BigInt(balanceWeibar),fee=BigInt(feePerGas),spent=BigInt(spentWeibar),pending=BigInt(pendingWeibar),fg=BigInt(fundingGas);
  if(balance<0n||fee<=0n||spent<0n||pending<0n||fg<=0n||fg>10000000n||!Array.isArray(gasLimits)||gasLimits.length!==3||gasLimits.some(g=>BigInt(g)<=0n||BigInt(g)>10000000n))throw Error('Measured association/unpause/approval gas bounds required');
  const required=gasLimits.reduce((s,g)=>s+BigInt(g)*fee,0n),topUp=required>balance?required-balance:0n;
  const committed=spent+pending+topUp+(topUp?fg*fee:0n);
  if(committed>60000000000000000000n)throw Error('60 HBAR mission cap exceeded; measure tighter gas/fee bounds, never enlarge or reset');
  return {requiredWeibar:String(required),topUpWeibar:String(topUp),fundingFeeBoundWeibar:String(topUp?fg*fee:0n),committedAfterFundingWeibar:String(committed),remainingWeibar:String(60000000000000000000n-committed)};
}
const continuationFiles=['scripts/live-demo-coordinator.mjs','hedera/deploy/live-lane.mjs','scripts/live-demo-coordinator.test.mjs','scripts/hedera-live-lane.test.mjs'];
const digestFile=f=>ethers.sha256(fs.readFileSync(f));
export function validateHederaContinuationPrefix({checkpoint,budget,agent,operatorAddress}){
  const names=['ModelStore','SentinelBNN','LocalDemoPolicy','ContextRegistry','HederaRiskExecutor'],labels=[...names.map(n=>'deploy:'+n),'fund:operator'];
  if(checkpoint.chainId!==296||checkpoint.complete!==false||checkpoint.trade||checkpoint.continuation||JSON.stringify(Object.keys(checkpoint.deployments))!==JSON.stringify(names)||JSON.stringify(checkpoint.receipts.map(r=>r.label))!==JSON.stringify(labels)||checkpoint.receipts.some(r=>r.status!==1))throw Error('Only exact five-deployment plus funding prefix may continue; no retry');
  if(budget.maxTotalWei!=='60000000000000000000'||budget.records.length!==7)throw Error('Mission budget prefix drift');
  for(let i=0;i<6;i++){const r=budget.records[i],receipt=checkpoint.receipts[i];if(r.label!==labels[i]||r.state!=='mined'||r.status!==1||r.nonce!==65+i||BigInt(r.actualWei)<0n)throw Error('Mined prefix drift');same(r.address,agent,'prefix agent');same(r.transactionHash,receipt.transactionHash,'prefix receipt');if(i<5){const d=checkpoint.deployments[names[i]];same(d.transactionHash,r.transactionHash,'deployment receipt');same(d.address,ethers.getCreateAddress({from:agent,nonce:r.nonce}),'deployment nonce');}}
  const r=budget.records[6];same(r.address,operatorAddress,'association operator');
  if(r.label!=='operator:associate'||r.nonce!==0||r.gasLimit!=='1876181'||r.valueWei!=='0'||r.worstCaseWei!=='6866822460000000000')throw Error('Association reservation drift');
  if(r.state!=='reconciled_not_submitted'||r.preSignFailure?.stage!=='populate_before_sign'||r.reconciliation?.reason!=='known_local_presign_insufficient_funds'||r.transactionHash||r.signedIntentHash)throw Error('Unresolved association: signed intent/hash or known pre-sign proof required; no retry');
  return {agentNonce:71,operatorNonce:0};
}
export async function prepareHederaContinuation({provider,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath}){
  if(!reviewPath)throw Error('Fresh independent Fable continuation review required');
  const review=json(reviewPath);
  if(review.verdict!=='PASS'||review.role!=='independent-spec-review'||review.lane!=='hedera-five-deployment-continuation'||!/^Fable\b/i.test(review.reviewer??'')||!Number.isFinite(Date.parse(review.reviewedAt)))throw Error('Fresh independent Fable continuation review required');
  for(const f of continuationFiles)same(review.sourceSha256?.[f],digestFile(path.join(ROOT,f)),'review source');
  for(const f of ['hedera-checkpoint.json','budget.json','hedera-reconciliation.json'])same(review.evidenceSha256?.[f],digestFile(path.join(stateDir,f)),'review evidence');
  if(Number((await provider.getNetwork()).chainId)!==296)throw Error('Required Hedera chain 296');
  const checkpoint=json(path.join(stateDir,'hedera-checkpoint.json')),budget=json(path.join(stateDir,'budget.json')).chains[296],reconciliation=json(path.join(stateDir,'hedera-reconciliation.json'));
  const {agent,operator:operatorAddress}=reconciliation.immutableRoles,nonces=validateHederaContinuationPrefix({checkpoint,budget,agent,operatorAddress});
  same(JSON.stringify(checkpoint.deployments),JSON.stringify(reconciliation.deployments),'reconciled deployments');
  for(const [address,nonce]of [[agent,nonces.agentNonce],[operatorAddress,nonces.operatorNonce]])for(const tag of ['latest','pending'])same(await provider.getTransactionCount(address,tag),nonce,'continuation '+tag+' nonce');
  const a=loadLaneArtifacts();for(const [name,d]of Object.entries(checkpoint.deployments)){same(ethers.keccak256(await provider.getCode(d.address)),d.codeHash,name+' checkpoint runtime');if(name==='ModelStore')same(d.codeHash,a.model.dataRuntimeHash,'canonical data');else await verifyRuntime(provider,d.address,a[name],name);}
  for(const receipt of checkpoint.receipts){const actual=await provider.getTransactionReceipt(receipt.transactionHash);if(!actual||actual.status!==1||actual.blockNumber!==receipt.blockNumber||String(actual.gasUsed)!==receipt.gasUsed)throw Error('Live receipt prefix drift');}
  const executor=new ethers.Contract(checkpoint.deployments.HederaRiskExecutor.address,a.HederaRiskExecutor.abi,provider);if(!await executor.paused())throw Error('Executor no longer paused');
  for(const [getter,address]of Object.entries(reconciliation.immutableRoles))same(await executor[getter](),address,'continuation '+getter);
  same(await new ethers.Contract(checkpoint.deployments.SentinelBNN.address,a.SentinelBNN.abi,provider).modelHash(),a.model.artifactSha256,'canonical model');
  return {broadcast:false,mode:'reviewed_continuation_preflight',checkpoint,agent,operatorAddress,...nonces,nextOperation:'fund:operator-deficit then operator:associate',stopBeforeWrapTradeHcs:true};
}
export async function executeHederaContinuation({provider,signer,operatorSigner,stateDir=path.join(ROOT,'.state/live-demo'),reviewPath}){
  // Explicit, gated one shot; never enters deployment, wrap, unpause, trade or HCS code.
  const preflight=await prepareHederaContinuation({provider,stateDir,reviewPath});
  same(await signer.getAddress(),preflight.agent,'continuation agent');same(await operatorSigner.getAddress(),preflight.operatorAddress,'continuation operator');
  if(signer.provider!==provider||operatorSigner.provider!==provider)throw Error('Continuation signer/provider mismatch');
  const fees=await provider.getFeeData(),fee=fees.maxFeePerGas??fees.gasPrice,a=loadLaneArtifacts();
  const executor=new ethers.Contract(preflight.checkpoint.deployments.HederaRiskExecutor.address,a.HederaRiskExecutor.abi,operatorSigner);
  const requests=[await executor.associateRouteTokens.populateTransaction(preflight.checkpoint.route.routeId),await executor.setPaused.populateTransaction(false),await executor.approveAction.populateTransaction(ethers.id('fee-estimate-only'),BigInt((await provider.getBlock('latest')).timestamp+3600))];
  const gasLimits=[];for(const request of requests)gasLimits.push((await provider.estimateGas({...request,from:preflight.operatorAddress}))*120n/100n+10000n);
  const agentJournal=openBudgetJournal({stateDir,chainId:296,address:preflight.agent,maxFeePerGas:fee,maxGasPerTx:10000000n}),operatorJournal=openBudgetJournal({stateDir,chainId:296,address:preflight.operatorAddress,maxFeePerGas:fee,maxGasPerTx:10000000n});
  const balance=await provider.getBalance(preflight.operatorAddress,'pending'),required=gasLimits.reduce((s,g)=>s+g*fee,0n),deficit=required>balance?required-balance:0n;
  const fundingRequest={to:preflight.operatorAddress,value:deficit};
  const fundingGas=deficit?(await provider.estimateGas({...fundingRequest,from:preflight.agent}))*120n/100n+10000n:1n;
  const budget=agentJournal.public();
  // Re-reserve association before committing transfer value; its old reservation remains history.
  const funding=operatorFundingPlan({balanceWeibar:balance,feePerGas:fee,gasLimits,spentWeibar:budget.spentWei,pendingWeibar:BigInt(budget.pendingWei)+required,fundingGas});
  same(funding.topUpWeibar,String(deficit),'funding deficit');
  return withNonceLane(agentJournal,async sendAgent=>withNonceLane(operatorJournal,async sendOperator=>{
    await prepareHederaContinuation({provider,stateDir,reviewPath}); // Recheck fixed prefix under both lanes.
    const file=path.join(stateDir,'hedera-continuation-checkpoint.json'),result={version:1,mode:'hedera-five-deployment-continuation',complete:false,deployments:preflight.checkpoint.deployments,receipts:[],funding};
    claimPrivate(file,result);const save=()=>atomicPrivate(file,result);
    if(deficit){const r=await sendAgent({provider,signer,journal:agentJournal,label:'fund:operator-deficit',request:fundingRequest,gasLimit:fundingGas,expectedNonce:71});result.receipts.push({label:'fund:operator-deficit',transactionHash:r.hash,status:r.status,gasUsed:String(r.gasUsed),blockNumber:r.blockNumber});save();}
    const r=await sendOperator({provider,signer:operatorSigner,journal:operatorJournal,label:'operator:associate',request:requests[0],gasLimit:gasLimits[0],expectedNonce:0});result.receipts.push({label:'operator:associate',transactionHash:r.hash,status:r.status,gasUsed:String(r.gasUsed),blockNumber:r.blockNumber});save();
    if(!await executor.paused())throw Error('Continuation executor unexpectedly unpaused');
    result.preliminaryContinuationComplete=true;result.nextStage='Fresh separately reviewed policy/wrap/context/trade continuation; executor remains paused';save();return result;
  }));
}
export async function standalone(mode='prepare'){
  if(!['prepare','execute'].includes(mode))throw Error('Use prepare or explicit execute; --broadcast legacy flag is not sufficient');
  const env=loadRootEnv(),provider=new ethers.JsonRpcProvider(env.HEDERA_TESTNET_RPC_URL||'https://testnet.hashio.io/api');
  try{const signer=new ethers.Wallet(env.HEDERA_PRIVATE_KEY,provider),op=json(path.join(ROOT,'hedera/deploy/.operator-key.json')),operatorSigner=new ethers.Wallet('0x'+op.privateKeyHex,provider);
    if(mode==='prepare')return await prepareHedera({provider,signer,operatorAddress:operatorSigner.address});
    const common=json(path.join(ROOT,'.state/live-demo/plan.json'));validateScope(common.scope,{reviewPath:common.scope?.reviewEvidencePath});if(!common.testnetExecutionReady)throw Error('Reviewed testnet scope required');
    return await executeHedera({provider,signer,operatorSigner,plan:common.hedera});
  }finally{provider.destroy();}
}
