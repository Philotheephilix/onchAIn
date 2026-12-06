import { test } from 'node:test';
import { setup, assert, ethers } from './helpers.mjs';
test('authorized contract-agent callback proves Reentrancy guard, one swap only',async()=>{
  const c=await setup({contractAgent:true});try{
    const p=await c.pair(),data=c.executor.interface.encodeFunctionData('executeProtectiveSwap',[p.observation.id,p.trade.id]);
    const forward=c.agentContract.interface.encodeFunctionData('forward',[await c.executor.getAddress(),data]);
    await(await c.router.configure(6,await c.agentContract.getAddress(),forward)).wait();
    const receipt=await(await c.agentContract.forward(await c.executor.getAddress(),data,{gasLimit:10000000n})).wait();assert.equal(receipt.status,1);
    assert.equal(await c.router.callbackError(),ethers.id('Reentrancy()').slice(0,10));assert.equal(await c.router.swaps(),1n);
    assert.equal((await c.snapshot(p)).budget[1],40n);
  }finally{await c.rpc.disconnect();}
});
