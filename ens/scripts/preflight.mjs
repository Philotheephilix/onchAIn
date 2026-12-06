import {readFile,writeFile} from 'node:fs/promises';
import {privateKeyToAccount} from 'viem/accounts';
import {createResolutionClient,inspectAuthority,universalResolver} from '../src/infrastructure.mjs';
// Read-only. Never creates a wallet client, signs, or sends a transaction.
const root=new URL('../../',import.meta.url);
const env=await readFile(new URL('.env',root),'utf8');
function get(key){const line=env.split(/\r?\n/).find(x=>x.startsWith(key+'='));return line?.slice(key.length+1).trim().replace(/^['"]|['"]$/g,'');}
const key=get('PRIVATE_KEY');if(!key)throw Error('Missing Sepolia PRIVATE_KEY (no Hedera fallback)');
const account=privateKeyToAccount(key.startsWith('0x')?key:'0x'+key);
const registry=JSON.parse(await readFile(new URL('../vendor/ETHRegistry.json',import.meta.url),'utf8'));
const client=createResolutionClient(get('SEPOLIA_RPC_URL')||get('SEPOLIA_RPC'));
try{
 const authority=await inspectAuthority(client,'onchainai.eth',account.address,registry);
 const result={timestamp:new Date().toISOString(),broadcasts:false,authority,universalResolver:universalResolver(client),roots:[authority.root],children:[],records:[],receipts:[],roles:[],blockers:[]};
 if(!authority.authorized)result.blockers.push(authority.reason);
 try{result.currentContext=await client.getEnsText({name:authority.root,key:'agent-context',blockNumber:BigInt(authority.blockNumber)});}catch{result.blockers.push('Universal Resolver context lookup failed; not proof of missing owner/resolver');}
 await writeFile(new URL('../results/live-directory.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({authorized:authority.authorized,block:authority.blockNumber,root:authority.root,resolver:authority.rootResolver,blockers:result.blockers}));
}catch{console.error('Read-only ENS preflight failed; inspect RPC availability/configuration. No transaction sent.');process.exitCode=1;}
