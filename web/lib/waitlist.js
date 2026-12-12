/* Waitlist validation and storage helpers. Server-only: imported by
   app/api/waitlist/route.js. See docs/waitlist-plan.md for the design. */

import "server-only"; // build fails if a client component ever imports this file
import { createHash } from "crypto";
import { MODEL_TYPE_OPTIONS, MODEL_SIZE_OPTIONS, values } from "@/lib/form-options";

export const ROLES = ["app-builder", "model-author", "protocol", "curious"];
export const MODEL_TYPES = values(MODEL_TYPE_OPTIONS);
export const MODEL_SIZES = values(MODEL_SIZE_OPTIONS);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;
const MAX_MODEL = 280;

/* Returns { ok: true, value } or { ok: false, error }. A filled honeypot
   returns { ok: true, spam: true } so bots get the same answer as people. */
export function validateSignup(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request." };

  if (typeof body.website === "string" && body.website.trim() !== "") {
    return { ok: true, spam: true };
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > MAX_EMAIL || !EMAIL_RE.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const pick = (v, allowed) => (typeof v === "string" && allowed.includes(v) ? v : null);
  const role = pick(body.role, ROLES);
  const modelType = pick(body.modelType, MODEL_TYPES);
  const modelSize = pick(body.modelSize, MODEL_SIZES);

  let model = typeof body.model === "string" ? body.model.trim() : "";
  if (model.length > MAX_MODEL) model = model.slice(0, MAX_MODEL);

  const updates = body.updates === true; // opt-in only; anything else means no

  return { ok: true, value: { email, role, modelType, modelSize, model: model || null, updates } };
}

export function hashIp(ip, salt) {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/* Cache one MongoClient per server instance (serverless-friendly). */
export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  const g = globalThis;
  if (!g.__onchainMongo) {
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 });
    g.__onchainMongo = client.connect().then(async (c) => {
      const db = c.db(process.env.MONGODB_DB || "onchain");
      await Promise.all([
        db.collection("waitlist").createIndex({ email: 1 }, { unique: true }),
        db.collection("waitlist").createIndex({ createdAt: -1 }),
        db.collection("waitlist_rate").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("model_requests").createIndex({ createdAt: -1 }),
        db.collection("api_rate").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ]);
      return db;
    });
    g.__onchainMongo.catch(() => { g.__onchainMongo = null; });
  }
  return g.__onchainMongo;
}

/* Fixed-window limit stored in Mongo so it holds across serverless instances.
   Returns true when the caller is over the limit. */
export async function overRateLimit(db, key, { limit = 5, windowSec = 3600 } = {}) {
  const now = Date.now();
  const windowStart = Math.floor(now / (windowSec * 1000));
  const id = `${key}:${windowStart}`;
  const res = await db.collection("waitlist_rate").findOneAndUpdate(
    { _id: id },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date((windowStart + 1) * windowSec * 1000) } },
    { upsert: true, returnDocument: "after" }
  );
  const doc = res && "value" in res ? res.value : res; // driver v5 vs v6 shape
  return (doc?.n ?? 0) > limit;
}
