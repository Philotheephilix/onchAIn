// POST /api/model-requests — someone describes a model they'd like to see
// on-chain. Stores in MongoDB (MONGODB_URI). Returns 503 until configured.

import { hashIp, getDb, overRateLimit } from "@/lib/waitlist";
import { validateModelRequest } from "@/lib/model-requests";
import { readFormJson, clientIp } from "@/lib/api-guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OK = { ok: true, message: "Thanks, we've got your request. We read every one." };

export async function POST(request) {
  const { body, response } = await readFormJson(request);
  if (response) return response;

  const check = validateModelRequest(body);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });
  if (check.spam) return Response.json(OK);

  let db;
  try {
    db = await getDb();
  } catch {
    return Response.json({ error: "Requests are unavailable right now. Please try again soon." }, { status: 503 });
  }
  if (!db) {
    return Response.json({ error: "Model requests aren't open yet. Please check back soon." }, { status: 503 });
  }

  const ipHash = hashIp(clientIp(request), process.env.WAITLIST_IP_SALT || "onchain-waitlist");

  try {
    if (await overRateLimit(db, `req:${ipHash}`)) {
      return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }
    await db.collection("model_requests").insertOne({
      ...check.value,
      source: "web",
      status: "new",
      ipHash,
      createdAt: new Date(),
    });
    return Response.json(OK);
  } catch {
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
