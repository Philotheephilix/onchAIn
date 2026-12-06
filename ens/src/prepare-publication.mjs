// Offline publication preparation: no network, no address fabrication, no publication claim.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {sha256,keccak256,bytesToHex} from 'viem';
import {canonicalBnnArtifact,buildBnnDescriptor,buildByteChatDescriptor,NODE_SCHEMA} from './directory-tools.mjs';
import {validateDescriptors} from './model.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export function immutableBase(base){const u=new URL(base);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error('HTTPS clean hosting base required');if(u.hostname==='raw.githubusercontent.com'&&!/^\/[^/]+\/[^/]+\/[0-9a-f]{40}\//.test(u.pathname))throw Error('GitHub base requires immutable commit hash');if(u.hostname!=='raw.githubusercontent.com'&&!/^\/ipfs\/b[a-z2-7]+(?:\/|$)/.test(u.pathname))throw Error('Only commit-pinned GitHub or immutable IPFS gateway accepted');return u.href.replace(/\/$/,'');}
export async function preparePublication({outputDir=path.join(ROOT,'ens/public/schemas'),publicBase=null,twins=null}={}){
  const base=publicBase?immutableBase(publicBase):null;fs.mkdirSync(outputDir,{recursive:true});
  const admission=json(path.join(ROOT,'ens/results/bytechat-admission.json'));const payload=fs.readFileSync(path.join(ROOT,'ens/public/schemas/bytechat-v20-payload.bin'));const tokenizer=json(path.join(ROOT,'ens/public/schemas/bytechat-tokenizer.json'));
  if(payload.length!==64000||sha256(payload)!==admission.artifactSha256||sha256(new TextEncoder().encode(JSON.stringify(tokenizer)))!==admission.tokenizerSha256)throw Error('Admitted V20 artifact/tokenizer identity mismatch');
  for(let i=0;i<3;i++){const chunk=Buffer.concat([Buffer.from([0]),payload.subarray(64+i*21312,64+(i+1)*21312)]);if(keccak256(bytesToHex(chunk))!==admission.chunks[i].runtimeHash)throw Error('Admitted V20 chunk mismatch');}
  const abi=json(path.join(ROOT,'models/bytechat-transformer/src/ByteChatV20.json')).abi;
  const uri=(file,bytes)=>base?`${base}/${file}#sha256=${sha256(bytes).slice(2)}`:null;
  const byteInput=buildByteChatDescriptor({artifactHash:admission.artifactSha256,artifactUri:uri('bytechat-v20-payload.bin',payload),runtimeHash:admission.runtimeHash,header:bytesToHex(payload.subarray(0,64)),chunks:admission.chunks,tokenizer,abi});
  const byteOutput={v:1,outputs:byteInput.abi[0].outputs,outputJsonSchema:{type:'array',minItems:2,maxItems:2},codec:byteInput.codec,units:['token-id','uncalibrated-logit'],usage:'advisory'};validateDescriptors(byteInput,byteOutput);
  const model=json(path.join(ROOT,'models/risk-guard-bnn/model/model.json'));const canonical=canonicalBnnArtifact(model);const manifest=json(path.join(ROOT,'models/risk-guard-bnn/model/fixtures/model-manifest.json'));if(sha256(canonical)!==manifest.artifactSha256||manifest.executionReady!==false)throw Error('Frozen BNN artifact drift');
  const bnnAbi=json(path.join(ROOT,'models/risk-guard-bnn/contracts/build/SentinelBNN.json')).abi;
  let bnnInput=null;const dependencies=[];
  if(twins){bnnInput=buildBnnDescriptor({artifactHash:manifest.artifactSha256,artifactUri:uri('riskguard-canonical.json',canonical),schemaHash:manifest.schemaHash,chains:twins,abi:bnnAbi});}
  else dependencies.push('Verified BNN twin deployment addresses/data/runtime bindings expected after preliminary deployment');
  const bnnFunction=bnnAbi.find(x=>x.name==='evaluate');const bnnOutput={v:1,outputs:bnnFunction.outputs,outputJsonSchema:{type:'array',minItems:2,maxItems:2},codec:'uint64x3-v1',units:['integer-margin','risk-score-0-1000'],usage:'enforcement'};
  if(bnnInput)validateDescriptors(bnnInput,bnnOutput);
  const files={'bytechat-input.json':JSON.stringify(byteInput),'bytechat-output.json':JSON.stringify(byteOutput),'bytechat-abi.json':JSON.stringify(abi),'bytechat-v20-payload.bin':payload,'bytechat-tokenizer.json':JSON.stringify(tokenizer),'model-node.json':JSON.stringify(NODE_SCHEMA),'riskguard-canonical.json':canonical,'bnn-abi.json':JSON.stringify(bnnAbi),'bnn-output.json':JSON.stringify(bnnOutput),'bnn-feature-schema.json':fs.readFileSync(path.join(ROOT,'models/risk-guard-bnn/model/fixtures/schema.json'))};
  if(bnnInput)files['bnn-input.json']=JSON.stringify(bnnInput);
  for(const [name,bytes]of Object.entries(files))fs.writeFileSync(path.join(outputDir,name),bytes);
  if(!base)dependencies.push('Main commits/pushes actual schema files before supplying immutable hosting base; descriptor artifactUri remains null');
  return {broadcast:false,sourceReady:true,publicationReady:!!base&&!!twins,missingTwinsExpected:!twins,bytechat:{artifactSha256:admission.artifactSha256,address:admission.address,source:'admitted V20 header + three STOP-stripped chunks; not old D32 copied weights'},bnn:{artifactSha256:manifest.artifactSha256,schemaHash:manifest.schemaHash,modelExecutionReady:false},files:Object.keys(files).map(n=>path.resolve(outputDir,n)),dependencies};
}
