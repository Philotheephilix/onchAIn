import test from 'node:test';
import assert from 'node:assert/strict';
import {coinType, universalResolver, inspectAuthority} from '../src/infrastructure.mjs';
test('coin types are explicit unsigned bigint',()=>{assert.equal(coinType(296),0x80000128n);assert.equal(coinType(11155111),0x80aa36a7n);assert.throws(()=>coinType(1));});
test('missing universal resolver metadata fails closed',()=>assert.throws(()=>universalResolver({chain:{}})));
test('authority preflight rejects wrong RPC chain before reads',async()=>{await assert.rejects(inspectAuthority({getChainId:async()=>1},'onchainai.eth','0x'+'12'.repeat(20),{}),/chain/);});
test('authority uses v2 registry owner not resolution success',async()=>{
 const owner='0x'+'12'.repeat(20), resolver='0x'+'34'.repeat(20);
 const c={getChainId:async()=>11155111,getBlock:async()=>({number:10n,timestamp:100n,hash:'0x'+'56'.repeat(32)}),getBytecode:async()=>'0x1234',readContract:async({functionName})=>({findOwner:owner,findTokenId:5n,findExpiry:200n,getResolver:resolver,getSubregistry:'0x'+'00'.repeat(20),roles:1n}[functionName])};
 const r=await inspectAuthority(c,'onchainai.eth',owner,{address:resolver,abi:[]});assert.equal(r.authorized,true);assert.equal(r.rootResolver,resolver);assert.equal(r.tokenId,'5');
 const denied=await inspectAuthority(c,'onchainai.eth','0x'+'99'.repeat(20),{address:resolver,abi:[]});assert.equal(denied.authorized,false);
});
