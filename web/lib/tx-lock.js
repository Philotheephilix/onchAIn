// Shared nonce mutex for the backend treasury wallet.
// Both faucet and admit routes share the same PRIVATE_KEY; without serialization,
// concurrent writeContract calls race on the nonce and one tx reverts.
let _lock = Promise.resolve();

export function withTxLock(fn) {
  const prev = _lock;
  let resolve;
  _lock = new Promise((r) => { resolve = r; });
  return prev.then(fn).finally(resolve);
}
