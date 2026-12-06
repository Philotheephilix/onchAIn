import { createRequire } from 'node:module';
// Reuse already-installed pinned dependencies READ-ONLY. No install or spine writes.
export const requirePinned = createRequire(new URL('../../models/risk-guard-bnn/contracts/package.json', import.meta.url));
export const ethers = requirePinned('ethers');
export const solc = requirePinned('solc');
export const ganache = requirePinned('ganache');
