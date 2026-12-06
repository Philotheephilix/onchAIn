import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import solc from 'solc';
import {fileURLToPath} from 'node:url';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const canonical=path.resolve(root,'../models/risk-guard-bnn/contracts/src');
export function compile(){
 const sources={};
 for(const f of fs.readdirSync(path.join(root,'contracts'),{recursive:true})) if(f.endsWith('.sol')) sources['contracts/'+f]={content:fs.readFileSync(path.join(root,'contracts',f),'utf8')};
 if(Object.keys(sources).length===0) return {};
 const input={language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},viaIR:true,evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode','evm.deployedBytecode','metadata']}}}};
 const result=JSON.parse(solc.compile(JSON.stringify(input),{import:f=>{const p=f.startsWith('canonical/')?path.join(canonical,f.slice(10)):path.join(root,'node_modules',f);try{return {contents:fs.readFileSync(p,'utf8')}}catch{return {error:'Unresolved import '+f}}}}));
 const errors=(result.errors??[]).filter(e=>e.severity==='error'); if(errors.length) throw Error(errors.map(e=>e.formattedMessage).join('\n'));
 fs.mkdirSync(path.join(root,'build'),{recursive:true});
 const hashes={}; for(const [f,s] of Object.entries(sources)) hashes[f]=crypto.createHash('sha256').update(s.content).digest('hex');
 for(const [f,contracts] of Object.entries(result.contracts??{})) for(const [name,a] of Object.entries(contracts)) fs.writeFileSync(path.join(root,'build',name+'.json'),JSON.stringify({...a,bytecode:'0x'+a.evm.bytecode.object,deployedBytecode:'0x'+a.evm.deployedBytecode.object,source:f,compiler:solc.version(),evmVersion:'shanghai',sourceHashes:hashes},null,2));
 fs.writeFileSync(path.join(root,'build','sources.json'),JSON.stringify({compiler:solc.version(),settings:input.settings,hashes},null,2));
 return result.contracts??{};
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {compile(); console.log('Compiled pinned official OApp bases; Shanghai; canonical imports read-only.');}
