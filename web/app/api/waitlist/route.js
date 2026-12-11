// POST /api/waitlist — add an email to the onchAIn early-access waitlist.
// Stores in MongoDB (MONGODB_URI). Returns 503 until that is configured.

import { validateSignup, hashIp, getDb, overRateLimit } from "@/lib/waitlist";
import { readFormJson, clientIp } from "@/lib/api-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OK = { ok: true, message: "You're on the list. We'll be in touch as access opens." };

export async function POST(request) {
  const { body, response } = await readFormJson(request);
  if (response) return response;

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
