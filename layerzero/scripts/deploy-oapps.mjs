import fs from 'node:fs';
import {ethers} from './ethers.mjs';
import {root} from './compile.mjs';
import path from 'node:path';
import {checkedOAppArtifact,prepareTransaction,executeTransaction,verifyArtifactRuntime} from './live-adapter.mjs';
import {prepareAuthorityTransaction,executeAuthorityTransaction} from './authority-adapter.mjs';
// Encodes unsigned deployments only. No provider/signer, keys or transaction methods.
export async function prepareOApps({hederaOwner,sepoliaOwner,reporter}){
 const definitions=[['HederaPolicySourceOApp',296,'0xbD672D1562Dd32C23B563C989d8140122483631d',hederaOwner,'0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5'],['SepoliaPolicyMirrorOApp',11155111,'0x6EDCE65403992e310A62460808c4b910D972f10f',sepoliaOwner,'0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67']];
 for(const a of [hederaOwner,sepoliaOwner,reporter])if(!ethers.isAddress(a)||a===ethers.ZeroAddress)throw Error('actual scoped public identities required');
 const deployments=[];
 for(const [name,chainId,endpoint,owner,bnn] of definitions){const file=path.join(root,'build',name+'.json'),checked=checkedOAppArtifact(name),a=checked.artifact;
  const args=name==='SepoliaPolicyMirrorOApp'?[endpoint,owner,bnn,reporter]:[endpoint,owner,bnn];const data=(await new ethers.ContractFactory(a.abi,'0x'+a.evm.bytecode.object).getDeployTransaction(...args)).data;
  if(ethers.getBytes(data).length>49152||a.evm.deployedBytecode.object.length/2>24576)throw Error('EVM size limit');
  deployments.push({name,chainId,endpoint,owner,bnn,args,data,artifactHash:ethers.keccak256(fs.readFileSync(file)),sourceHashes:a.sourceHashes});
 }
 return {mode:'unsigned_bounded_dry_run',broadcast:false,signing:false,complete:false,deployments,blockers:['source gate pending','actual chain/getter/config/operator readbacks pending','actual estimates/quotes and shared coordinator holds pending']};
}
export async function prepareLiveOApps({providers,hederaOwner,sepoliaOwner,reporter,protocolEvidence}){
 const unsigned=await prepareOApps({hederaOwner,sepoliaOwner,reporter});const plans=[];
 for(const d of unsigned.deployments){const provider=providers[d.chainId];const plan=await prepareAuthorityTransaction({provider,address:d.owner,chainId:d.chainId,label:'lz:deploy:'+d.name,request:{data:d.data},protocolEvidence:protocolEvidence?.[d.chainId]});plans.push({...plan,deployment:{name:d.name,args:d.args,address:ethers.getCreateAddress({from:d.owner,nonce:plan.nonce}),artifactHash:d.artifactHash,runtimeBytes:checkedOAppArtifact(d.name).runtimeBytes}});}
 return {mode:'unsigned_live_deployment_plans',broadcast:false,complete:false,plans};
}
export async function executeOAppDeployment(options){
 const {plan}=options,provider=options.session?.provider??options.provider;if(!plan.deployment)throw Error('deployment plan required');const checked=checkedOAppArtifact(plan.deployment.name);if(ethers.keccak256(fs.readFileSync(path.join(root,'build',plan.deployment.name+'.json')))!==plan.deployment.artifactHash)throw Error('artifact hash drift');
 const receipt=await executeAuthorityTransaction(options);if(receipt.contractAddress?.toLowerCase()!==plan.deployment.address.toLowerCase())throw Error('CREATE address mismatch');const c=new ethers.Contract(receipt.contractAddress,checked.artifact.abi,provider);
 if(await c.owner()!==ethers.getAddress(plan.deployment.args[1])||await c.endpoint()!==ethers.getAddress(plan.deployment.args[0])||await c.bnn()!==ethers.getAddress(plan.deployment.args[2]))throw Error('deployed immutable binding mismatch');
 if(plan.deployment.name==='SepoliaPolicyMirrorOApp'&&await c.reporter()!==ethers.getAddress(plan.deployment.args[3]))throw Error('reporter mismatch');if(await c.setupReady())throw Error('fresh deployment unexpectedly finalized');
 const code=await provider.getCode(receipt.contractAddress);verifyArtifactRuntime(code,checked.artifact);return {receipt,address:receipt.contractAddress,runtimeHash:ethers.keccak256(code),setupReady:false};
}
