import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ethers, prepare, execute, createBudgetJournal } from '../live-demo.mjs';

// Opt-in fork test; never read root .env or create a wallet/key. The unlocked local
// impersonation signer is valid ONLY on a localhost Anvil fork.
test('official Sepolia PositionManager fork: canonical BNN, funded NFT, safe swap and two mined denials', {skip:!process.env.UNISWAP_LOCAL_FORK_URL}, async () => {
  const url = new URL(process.env.UNISWAP_LOCAL_FORK_URL);
  assert(['127.0.0.1','localhost'].includes(url.hostname));
  const provider = new ethers.JsonRpcProvider(url.href, undefined, {cacheTimeout:-1});
  assert.match(await provider.send('web3_clientVersion',[]),/anvil/i);
  const actor = '0x1000000000000000000000000000000000000001';
  await provider.send('anvil_setBalance',[actor,'0x56bc75e2d63100000']);
  await provider.send('anvil_impersonateAccount',[actor]);
  const signer = await provider.getSigner(actor);
  // Test-only review fixture, never project approval or live evidence; local URL/client guarded above.
  const reviewDir=fs.mkdtempSync(path.join(os.tmpdir(),'fork-review-fixture-'));
  const scopeSha256='0x'+createHash('sha256').update(fs.readFileSync(new URL('../../../docs/live-testnet-scope.md',import.meta.url))).digest('hex');
  const reviewPath=path.join(reviewDir,'review.json');fs.writeFileSync(reviewPath,JSON.stringify({verdict:'PASS',scopeSha256,role:'independent-spec-review',reviewer:'LOCAL TEST FIXTURE ONLY',reviewedAt:'test-only'}));
  const scope={version:1,scopeSha256,mode:'synthetic_admitted_venue',modelHash:'0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001',schemaHash:'0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',modelExecutionReady:false,testnetExecutionReady:true,actor,hederaAgent:actor,hederaOperator:'0x1000000000000000000000000000000000000002',chainIds:[11155111,296],maxSepoliaWei:'40000000000000000',maxHederaTinybars:'6000000000',reviewEvidencePath:reviewPath};
  const plan = await prepare({provider,signer,amount0Max:100n*10n**18n,amount1Max:100n*10n**18n,amountIn:10n**18n,minAmountOut:1n,initialSupply:10000n*10n**18n,contextNonceBase:1000n,
    approvedSyntheticVenueScope:scope});
  const journal=createBudgetJournal({maxTotalWei:10n**18n,maxFeePerGas:20n*10n**9n,maxGasPerTx:5000000n,allowExpectedReverts:true});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uniswap-fork-evidence-'));
  const result=await execute({provider,signer,plan,journal,persist:async()=>{},resultPath:path.join(dir,'fork.json')});
  assert.equal(result.complete,true);
  assert.equal(result.mode,'sepolia_fork');
  assert.equal(result.swaps[0].receipt.explorer,null);
  assert.equal(result.swaps.length,3);
  assert.deepEqual(result.swaps.map(x=>x.receipt.status),[1,0,0]);
  assert(result.swaps.slice(1).every(x=>x.rollback.unchanged));
  assert(BigInt(result.pool.lp.liquidity)>0n);
  assert.equal(result.model.executionReady,false);
  console.log(`Fork-only evidence: ${path.join(dir,'fork.json')}; never Sepolia live proof`);
  await provider.send('anvil_stopImpersonatingAccount',[actor]);
});
