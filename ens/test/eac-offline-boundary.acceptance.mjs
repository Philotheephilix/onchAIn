// Read-only acceptance diagnosis. No production attestation, signer, key or state mutation.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {ethers} from '../../uniswap/deploy/live-demo.mjs';
const source=fs.readFileSync(new URL('../../scripts/live-demo-coordinator.mjs',import.meta.url),'utf8');
const candidate=JSON.parse(fs.readFileSync(new URL('../../.state/live-demo/ens-eac-candidate.json',import.meta.url)));
test('frozen accepted capability has no offline provider injection boundary',()=>{
 const capability=source.slice(source.indexOf('export async function openEnsEacJournal'),source.indexOf('export function openBudgetJournal'));
 assert.ok(capability.includes("new ethers.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com')"));
 assert.ok(capability.includes('validateExecutionBinding(capability.reviewPath,options.stateDir)'));
 assert.ok(capability.includes('exactTransaction(ethers.Transaction.from(tx),proof.expected,identity.owner,true)'));
 // A synthetic signer cannot recover either real fixed agent address. Do not disguise local test keys as these agents.
 const synthetic=new ethers.Wallet('0x'+'11'.repeat(32));assert.ok(!candidate.agentAddresses.includes(synthetic.address));
 console.log('ACCEPTED_PATH_BLOCKED_OFFLINE: frozen capability hardcodes live RPC and financial binding fixes real actors. Positive priority2 bounded signing needs reviewed offline provider/actor fixture boundary; no validation bypass or fake production PASS artifact created.');
});
