import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ethers, ganache } from '../scripts/dependencies.mjs';
import { root, spine } from '../scripts/compile.mjs';
export { assert, ethers, root, spine };
export const fixtures=path.resolve(spine,'../model/fixtures');
export const manifest=JSON.parse(fs.readFileSync(path.join(fixtures,'model-manifest.json')));
const corpus=JSON.parse(fs.readFileSync(path.join(fixtures,'corpus.json')));
export const vectors=Object.fromEntries([304,520,888].map(score=>[score,corpus.vectors.find(v=>v.score===score && v.kind==='semantic')??corpus.vectors.find(v=>v.score===score)]));
export const alternateRisk=corpus.vectors.find(v=>v.score===888 && v.kind==='semantic' && v.words.join(',')!==vectors[888].words.join(','));
export const alternateSafe=corpus.vectors.find(v=>v.score===304 && v.words.join(',')!==vectors[304].words.join(','));
export const ROUTE=ethers.id('LOCAL_MOCK_PROTECTIVE_ROUTE');
export const OBS=ethers.id('LOCAL_SYNTHETIC_OBSERVATION');
export const HTS='0x0000000000000000000000000000000000000167';
export function artifact(name) { const p=path.join(root,'build',`${name}.json`); assert.ok(fs.existsSync(p),`Missing compiled behavior: ${name}`); return JSON.parse(fs.readFileSync(p)); }
export async function deploy(c,name,args=[]) {
  const a=artifact(name),f=new ethers.ContractFactory(a.abi,a.bytecode,c.operator);
  const req=await f.getDeployTransaction(...args);
  assert.ok((req.data.length-2)/2<=49152,`${name} full initcode`);
  const x=await f.deploy(...args,{gasLimit:10000000n}); await x.waitForDeployment();
  const r=await x.deploymentTransaction().wait(); assert.equal(r.status,1); return x;
}
export async function setup(options={}) {
  const rpc=ganache.provider({logging:{quiet:true},chain:{chainId:31337,hardfork:'shanghai'},miner:{blockGasLimit:15000000},wallet:{totalAccounts:5}});
  const provider=new ethers.BrowserProvider(rpc); provider.pollingInterval=10;
  const c={rpc,provider,operator:await provider.getSigner(0),agent:await provider.getSigner(1),other:await provider.getSigner(2)};
  c.store=await deploy(c,'ModelStore',['0x'+fs.readFileSync(path.join(fixtures,'payload.bin')).toString('hex')]);
  c.bnn=await deploy(c,'SentinelBNN',[await c.store.getAddress(),manifest.dataRuntimeHash,manifest.artifactSha256,manifest.schemaHash]);
  c.input=await deploy(c,'MockERC20'); c.output=await deploy(c,'MockERC20');
  c.router=await deploy(c,'MockSaucerSwapV2',[await c.input.getAddress(),await c.output.getAddress()]);
  c.policy=await deploy(c,'MockPolicy',[manifest.artifactSha256,manifest.schemaHash]);
  if(options.contractAgent) { c.agentContract=await deploy(c,'MockAgent'); c.agent={getAddress:()=>c.agentContract.getAddress()}; }
  const nonce=await provider.getTransactionCount(await c.operator.getAddress());
  const predicted=ethers.getCreateAddress({from:await c.operator.getAddress(),nonce:nonce+1});
  c.registry=await deploy(c,'ContextRegistry',[await c.operator.getAddress(),manifest.artifactSha256,manifest.schemaHash,[predicted,predicted,await c.other.getAddress()],[ROUTE,OBS,ROUTE]]);
  const route=[ROUTE,await c.input.getAddress(),await c.output.getAddress(),3000,100n,200n,50n,3600];
  c.executor=await deploy(c,'HederaRiskExecutor',[await c.bnn.getAddress(),await c.registry.getAddress(),await c.policy.getAddress(),await c.agent.getAddress(),await c.operator.getAddress(),await c.router.getAddress(),[route]]);
  assert.equal(await c.executor.getAddress(),predicted);
  await rpc.request({method:'evm_setAccountCode',params:[HTS,artifact('MockHTS').deployedBytecode]});
  c.hts=new ethers.Contract(HTS,artifact('MockHTS').abi,c.operator);
  await (await c.hts.setResponseCode(22)).wait();
  await (await c.executor.associateRouteTokens(ROUTE)).wait();
  await (await c.executor.setPaused(false)).wait();
  await (await c.input.mint(predicted,10000n)).wait();
  await (await c.output.mint(await c.router.getAddress(),10000n)).wait();
  c.nonce=0n;
  c.context=async (score=304,overrides={})=>({chainId:31337,actor:await c.agent.getAddress(),adapter:predicted,venueId:ROUTE,zeroForOne:false,amountIn:40n,minAmountOut:20n,expiresAt:BigInt((await provider.getBlock('latest')).timestamp+1800),nonce:++c.nonce,words:vectors[score].words.map(BigInt),modelHash:manifest.artifactSha256,schemaHash:manifest.schemaHash,...overrides});
  c.register=async (score=304,overrides={})=>{const ctx=await c.context(score,overrides); const id=await c.registry.register.staticCall(ctx); await(await c.registry.register(ctx)).wait(); return {id,ctx};};
  c.pair=async (score=888,overrides={})=>({observation:await c.register(score,{venueId:OBS,...(score===304?{words:alternateSafe.words.map(BigInt)}:{})}),trade:await c.register(304,overrides)});
  c.execute=(p,signer=c.agent)=>c.executor.connect(signer).executeProtectiveSwap(p.observation.id,p.trade.id,{gasLimit:10000000n});
  c.preview=(p,signer=c.agent)=>c.executor.connect(signer).executeProtectiveSwap.staticCall(p.observation.id,p.trade.id,{gasLimit:10000000n});
  c.snapshot=async p=>({input:await c.input.balanceOf(predicted),output:await c.output.balanceOf(predicted),routerInput:await c.input.balanceOf(await c.router.getAddress()),routerOutput:await c.output.balanceOf(await c.router.getAddress()),budget:Array.from(await c.executor.budgetState(ROUTE)),consumed:await c.registry.consumed(p.trade.id),approval:await c.executor.approvals(await c.executor.actionDigest(p.observation.id,p.trade.id)),allowance:await c.input.allowance(predicted,await c.router.getAddress())});
  return c;
}
export async function rejects(promise,contract,error) {await assert.rejects(promise,e=>{const data=e.data??e.info?.error?.data?.result; assert.ok(data,`Missing revert data: ${e}`); assert.equal(contract.interface.parseError(data)?.name,error,String(e)); return true;});}
