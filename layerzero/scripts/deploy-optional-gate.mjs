import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ethers} from './ethers.mjs';
import {prepareTransaction,executeTransaction,verifyArtifactRuntime} from './live-adapter.mjs';
const BASE=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const REUSE=Object.freeze({token0:'0xC04f6190345e1Bf74f357cb5623D1D7A4E378861',token1:'0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b',bnn:'0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67',manager:'0xE03A1074c86CFeDd5C142C4F04F1a1536e203543',factory:'0x4e59b44847b379578588920cA78FbF26c0B4956C'});
// Minimal artifact-only loader. Never imports/runs original live executor or model builders.
export function loadGateArtifact(name){
 const shared=name==='ContextRegistry'; if(!['ContextRegistry','RiskGuardHook','GuardedSwapRouter'].includes(name))throw Error('only unchanged gate artifacts permitted');
 const file=shared?path.join(BASE,'models/risk-guard-bnn/contracts/build',name+'.json'):path.join(BASE,'uniswap/out',name+'.sol',name+'.json');
 const a=JSON.parse(fs.readFileSync(file,'utf8')); const metadata=typeof a.metadata==='string'?JSON.parse(a.metadata):a.metadata;
 if(!metadata?.compiler?.version.startsWith('0.8.30+commit.73712a01')||metadata.settings.evmVersion!==(shared?'shanghai':'cancun'))throw Error('artifact compiler/settings drift');
 for(const [f,s] of Object.entries(metadata.sources)){
  const source=path.resolve(shared?path.join(BASE,'models/risk-guard-bnn/contracts'):path.join(BASE,'uniswap'),f);
  if(ethers.keccak256(fs.readFileSync(source))!==s.keccak256)throw Error('artifact source drift '+f);
 }
 const bytecode=typeof a.bytecode==='string'?a.bytecode:a.bytecode.object;
 if(ethers.getBytes(bytecode).length>49152)throw Error('initcode limit');
 return {abi:a.abi,bytecode,artifactHash:ethers.keccak256(fs.readFileSync(file)),file,artifact:a};
}
export function boundedHook(initcode,maxAttempts=200000){
 if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>200000)throw Error('bounded salt search required');
 const initcodeHash=ethers.keccak256(initcode);
 for(let i=0;i<maxAttempts;i++){const salt=ethers.zeroPadValue(ethers.toBeHex(i),32),address=ethers.getCreate2Address(REUSE.factory,salt,initcodeHash);if((BigInt(address)&0x3fffn)===0x80n)return {salt,address,initcodeHash,attempts:i+1};}
 throw Error('bounded hook salt exhausted');
}
export async function prepareOptionalGate({owner,mirror,latestNonce,pendingNonce,amount0Max,amount1Max}){
 if(latestNonce!==pendingNonce||!Number.isSafeInteger(latestNonce)||latestNonce<0)throw Error('exclusive latest==pending nonce lane required');
 for(const a of [owner,mirror])if(!ethers.isAddress(a)||a===ethers.ZeroAddress)throw Error('actual owner/mirror required');
 for(const a of [amount0Max,amount1Max])if(typeof a!=='bigint'||a<=0n||a>=(1n<<128n))throw Error('bounded inventory required');
 const registry=ethers.getCreateAddress({from:owner,nonce:latestNonce+2}); const router=ethers.getCreateAddress({from:owner,nonce:latestNonce});
 const ra=loadGateArtifact('GuardedSwapRouter'),ha=loadGateArtifact('RiskGuardHook'),ga=loadGateArtifact('ContextRegistry');
 const routerData=(await new ethers.ContractFactory(ra.abi,ra.bytecode).getDeployTransaction(REUSE.manager,REUSE.bnn,registry,owner,REUSE.token0,REUSE.token1,3000,60)).data;
 const hookData=(await new ethers.ContractFactory(ha.abi,ha.bytecode).getDeployTransaction(REUSE.manager,REUSE.bnn,registry,mirror,router,REUSE.token0,REUSE.token1,3000,60)).data;
 const mined=boundedHook(hookData); const poolId=ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address','address','uint24','int24','address'],[REUSE.token0,REUSE.token1,3000,60,mined.address]));
 const registryData=(await new ethers.ContractFactory(ga.abi,ga.bytecode).getDeployTransaction(owner,'0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001','0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',[router],[poolId])).data;
 return {mode:'bounded_local_dry_run',broadcast:false,signing:false,complete:false,reuse:REUSE,owner,mirror,registry,router,hook:mined.address,poolId,caps:{amount0Max:String(amount0Max),amount1Max:String(amount1Max)},artifactHashes:{router:ra.artifactHash,hook:ha.artifactHash,registry:ga.artifactHash},sequence:[{nonce:latestNonce,role:'router',data:routerData},{nonce:latestNonce+1,role:'factory_hook',to:REUSE.factory,data:ethers.concat([mined.salt,hookData])},{nonce:latestNonce+2,role:'registry',data:registryData}],blockers:['independent source gate','pinned live code/getters/nonce/inventory readback','independent worker configuration/operator mapping','actual fee and gas measurements','existing coordinator reservations; shared state untouched','live execution belongs to separate coordinator']};
}
export async function prepareGateStep({provider,gate,index,gasLimit=null}){
 if(![0,1,2].includes(index))throw Error('fixed router/factory/registry sequence');const step=gate.sequence[index];
 if(await provider.getCode(gate.mirror)==='0x')throw Error('actual mirror deployment required before gate');
 for(const address of [gate.router,gate.hook,gate.registry].slice(index))if(await provider.getCode(address)!=='0x')throw Error('new CREATE target occupied');
 const plan=await prepareTransaction({provider,address:gate.owner,chainId:11155111,label:'lz:gate:'+step.role,expectedNonce:step.nonce,request:{to:step.to,data:step.data},gasLimit});
 return {...plan,gate:{index,router:gate.router,hook:gate.hook,registry:gate.registry,poolId:gate.poolId,mirror:gate.mirror,artifactHashes:gate.artifactHashes,reuse:REUSE}};
}
export async function verifyGateDeployment({provider,gate,index,receipt}){
 if(![0,1,2].includes(index)||Number(receipt.status)!==1)throw Error('gate deployment receipt required');
 const names=['GuardedSwapRouter','RiskGuardHook','ContextRegistry'],targets=[gate.router,gate.hook,gate.registry],name=names[index],target=targets[index],a=loadGateArtifact(name);
 if(index!==1&&receipt.contractAddress?.toLowerCase()!==target.toLowerCase())throw Error('gate CREATE address mismatch');
 const tx=await provider.getTransaction(receipt.hash),step=gate.sequence[index];if(!tx||tx.from.toLowerCase()!==gate.owner.toLowerCase()||tx.nonce!==step.nonce||tx.data!==step.data||(tx.to??null)?.toLowerCase()!==(step.to??null)?.toLowerCase())throw Error('gate exact constructor transaction mismatch');
 if(index===1){const salt=ethers.dataSlice(step.data,0,32),init=ethers.dataSlice(step.data,32);if(ethers.getCreate2Address(REUSE.factory,salt,ethers.keccak256(init))!==ethers.getAddress(target)||(BigInt(target)&0x3fffn)!==0x80n)throw Error('gate CREATE2 salt/address/flags mismatch');}
 const code=await provider.getCode(target),artifact={evm:{deployedBytecode:{object:(typeof a.artifact.deployedBytecode==='string'?a.artifact.deployedBytecode:a.artifact.deployedBytecode.object).replace(/^0x/,''),immutableReferences:a.artifact.deployedBytecode?.immutableReferences??a.artifact.immutableReferences??{}}}};verifyArtifactRuntime(code,artifact);
 if(a.artifactHash!==gate.artifactHashes[['router','hook','registry'][index]])throw Error('gate artifact pin drift');
 const c=new ethers.Contract(target,a.abi,provider);const eq=async(method,wanted)=>{const actual=await c[method]();if(String(actual).toLowerCase()!==String(wanted).toLowerCase())throw Error('gate constructor getter '+method+' mismatch');};
 if(index===0){for(const [k,v]of Object.entries({manager:REUSE.manager,bnn:REUSE.bnn,registry:gate.registry,deploymentOwner:gate.owner,currency0:REUSE.token0,currency1:REUSE.token1,fee:3000,tickSpacing:60,hook:ethers.ZeroAddress}))await eq(k,v);}
 if(index===1){for(const [k,v]of Object.entries({poolManager:REUSE.manager,bnn:REUSE.bnn,registry:gate.registry,policy:gate.mirror,authorizedRouter:gate.router,poolId:gate.poolId}))await eq(k,v);}
 if(index===2){const layout=a.artifact.storageLayout.storage;for(const [label,wanted]of [['_publisher',ethers.zeroPadValue(gate.owner,32)],['_modelHash','0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001'],['_schemaHash','0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693']]){const entry=layout.find(x=>x.label===label);if(!entry||await provider.getStorage(target,BigInt(entry.slot))!==wanted)throw Error('registry constructor storage '+label+' mismatch');}const entry=layout.find(x=>x.label==='_supported');const inner=ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address','uint256'],[gate.router,BigInt(entry.slot)]));const slot=ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['bytes32','bytes32'],[gate.poolId,inner]));if(BigInt(await provider.getStorage(target,slot))!==1n)throw Error('registry router/pool pair mismatch');}
 return {address:target,runtimeHash:ethers.keccak256(code),verified:true};
}
export async function executeGateStep(options){
 const {plan,provider}=options;const receipt=await executeTransaction(options);const names=['GuardedSwapRouter','RiskGuardHook','ContextRegistry'],addresses=[plan.gate.router,plan.gate.hook,plan.gate.registry];const name=names[plan.gate.index],a=loadGateArtifact(name),code=await provider.getCode(addresses[plan.gate.index]);
 if(name==='ContextRegistry')verifyArtifactRuntime(code,a.artifact);else{const foundry=a.artifact;verifyArtifactRuntime(code,{evm:{deployedBytecode:{object:(typeof foundry.deployedBytecode==='string'?foundry.deployedBytecode:foundry.deployedBytecode.object).replace(/^0x/,''),immutableReferences:foundry.deployedBytecode?.immutableReferences??foundry.immutableReferences??{}}}});}
 return {receipt,address:addresses[plan.gate.index],runtimeHash:ethers.keccak256(code),enablementComplete:false};
}
if(process.argv[1]===fileURLToPath(import.meta.url))throw Error('Library-only preparation; no key-loading or broadcast CLI');
