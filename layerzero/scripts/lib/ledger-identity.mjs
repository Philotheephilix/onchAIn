import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
export const AUTHORITATIVE_STATE_DIR=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../.state/live-demo');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function noSymlink(p){let at=path.resolve(p);while(true){if(fs.lstatSync(at).isSymbolicLink())throw Error('authoritative ledger symlink refused');const parent=path.dirname(at);if(parent===at)break;at=parent;}}
export function authoritativeLedgerSnapshot(stateDir=AUTHORITATIVE_STATE_DIR){
 const dir=path.resolve(stateDir);if(dir!==AUTHORITATIVE_STATE_DIR)throw Error('canonical authoritative ledger directory required');noSymlink(dir);
 const real=fs.realpathSync(dir);if(real!==dir)throw Error('canonical ledger realpath mismatch');const file=path.join(dir,'budget.json');noSymlink(file);const st=fs.statSync(file);if(!st.isFile())throw Error('existing authoritative budget file required');const bytes=fs.readFileSync(file),state=JSON.parse(bytes);
 for(const [chain,cap] of [[296,'60000000000000000000'],[11155111,'40000000000000000']])if(state.chains?.[chain]?.maxTotalWei!==cap||!Array.isArray(state.chains[chain].records))throw Error('existing authoritative chain budget required');
 const ds=fs.statSync(dir);return {stateNamespace:'.state/live-demo',directoryDevice:String(ds.dev),directoryInode:String(ds.ino),budgetDevice:String(st.dev),budgetInode:String(st.ino),budgetSha256:hash(bytes),liabilitiesSha256:hash(JSON.stringify(state.chains)),nonceLockNamespace:'.state/live-demo/nonce-{chainId}-{checksummedAddress}.lock'};
}
export function assertLedgerBinding(binding,stateDir){const current=authoritativeLedgerSnapshot(stateDir);if(!binding||JSON.stringify(current)!==JSON.stringify(binding))throw Error('authoritative ledger identity/liabilities drift; new plan/review required');return current;}
