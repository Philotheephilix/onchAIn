/* Fixed-window rate limits with a pluggable counter store.

   A store has one method, hit(id, expiresAtMs), which adds one to the
   counter `id` and returns the new count. The Mongo store shares counts
   across serverless instances; the memory store is a per-instance
   fallback for local dev or when the database is down.

   Plain module with no path aliases, so `node --test` can load it. */

export function createMemoryStore({ maxEntries = 10_000 } = {}) {
  const counters = new Map();
  return {
    async hit(id, expiresAtMs, now = Date.now()) {
      if (counters.size >= maxEntries) {
        for (const [k, v] of counters) if (v.expiresAtMs <= now) counters.delete(k);
      }
      const cur = counters.get(id);
      const n = cur && cur.expiresAtMs > now ? cur.n + 1 : 1;
      counters.set(id, { n, expiresAtMs });
      return n;
    },
  };
}

export function createMongoStore(db, collection = "api_rate") {
  return {
    async hit(id, expiresAtMs) {
      const res = await db.collection(collection).findOneAndUpdate(
        { _id: id },
        { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date(expiresAtMs) } },
        { upsert: true, returnDocument: "after" }
      );
      const doc = res && "value" in res ? res.value : res; // driver v5 vs v6 shape
      return doc?.n ?? 0;
    },
  };
}

/* rules: [{ key, limit, windowSec }], checked in order. Stops at the first
   rule that is over its limit and returns { limited: true, rule,
   retryAfterSec }; otherwise { limited: false }. Every rule checked counts
   the request, so failed attempts use up the allowance too. */
export async function checkLimits(store, rules, now = Date.now()) {
  for (const rule of rules) {
    const windowMs = rule.windowSec * 1000;
    const windowStart = Math.floor(now / windowMs);
    const expiresAtMs = (windowStart + 1) * windowMs;
    const id = `${rule.key}:${rule.windowSec}:${windowStart}`;
    const n = await store.hit(id, expiresAtMs, now);
    if (n > rule.limit) {
      return { limited: true, rule, retryAfterSec: Math.max(1, Math.ceil((expiresAtMs - now) / 1000)) };
    }
  }
  return { limited: false };
}
