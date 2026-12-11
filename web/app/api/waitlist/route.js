// POST /api/waitlist — add an email to the onchAIn early-access waitlist.
// Stores in MongoDB (MONGODB_URI). Returns 503 until that is configured.

import { validateSignup, hashIp, getDb, overRateLimit } from "@/lib/waitlist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;
const OK = { ok: true, message: "You're on the list. We'll be in touch as access opens." };

function clientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients; still rate limited
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }

  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY_BYTES) {
    return Response.json({ error: "Request too large." }, { status: 413 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const check = validateSignup(body);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });
  if (check.spam) return Response.json(OK);

  let db;
  try {
    db = await getDb();
  } catch {
    return Response.json({ error: "The waitlist is unavailable right now. Please try again soon." }, { status: 503 });
  }
  if (!db) {
    return Response.json({ error: "The waitlist isn't open yet. Please check back soon." }, { status: 503 });
  }

  const ipHash = hashIp(clientIp(request), process.env.WAITLIST_IP_SALT || "onchain-waitlist");

  try {
    if (await overRateLimit(db, `ip:${ipHash}`)) {
      return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
    }

    const now = new Date();
    const { email, role, modelType, modelSize, model, updates } = check.value;
    await db.collection("waitlist").updateOne(
      { email },
      {
        $setOnInsert: { email, createdAt: now, source: "web", status: "waiting", ipHash },
        $set: {
          role, modelType, modelSize, model, updates, updatedAt: now,
          // When they last ticked the product-updates box: a record of consent.
          ...(updates ? { updatesConsentAt: now } : {}),
        },
      },
      { upsert: true }
    );
    // Same answer for new and existing emails, so the form can't be used
    // to check who has signed up.
    return Response.json(OK);
  } catch {
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
