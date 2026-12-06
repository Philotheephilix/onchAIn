#!/usr/bin/env node
// One supported live-lane owns deployment plus bounded protective-trade execution.
// Existing checkpoints block redeploy/retry until reconciliation; never legacy --broadcast.
import {standalone} from './live-lane.mjs';
standalone(process.argv[2]==='plan'?'prepare':process.argv[2]??'prepare').then(r=>console.log(JSON.stringify(r,null,2))).catch(()=>{console.error('Hedera trade stopped; reconcile private coordinator journal before retry.');process.exitCode=1;});
