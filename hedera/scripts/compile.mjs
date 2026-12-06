import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solc, ethers } from './dependencies.mjs';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const spine = path.resolve(root, '../models/risk-guard-bnn/contracts');
export const sharedSources = ['src/bnn/BinaryInference64.sol','src/bnn/ModelStore.sol','src/SentinelTypes.sol','src/interfaces/ISentinelBNN.sol','src/interfaces/ISentinelContextRegistry.sol','src/interfaces/ISentinelPolicy.sol','src/interfaces/ISentinelEvaluationSource.sol','src/SentinelBNN.sol','src/ContextRegistry.sol'];
export function compile() {
  if (!solc.version().startsWith('0.8.30+commit.73712a01')) throw Error('Compiler drift');
  const sources = Object.fromEntries(sharedSources.map(n=>[n,{content:fs.readFileSync(path.join(spine,n),'utf8')}]));
  for (const dir of ['contracts','test/mocks']) for (const f of fs.readdirSync(path.join(root,dir),{recursive:true})) {
    if (f.endsWith('.sol')) sources[`${dir}/${f}`]={content:fs.readFileSync(path.join(root,dir,f),'utf8')};
  }
  sources['live/LocalDemoPolicy.sol']={content:fs.readFileSync(path.join(root,'../uniswap/src/LocalDemoPolicy.sol'),'utf8')};
  const input={language:'Solidity',sources,settings:{remappings:['sentinel/=src/','live/interfaces/=src/interfaces/'],optimizer:{enabled:true,runs:200},viaIR:true,evmVersion:'shanghai',metadata:{bytecodeHash:'none'},outputSelection:{'*':{'*':['abi','metadata','evm.bytecode','evm.deployedBytecode']}}}};
  const output=JSON.parse(solc.compile(JSON.stringify(input)));
  for(const e of output.errors??[]) console.error(e.formattedMessage);
  if((output.errors??[]).some(e=>e.severity==='error')) throw Error('Compile failed');
  const artifacts={}; fs.mkdirSync(path.join(root,'build'),{recursive:true});
  for (const [source,cs] of Object.entries(output.contracts??{})) for (const [name,c] of Object.entries(cs)) {
    const a={contractName:name,sourceName:source,abi:c.abi,metadata:c.metadata,immutableReferences:c.evm.deployedBytecode.immutableReferences,bytecode:'0x'+c.evm.bytecode.object,deployedBytecode:'0x'+c.evm.deployedBytecode.object};
    const size=c.evm.deployedBytecode.object.length/2;
    if(size>24576||c.evm.bytecode.object.length/2>49152) throw Error(`${name}: size limit`);
    for(const identity of ['SentinelBNN','ContextRegistry','ModelStore']) if(name===identity) {
      const frozen=JSON.parse(fs.readFileSync(path.join(spine,'build',`${name}.json`)));
      if(a.bytecode!==frozen.bytecode||a.deployedBytecode!==frozen.deployedBytecode) throw Error(`${name}: shared bytecode drift`);
    }
    artifacts[name]=a; fs.writeFileSync(path.join(root,'build',`${name}.json`),JSON.stringify(a,null,2));
    if(size) console.log(`${name}: runtime ${size} B`);
  }
  fs.writeFileSync(path.join(root,'build/compile-manifest.json'),JSON.stringify({compiler:solc.version(),settings:input.settings,sharedSourceRoot:spine,sharedImported:true,sizes:Object.fromEntries(Object.entries(artifacts).map(([n,a])=>[n,(a.deployedBytecode.length-2)/2]))},null,2));
  return artifacts;
}
if(process.argv[1]===fileURLToPath(import.meta.url)) compile();
