// Unit tests for lib/rate-limit.js. Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkLimits, createMemoryStore } from "../../lib/rate-limit.js";

const HOUR = 3600;
const t0 = Date.UTC(2026, 11, 12, 10, 0, 0);

test("allows up to the limit, then blocks with a retry time", async () => {
  const store = createMemoryStore();
  const rules = [{ key: "faucet:addr:0xabc", limit: 2, windowSec: HOUR }];
  assert.equal((await checkLimits(store, rules, t0)).limited, false);
  assert.equal((await checkLimits(store, rules, t0 + 1000)).limited, false);
  const third = await checkLimits(store, rules, t0 + 2000);
  assert.equal(third.limited, true);
  assert.equal(third.retryAfterSec, HOUR - 2);
});

test("a new window starts a fresh count", async () => {
  const store = createMemoryStore();
  const rules = [{ key: "k", limit: 1, windowSec: HOUR }];
  await checkLimits(store, rules, t0);
  assert.equal((await checkLimits(store, rules, t0 + 10)).limited, true);
  assert.equal((await checkLimits(store, rules, t0 + HOUR * 1000)).limited, false);
});

test("rotating addresses still hits the per-IP limit", async () => {
  const store = createMemoryStore();
  const rulesFor = (addr) => [
    { key: `addr:${addr}`, limit: 1, windowSec: HOUR, scope: "address" },
    { key: "ip:same", limit: 3, windowSec: HOUR, scope: "ip" },
    { key: "all", limit: 100, windowSec: HOUR, scope: "global" },
  ];
  for (let i = 0; i < 3; i++) {
    assert.equal((await checkLimits(store, rulesFor(`0x${i}`), t0)).limited, false);
  }
  const res = await checkLimits(store, rulesFor("0x99"), t0);
  assert.equal(res.limited, true);
  assert.equal(res.rule.scope, "ip");
});

test("rotating addresses and IPs still hits the global cap", async () => {
  const store = createMemoryStore();
  const rulesFor = (i) => [
    { key: `addr:${i}`, limit: 1, windowSec: HOUR, scope: "address" },
    { key: `ip:${i}`, limit: 1, windowSec: HOUR, scope: "ip" },
    { key: "all", limit: 5, windowSec: HOUR, scope: "global" },
  ];
  for (let i = 0; i < 5; i++) {
    assert.equal((await checkLimits(store, rulesFor(i), t0)).limited, false);
  }
  const res = await checkLimits(store, rulesFor(6), t0);
  assert.equal(res.limited, true);
  assert.equal(res.rule.scope, "global");
});

test("memory store prunes expired entries when full", async () => {
  const store = createMemoryStore({ maxEntries: 2 });
  await store.hit("a", t0 + 1, t0);
  await store.hit("b", t0 + 1, t0);
  // Both expired by now; a third key forces a prune and counts from 1.
  assert.equal(await store.hit("c", t0 + 10_000, t0 + 5), 1);
  assert.equal(await store.hit("a", t0 + 10_000, t0 + 5), 1);
});
