// Stage-at-a-time optional lane. No key loading or broadcast CLI.
import fs from 'node:fs';import path from 'node:path';
import {ethers} from './ethers.mjs';
import {ROOT,prepareTransaction,executeTransaction,authoritativeLedgerSnapshot,checkedOAppArtifact,preparePacket} from './live-adapter.mjs';
import {openExecutionJournal,inspectSharedJournal} from './lib/budget-adapter.mjs';
import {AUTHORITATIVE_STATE_DIR} from './lib/ledger-identity.mjs';
import {REUSE,loadGateArtifact} from './deploy-optional-gate.mjs';
import {liquidityForAmounts,CONTEXT_TYPE,POOL_TYPE,decodeDenial} from '../../uniswap/deploy/live-demo.mjs';
import {prepareWire,prepareFinalization} from './wire.mjs';
import {capturePathway,assertOperatorPair} from './preflight.mjs';
export const OLD={poolId:'0x7b602136def5d31c965bdac94e2a1ff3a43192cb710b1e5fcf85a580fc1844f1',hook:'0xe9476a04C88bfEc1c14bf1d17d7Cbe858DC0c080',router:'0x81bE1368F3140Edfe87d3be1a735b84d6F8Db9AE',policy:'0x925601417709546c1DDA853da9cea5f20a4f0cc2',registry:'0x51DbdD52d336Ef6E83A43Cf9a047b885923868a5',lpTokenId:42982n};
export const POSITION_MANAGER='0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4',PERMIT2='0x000000000022D473030F116dDEE9F6B43aC78BA3',STATE_VIEW='0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c';
const ERC=['function approve(address,uint256) returns(bool)','function allowance(address,address) view returns(uint256)','function balanceOf(address) view returns(uint256)','function decimals() view returns(uint8)'];
const PERMIT=['function approve(address,address,uint160,uint48)','function allowance(address,address,address) view returns(uint160,uint48,uint48)'];
const PM=[`function initializePool(${POOL_TYPE},uint160) returns(int24)`,'function modifyLiquidities(bytes,uint256)','function multicall(bytes[])','function ownerOf(uint256) view returns(address)'];
const SV=['function getSlot0(bytes32) view returns(uint160,int24,uint24,uint24)','function getLiquidity(bytes32) view returns(uint128)','function getFeeGrowthGlobals(bytes32) view returns(uint256,uint256)'];
const coder=ethers.AbiCoder.defaultAbiCoder();
const operation=(role,to,abi,method,args,checks={})=>({role,to,data:new ethers.Interface(abi).encodeFunctionData(method,args),checks});
export function optionalOperations({gate,amount0Max,amount1Max,amountIn,deadline}){
 if(gate.poolId===OLD.poolId||[gate.router,gate.hook,gate.registry,gate.mirror].some(a=>[OLD.router,OLD.hook,OLD.registry,OLD.policy].some(o=>a.toLowerCase()===o.toLowerCase())))throw Error('old pool/gate mutation prohibited');
 for(const n of [amount0Max,amount1Max,amountIn,deadline])if(typeof n!=='bigint'||n<=0n)throw Error('explicit positive inventory/deadline required');if(amount0Max>=(1n<<128n)||amount1Max>=(1n<<128n)||amountIn>amount0Max)throw Error('inventory cap');
 const key=[REUSE.token0,REUSE.token1,3000,60,gate.hook],liquidity=liquidityForAmounts(amount0Max,amount1Max).liquidity;
 const mint=coder.encode([POOL_TYPE,'int24','int24','uint256','uint128','uint128','address','bytes'],[key,-600,600,liquidity,amount0Max,amount1Max,gate.owner,'0x']);
 const payload=coder.encode(['bytes','bytes[]'],['0x020d',[mint,coder.encode(['address','address'],[REUSE.token0,REUSE.token1])]]);
 const pi=new ethers.Interface(PM),ops=[operation('router_bind',gate.router,loadGateArtifact('GuardedSwapRouter').abi,'bindHook',[gate.hook]),operation('mirror_bind',gate.mirror,checkedOAppArtifact('SepoliaPolicyMirrorOApp').artifact.abi,'bindEvidenceSource',[gate.hook])];
 for(const [i,token,cap] of [[0,REUSE.token0,amount0Max],[1,REUSE.token1,amount1Max]])ops.push(operation('lp_token'+i,token,ERC,'approve',[PERMIT2,cap],{zeroAllowance:PERMIT2,token,inventory:String(cap)}),operation('lp_permit'+i,PERMIT2,PERMIT,'approve',[token,POSITION_MANAGER,cap,deadline],{zeroPermit:token}));
 ops.push(operation('pool_initialize_mint',POSITION_MANAGER,PM,'multicall',[[pi.encodeFunctionData('initializePool',[key,1n<<96n]),pi.encodeFunctionData('modifyLiquidities',[payload,deadline])]],{liquidity:String(liquidity),amount0Max:String(amount0Max),amount1Max:String(amount1Max),deadline:String(deadline)}));
 for(const [i,token] of [[0,REUSE.token0],[1,REUSE.token1]])ops.push(operation('lp_permit'+i+'_revoke',PERMIT2,PERMIT,'approve',[token,POSITION_MANAGER,0,0]),operation('lp_token'+i+'_revoke',token,ERC,'approve',[PERMIT2,0]));
 ops.push(operation('swap_approve',REUSE.token0,ERC,'approve',[gate.router,2n*amountIn],{zeroAllowance:gate.router,token:REUSE.token0,inventory:String(2n*amountIn)}));return ops;
}
// Explicitly called only in approved preparation mode. Opens once BEFORE plan hash/review;
// the returned handle must be retained and reused through that stage. Never reopen after review.
export async function openSession({provider,address,chainId,allowExpectedReverts=false}){
 const fees=await provider.getFeeData(),maxFeePerGas=chainId===296?fees.gasPrice:fees.maxFeePerGas;if(!maxFeePerGas)throw Error('actual fee unavailable');
 const journal=openExecutionJournal({stateDir:AUTHORITATIVE_STATE_DIR,chainId,address,maxFeePerGas,allowExpectedReverts});
 return {provider,journal,address:ethers.getAddress(address),chainId,openedBeforeReview:true};
}
export function reuseSession({provider,journal}){
 if(!journal||journal.stateDir!==AUTHORITATIVE_STATE_DIR)throw Error('existing canonical journal handle required');authoritativeLedgerSnapshot(journal.stateDir);return {provider,journal,address:journal.address,chainId:journal.chainId,openedBeforeReview:true};
}
export async function preservationSnapshot(provider){
 const block=await provider.getBlock('latest'),at={blockTag:block.number};const state=new ethers.Contract(STATE_VIEW,SV,provider),pm=new ethers.Contract(POSITION_MANAGER,PM,provider);
 const old={poolId:OLD.poolId,slot0:Array.from(await state.getSlot0(OLD.poolId,at)).map(String),liquidity:String(await state.getLiquidity(OLD.poolId,at)),feeGrowth:Array.from(await state.getFeeGrowthGlobals(OLD.poolId,at)).map(String),lpOwner:await pm.ownerOf(OLD.lpTokenId,at)};
 return {blockNumber:block.number,blockHash:block.hash,old};
}
export async function verifyOperation(provider,address,op,gate){
 if(op.checks?.zeroAllowance){const c=new ethers.Contract(op.checks.token,ERC,provider);if(await c.allowance(address,op.checks.zeroAllowance)!==0n)throw Error('nonzero allowance: no old/shared allowance overwrite');if(await c.balanceOf(address)<BigInt(op.checks.inventory))throw Error('inventory unavailable');if(await c.decimals()!==18n)throw Error('existing token decimals mismatch');}
 if(op.checks?.zeroPermit){const p=new ethers.Contract(PERMIT2,PERMIT,provider);if((await p.allowance(address,op.checks.zeroPermit,POSITION_MANAGER))[0]!==0n)throw Error('nonzero Permit2 allowance: no overwrite');}
 if(op.checks?.deadline&&BigInt((await provider.getBlock('latest')).timestamp)>=BigInt(op.checks.deadline))throw Error('LP deadline expired');
 if(gate.poolId===OLD.poolId)throw Error('old pool mutation');
 await provider.call({to:op.to,data:op.data,from:address,value:op.value??0n});
}
export async function prepareStage({session,operation:op,gate,gasLimit=null,expectedRevert=false}){
 if(!session.openedBeforeReview)throw Error('session must open before plan/review');const {provider,address,chainId,journal}=session;
 if(!expectedRevert)await verifyOperation(provider,address,op,gate);const preserved=chainId===11155111?await preservationSnapshot(provider):null;
 const plan=await prepareTransaction({provider,address,chainId,label:'lz:'+op.role,request:{to:op.to,data:op.data,value:op.value??0n},gasLimit,expectedRevert});
 if(BigInt(plan.maxFeePerGas)!==journal.maxFeePerGas)throw Error('fee changed; prepare new session BEFORE review');
 const b=inspectSharedJournal(journal.stateDir)[chainId];if(BigInt(plan.worstCaseWei)>BigInt(b.availableWei))throw Error('actual stage exceeds authoritative available budget');
 return {...plan,stage:{operation:op,gate,preserved}};
}
export async function executeStage({session,signer,plan,review,verifyState}){
 const {provider,journal,address}=session;return executeTransaction({provider,journal,signer,plan,review,verifyState:async p=>{if(p.stage.preserved){const current=await preservationSnapshot(provider);if(JSON.stringify(current.old)!==JSON.stringify(p.stage.preserved.old))throw Error('old pool/LP drift; stop');}if(!p.expectedRevert)await verifyOperation(provider,address,p.stage.operation,p.stage.gate);if(verifyState)await verifyState(p);}}).then(async receipt=>{
  if(plan.stage.preserved){const after=await preservationSnapshot(provider);if(JSON.stringify(after.old)!==JSON.stringify(plan.stage.preserved.old))throw Error('old pool/LP changed; acceptance blocked');}
  return {receipt,postcondition:await verifyPostcondition(provider,address,plan.stage.operation,plan.stage.gate,receipt)};
 });
}
export async function verifyPostcondition(provider,address,op,gate,receipt){
 const router=new ethers.Contract(gate.router,loadGateArtifact('GuardedSwapRouter').abi,provider),mirror=new ethers.Contract(gate.mirror,checkedOAppArtifact('SepoliaPolicyMirrorOApp').artifact.abi,provider);
 if(op.role.startsWith('finalize_')){const chainId=Number(op.role.split('_')[1]),c=new ethers.Contract(op.to,checkedOAppArtifact(chainId===296?'HederaPolicySourceOApp':'SepoliaPolicyMirrorOApp').artifact.abi,provider);if(!await c.setupReady()||await c.localConfigHash()!==op.approvedLocalConfigHash||await c.finalizedLocalConfigHash()!==op.approvedLocalConfigHash)throw Error('one-time finalize readback mismatch');return {verified:true,localConfigHash:op.approvedLocalConfigHash};}
 if(op.role==='router_bind'&&await router.hook()!==ethers.getAddress(gate.hook))throw Error('router bind readback mismatch');
 if(op.role==='mirror_bind'&&await mirror.evidenceSource()!==ethers.getAddress(gate.hook))throw Error('evidence source readback mismatch');
 if(op.role==='swap_revoke'&&await new ethers.Contract(op.to,ERC,provider).allowance(address,gate.router)!==0n)throw Error('swap allowance cleanup failed');
 if(op.role.startsWith('lp_token')&&op.role.endsWith('_revoke')){if(await new ethers.Contract(op.to,ERC,provider).allowance(address,PERMIT2)!==0n)throw Error('LP token revoke readback');}
 if(op.role.startsWith('lp_permit')){const p=new ethers.Contract(PERMIT2,PERMIT,provider),decoded=p.interface.decodeFunctionData('approve',op.data);if((await p.allowance(address,decoded[0],decoded[1]))[0]!==decoded[2])throw Error('Permit2 cap/revoke readback mismatch');}
 if(op.role==='trade_Y')return verifyAllowedTrade(provider,gate,op.contextId,receipt);
 if(op.role.startsWith('context_')){const registry=new ethers.Contract(gate.registry,loadGateArtifact('ContextRegistry').abi,provider);if((await registry.getContext(op.contextId)).actor!==address||await registry.consumed(op.contextId))throw Error('admitted context readback mismatch');}
 if(op.role==='pool_initialize_mint'){
  const ti=new ethers.Interface(['event Transfer(address indexed from,address indexed to,uint256 indexed tokenId)']);const events=receipt.logs.filter(l=>l.address.toLowerCase()===POSITION_MANAGER.toLowerCase()).map(l=>{try{return ti.parseLog(l)}catch{return null}}).filter(e=>e?.args.from===ethers.ZeroAddress&&e.args.to.toLowerCase()===address.toLowerCase());if(events.length!==1)throw Error('one actual LP NFT mint required');const id=events[0].args.tokenId;const state=new ethers.Contract(STATE_VIEW,SV,provider),pm=new ethers.Contract(POSITION_MANAGER,PM,provider);if(await pm.ownerOf(id)!==address||await state.getLiquidity(gate.poolId)!==BigInt(op.checks.liquidity))throw Error('LP owner/liquidity readback');return {tokenId:String(id),liquidity:op.checks.liquidity};
 }
 if(op.checks?.zeroAllowance){const c=new ethers.Contract(op.checks.token,ERC,provider);const decoded=c.interface.decodeFunctionData('approve',op.data);if(await c.allowance(address,decoded[0])!==decoded[1])throw Error('approval readback mismatch');}
 return {verified:true,role:op.role};
}
export async function contextOperation({provider,gate,actor,nonce,expiresAt,amountIn,minAmountOut}){
 const fixture=JSON.parse(fs.readFileSync(path.resolve(ROOT,'../uniswap/fixtures/contexts.json'))).fixtures?.safe??JSON.parse(fs.readFileSync(path.resolve(ROOT,'../uniswap/fixtures/contexts.json'))).safe;
 const words=fixture.words.map(BigInt);const modelHash='0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001',schemaHash='0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693';
 const bnn=new ethers.Contract(REUSE.bnn,['function evaluate(uint64[3]) view returns(int16,uint16)'],provider),raw=await bnn.evaluate(words);if(Number(raw[1])!==304)throw Error('frozen same-word BNN score not304');
 const ctx=[11155111,actor,gate.router,gate.poolId,true,amountIn,minAmountOut,expiresAt,nonce,words,modelHash,schemaHash];const id=ethers.keccak256(coder.encode(['string',CONTEXT_TYPE],['SENTINEL_CONTEXT_V1',ctx]));
 return {...operation('context_'+String(nonce),gate.registry,loadGateArtifact('ContextRegistry').abi,'register',[ctx]),contextId:id,context:ctx.map(x=>Array.isArray(x)?x.map(String):typeof x==='bigint'?String(x):x),words:words.map(String),score:304,inputHash:ethers.keccak256(coder.encode(['uint64[3]'],[words]))};
}
export function tradeOperation(gate,contextId,expectedRevert=false){return {...operation(expectedRevert?'denied_X':'trade_Y',gate.router,loadGateArtifact('GuardedSwapRouter').abi,'swapExactInput',[contextId,4295128740n]),contextId,expectedRevert};}
export async function verifyAllowedTrade(provider,gate,contextId,receipt){
 const hook=new ethers.Contract(gate.hook,loadGateArtifact('RiskGuardHook').abi,provider),registry=new ethers.Contract(gate.registry,loadGateArtifact('ContextRegistry').abi,provider);const id=await hook.allowedEvidenceId(contextId),e=await hook.getEvidence(id);if(Number(receipt.status)!==1||!await registry.consumed(contextId)||id===ethers.ZeroHash||Number(e.status)!==1||Number(e.provenance)!==1)throw Error('real successful Y durable evidence required');const topic=ethers.id('Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)');if(!receipt.logs.some(l=>l.address.toLowerCase()===REUSE.manager.toLowerCase()&&l.topics[0]===topic&&l.topics[1]===gate.poolId))throw Error('real newPool PoolManager Swap event required');return {source:'successful_hook_storage',receiptStatus:1,evidenceStatus:1,provenance:1,consumed:true,evidenceId:id};
}
export async function prepareTransportStages({providers,apps,peers,metadata,configs}){
 const captures=[];for(const chainId of [296,11155111])captures.push(await capturePathway({provider:providers[chainId],chainId,app:ethers.ZeroAddress,metadata,...configs[chainId]}));assertOperatorPair(...captures);
 return {provisional:true,captures,wire:Object.fromEntries(captures.map(c=>[c.chainId,prepareWire({app:apps[c.chainId],endpoint:c.endpoint.address,remoteEid:c.remoteEid,peer:peers[c.chainId],sendLibrary:c.sendLibrary,receiveLibrary:c.receiveLibrary,sendUln:c.sendUln.raw,receiveUln:c.receiveUln.raw,executor:c.executor.raw,enforcedOptions:configs[c.chainId].options,msgType:c.chainId===296?1:2})]))};
}
export async function verifyFinalizedPathways({providers,apps,peers,metadata,configs}){const captures=[];for(const chainId of [296,11155111])captures.push(await capturePathway({provider:providers[chainId],chainId,app:apps[chainId],peer:peers[chainId],metadata,...configs[chainId]}));assertOperatorPair(...captures);if(captures.some(c=>!c.appState?.setupReady||c.executor.executorQuoteError||c.endpointQuoteError))throw Error('actual finalized pathways/quotes incomplete');return captures;}
export async function actualFinalization(provider,app,chainId){const c=new ethers.Contract(app,checkedOAppArtifact(chainId===296?'HederaPolicySourceOApp':'SepoliaPolicyMirrorOApp').artifact.abi,provider);if(!await c.validateLocalSetup())throw Error('incomplete binding/config blocks finalization');const digest=await c.localConfigHash();return {...prepareFinalization(app,digest),role:'finalize_'+chainId,approvedLocalConfigHash:digest};}
export function transportOperations(wire,chainId){return wire.transactions.map((tx,i)=>({...tx,role:'wire_'+chainId+'_'+i,checks:{}}));}
export async function prepareActualPacket({session,app,kind,id}){const plan=await preparePacket({provider:session.provider,address:session.address,chainId:session.chainId,app,kind,id});if(BigInt(plan.maxFeePerGas)!==session.journal.maxFeePerGas)throw Error('packet fee drift: reopen session before new plan/review');const budget=inspectSharedJournal(session.journal.stateDir)[session.chainId];if(BigInt(plan.worstCaseWei)>BigInt(budget.availableWei))throw Error('actual packet fee/gas exceeds current budget');return plan;}
export async function executeActualPacket({session,signer,plan,review,verifyState}){return executeTransaction({provider:session.provider,journal:session.journal,signer,plan,review,verifyState});}
export function baselinePolicyOperation(source,version,validUntil,update=false){
 const snapshot={modelHash:'0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001',schemaHash:'0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',version,validUntil,allowCutoff:update?303:488,blocked:[]};return {...operation(update?'commit_update':'commit_baseline',source,checkedOAppArtifact('HederaPolicySourceOApp').artifact.abi,'commitPolicy',[snapshot]),snapshot};
}
export async function experimentSnapshot(provider,gate,contextId){
 const state=new ethers.Contract(STATE_VIEW,SV,provider),registry=new ethers.Contract(gate.registry,loadGateArtifact('ContextRegistry').abi,provider),hook=new ethers.Contract(gate.hook,loadGateArtifact('RiskGuardHook').abi,provider),token0=new ethers.Contract(REUSE.token0,ERC,provider),token1=new ethers.Contract(REUSE.token1,ERC,provider);
 const ctx=await registry.getContext(contextId);return {contextId,context:Array.from(ctx).map(x=>Array.isArray(x)?Array.from(x).map(String):String(x)),actorToken0:String(await token0.balanceOf(ctx.actor)),actorToken1:String(await token1.balanceOf(ctx.actor)),allowance:String(await token0.allowance(ctx.actor,gate.router)),slot0:Array.from(await state.getSlot0(gate.poolId)).map(String),liquidity:String(await state.getLiquidity(gate.poolId)),feeGrowth:Array.from(await state.getFeeGrowthGlobals(gate.poolId)).map(String),consumed:await registry.consumed(contextId),revoked:await registry.revoked(contextId),evidenceId:await hook.allowedEvidenceId(contextId)};
}
export async function captureXBaseline(provider,gate,contextId){const before=await experimentSnapshot(provider,gate,contextId);if(before.consumed||before.revoked)throw Error('X unavailable');const op=tradeOperation(gate,contextId);const output=await provider.call({to:op.to,data:op.data,from:gate.owner});const block=await provider.getBlock('latest');return {request:{to:op.to,data:op.data,from:gate.owner},before,output,blockNumber:block.number,blockHash:block.hash,fullRouterCallSuccess:true,unconsumed:true,score:304};}
export async function verifyDeniedX(provider,gate,baseline,receipt,expectedVersion){
 if(Number(receipt.status)!==0||receipt.logs.length!==0)throw Error('real failed X zero-log receipt required');const after=await experimentSnapshot(provider,gate,baseline.before.contextId);if(JSON.stringify(after)!==JSON.stringify(baseline.before))throw Error('X pool/context/balance rollback or prerequisites drift');
 let data,provenance;try{const trace=await provider.send('debug_traceTransaction',[receipt.hash,{tracer:'callTracer'}]);data=trace.output;provenance='debug_traceTransaction';}catch{provenance='prior_block_replay_same_block_concurrency_not_reconstructed';try{await provider.call({...baseline.request,blockTag:receipt.blockNumber-1});}catch(e){data=e.data??e.info?.error?.data;}}
 const decoded=decodeDenial(data??'0x');if(decoded.inner?.name!=='RiskDenied'||decoded.inner.contextId!==baseline.before.contextId||decoded.inner.score!=='304'||decoded.inner.policyVersion!==String(expectedVersion))throw Error('exact nested X RiskDenied unavailable');return {receiptStatus:0,logs:0,reason:'RiskDenied',score:304,sameRequest:true,unconsumed:true,failedTxHash:receipt.hash,provenance,decoded};
}
export {preparePacket,decodeDenial};
