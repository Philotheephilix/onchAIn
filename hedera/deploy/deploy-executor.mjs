#!/usr/bin/env node
// The same live-lane uses durable aggregate budgets and explicit execute mode.
import {standalone} from './live-lane.mjs';
standalone(process.argv[2]??'prepare').then(r=>console.log(JSON.stringify(r,null,2))).catch(()=>{console.error('Hedera deployment stopped; reconcile private coordinator journal before retry.');process.exitCode=1;});
