export function rpcNativeValue(chainId,nativeFee){
 if(typeof nativeFee!=='bigint'||nativeFee<0n) throw Error('nativeFee must be nonnegative BigInt raw ABI units');
 if(Number(chainId)===296)return nativeFee*10000000000n;
 if(Number(chainId)===11155111)return nativeFee;
 throw Error('unsupported chain');
}
export function rpcToTinybarExact(value){if(typeof value!=='bigint'||value<0n||value%10000000000n!==0n)throw Error('inexact weibar amount');return value/10000000000n;}
