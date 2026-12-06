#!/usr/bin/env node
// One-shot wiring only. Approved source modules own all transaction and budget logic.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ethers, execute, tokensResumeBinding } from '../uniswap/deploy/live-demo.mjs';
import { ROOT, loadRootEnv, openBudgetJournal, atomicPrivate } from './live-demo-coordinator.mjs';
const stateDir = path.join(ROOT, '.state/live-demo');
const resultPath = path.join(stateDir, 'uniswap-result.json');
const resumeReviewPath = path.join(ROOT, 'docs/sepolia-resume-review.json');
const expected = {
  'scripts/live-demo-coordinator.mjs': '47d370d83375d349352c87031a062ccacc1e864b61cae6ac37fe259d9015b012',
  'uniswap/deploy/live-demo.mjs': '02eb83b1655e9bdab92a56f0ba5a6ac94d7ceef5be184ae8dfd4d164b44dc56f',
  '.state/live-demo/plan.json': '705357903d30e4fd1bb44fc9d465af6ac4c340ab87a4ff815c7e327e566b3119',
  '.state/live-demo/uniswap-checkpoint.json': '4fcbaa76b16d29692d537cdf049b7788b911329d48276c5c9d123dbcde1886d3',
  '.state/live-demo/uniswap-result.json': '33b68fc385efe9e1f1c187e2dd59b7b05638c15c312ab66ab7f510239a771b1a',
};
const checkHashes = () => {
  for (const [file, hash] of Object.entries(expected)) {
    if (crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex') !== hash)
      throw Error('Reviewed source or original evidence drift');
  }
};
let provider, journal;
try {
  checkHashes();
  for (const file of ['uniswap-resume-checkpoint.json', 'uniswap-resume-result.json'])
    if (fs.existsSync(path.join(stateDir, file))) throw Error('Existing continuation; no retry');
  const plan = JSON.parse(fs.readFileSync(path.join(stateDir, 'plan.json'), 'utf8')).uniswap;
  const review = JSON.parse(fs.readFileSync(resumeReviewPath, 'utf8'));
  if (review.binding !== '0x0e4095265d77f0b532efd9d539d3efd9501eac7d2173d63eb09173d0c60ccce2') throw Error('Issued review drift');
  const env = loadRootEnv();
  provider = new ethers.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com');
  const signer = new ethers.Wallet(env.PRIVATE_KEY, provider);
  if ((await provider.getNetwork()).chainId !== 11155111n || signer.address !== '0x9236c57BaeB306d5F4BB9E6E2A5f15B74C1aF305') throw Error('Chain or actor mismatch');
  if (/anvil|hardhat|ganache/i.test(await provider.send('web3_clientVersion', []))) throw Error('Live public Sepolia required');
  journal = openBudgetJournal({stateDir, chainId:11155111, address:signer.address, maxTotalWei:40000000000000000n, maxFeePerGas:1654516n, maxGasPerTx:19000000n, allowExpectedReverts:true});
  const checkpoint = JSON.parse(fs.readFileSync(path.join(stateDir, 'uniswap-checkpoint.json'), 'utf8'));
  if (tokensResumeBinding({plan, checkpoint, budget:journal.public()}) !== review.binding) throw Error('Reviewed binding drift');
  const result = await execute({provider, signer, plan, journal, persist:async value=>atomicPrivate(path.join(stateDir, 'uniswap-checkpoint.json'), value), resultPath, resumeTokensOnly:true, resumeReviewPath});
  checkHashes();
  console.log(JSON.stringify({complete:result.complete,mode:result.mode,resultPath:path.join(stateDir,'uniswap-resume-result.json'),deployments:result.deployments,pool:result.pool,swaps:result.swaps.map(s=>({name:s.name,transactionHash:s.receipt?.transactionHash,status:s.receipt?.status,rollback:s.rollback,decoded:s.decoded,balanceDeltas:s.balanceDeltas})),budget:journal.public()},null,2));
} catch {
  // Never print provider exceptions, key material, transaction calldata or signed blobs.
  console.error('Continuation stopped. No automatic retry. Inspect durable public receipt/checkpoint evidence.');
  if (journal) console.log(JSON.stringify({budget:journal.public()},null,2));
  process.exitCode = 1;
} finally {
  provider?.destroy();
}
