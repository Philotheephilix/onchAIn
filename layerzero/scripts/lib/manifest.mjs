const hash=v=>typeof v==='string'&&/^0x[0-9a-fA-F]{64}$/.test(v)&&!/^0x0{64}$/.test(v);
const positive=v=>typeof v==='string'&&/^\d+$/.test(v)&&BigInt(v)>0n;
export function validateBootstrap(p){
 if(p.setupReady!==true||p.pathwayVerified!==true)throw Error('complete local setup and independent pathway checks required');
 if(p.provisionalReverse?.kind!=='representative_endpoint'||p.provisionalReverse.bytes!==512||!positive(p.provisionalReverse.nativeFee))throw Error('provisional representative reverse quote required; never evidence record');
 if(!positive(p.baseline?.version)||!positive(p.baseline.actualQuote)||p.baseline.exactValueSimulation!==true)throw Error('actual baseline quote and exact-value read-only simulation required');
 if(!p.baseline.receipt){if(p.y||p.reverse)throw Error('baseline reconciliation/delivery precedes Y and reverse quote');return 'baseline_prepared';}
 const r=p.baseline.receipt;
 if(r.status!==1||r.destinationStatus!==1||!hash(r.guid)||r.appliedVersion!==p.baseline.version||r.unitsReconciled!==true)throw Error('baseline source payment and authenticated destination receipt incomplete');
 if(!p.y){if(p.reverse)throw Error('actual evidence cannot precede durable Y');return 'baseline_reconciled';}
 if(p.y.durable!==true||p.y.status!==1||p.y.provenance!==1||!hash(p.y.evidenceId))throw Error('real allowed hook Y required');
 if(!p.reverse)return 'Y_durable';
 if(p.reverse.evidenceId!==p.y.evidenceId||!positive(p.reverse.actualQuote))throw Error('actual quoteEvidence Y required');
 return 'reverse_prepared';
}
export function rejectTestManifest(m){if(m.mode?.includes('test')||m.mode?.includes('local')||m.broadcast===false||m.testOnly===true)throw Error('test-only manifest is not live input');}
export function requireZeroAllowance(current){if(BigInt(current)!==0n)throw Error('existing nonzero allowance cannot be overwritten');}
