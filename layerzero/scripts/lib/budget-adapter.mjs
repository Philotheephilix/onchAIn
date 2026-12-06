// Dry-run snapshot inspection plus execution-only access to the existing authority.
// No alternative ledger, release, or mission-cap reset.
import fs from 'node:fs';
import path from 'node:path';
import {openBudgetJournal,CAPS,GAS_CAPS} from '../../../scripts/live-demo-coordinator.mjs';
import {authoritativeLedgerSnapshot} from './ledger-identity.mjs';
export function inspectSharedJournal(stateDir){
 authoritativeLedgerSnapshot(stateDir);const state=JSON.parse(fs.readFileSync(path.join(stateDir,'budget.json'),'utf8'));const out={};
 for(const chainId of [296,11155111]){const c=state.chains[chainId];if(!c||c.maxTotalWei!==String(CAPS[chainId]))throw Error('authoritative shared chain budget required');let spent=0n,pending=0n;for(const r of c.records){if(r.state==='mined')spent+=BigInt(r.actualWei);else if(r.state!=='reconciled_not_submitted')pending+=BigInt(r.worstCaseWei);}out[chainId]={ceilingWei:c.maxTotalWei,spentWei:String(spent),pendingWei:String(pending),availableWei:String(CAPS[chainId]-spent-pending),unresolved:c.records.filter(r=>!['mined','reconciled_not_submitted'].includes(r.state)).map(r=>({label:r.label,address:r.address,nonce:r.nonce,state:r.state,worstCaseWei:r.worstCaseWei}))};}
 return out;
}
// Call only after review PASS in approved execution; opening shared API is itself a private write.
export function openExecutionJournal({stateDir,chainId,address,maxFeePerGas,allowExpectedReverts=false}){
 inspectSharedJournal(stateDir);return openBudgetJournal({stateDir,chainId,address,maxTotalWei:CAPS[chainId],maxFeePerGas:BigInt(maxFeePerGas),maxGasPerTx:GAS_CAPS[chainId],allowExpectedReverts});
}
export function checkBudget(chainId,snapshot,worstCase){
 if(typeof worstCase!=='bigint'||worstCase<0n)throw Error('exact worst-case units required');
 const chain=Number(chainId),suffix=chain===296?'Tinybar':chain===11155111?'Wei':null;
 if(!suffix)throw Error('unsupported budget chain');
 const required=['ceiling','spent','pending','otherReserved'];
 const values=Object.fromEntries(required.map(k=>{const v=snapshot[k+suffix];if(typeof v!=='string'||!/^\d+$/.test(v))throw Error('authoritative '+k+' snapshot required');return[k,BigInt(v)]}));
 if(values.ceiling!==(chain===296?6000000000n:40000000000000000n))throw Error('shared ceiling mismatch');
 const available=values.ceiling-values.spent-values.pending-values.otherReserved;
 if(available<0n||worstCase>available)throw Error('shared held budget exceeded');
 return {available,worstCase,reserved:false,authority:'existing coordinator only'};
}
