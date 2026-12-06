import {createPublicClient,http, getAddress, zeroAddress} from 'viem';
import {sepolia,hederaTestnet} from 'viem/chains';
import {normalize} from 'viem/ens';
export const CHAINS = [296,11155111];
export function coinType(chainId){if(!CHAINS.includes(Number(chainId)))throw Error('Unsupported chain');return BigInt(chainId)|0x80000000n;}
export function universalResolver(client){const a=client.chain?.contracts?.ensUniversalResolver?.address;if(!a)throw Error('Missing universal resolver metadata');return a;}
export function createResolutionClient(rpcUrl){return createPublicClient({chain:sepolia,transport:http(rpcUrl),ccipRead:true});}
export function createExecutionClient(chainId,rpcUrl){coinType(chainId);return createPublicClient({chain:Number(chainId)===296?hederaTestnet:sepolia,transport:http(rpcUrl)});}
export async function inspectAuthority(client,name,expectedOwner,registry){
 if(await client.getChainId()!==11155111)throw Error('Wrong ENS chain');
 name=normalize(name);const parts=name.split('.');if(parts.length!==2||parts[1]!=='eth')throw Error('Root must be one .eth label');
 const block=await client.getBlock();if(!await client.getBytecode({address:registry.address,blockNumber:block.number}))throw Error('Missing official registry code');
 const read=(functionName,args)=>client.readContract({address:registry.address,abi:registry.abi,functionName,args,blockNumber:block.number});
 const [owner,tokenId,expiry,rootResolver,subregistry]=await Promise.all([read('findOwner',[parts[0]]),read('findTokenId',[parts[0]]),read('findExpiry',[parts[0]]),read('getResolver',[parts[0]]),read('getSubregistry',[parts[0]])]);
 const roles=owner===zeroAddress?0n:await read('roles',[tokenId,expectedOwner]);
 const authorized=getAddress(owner)===getAddress(expectedOwner)&&expiry>block.timestamp;
 return {chainId:11155111,root:name,blockNumber:String(block.number),blockHash:block.hash,registry:registry.address,owner,expectedOwner,tokenId:String(tokenId),expiry:String(expiry),rootResolver,subregistry,roles:String(roles),authorized,reason:authorized?null:'Signer is not current unexpired root owner'};
}
