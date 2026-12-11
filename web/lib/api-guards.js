/* Request checks shared by the public form endpoints (waitlist, model
   requests). Server-only. */

import "server-only";

export const MAX_BODY_BYTES = 4096;

export function clientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients; still rate limited
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

/* Runs the origin, size and JSON checks. Returns { body } or { response }. */
export async function readFormJson(request) {
  if (!sameOrigin(request)) {
    return { response: Response.json({ error: "Forbidden." }, { status: 403 }) };
  }
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY_BYTES) {
    return { response: Response.json({ error: "Request too large." }, { status: 413 }) };
  }
  try {
    return { body: await request.json() };
  } catch {
    return { response: Response.json({ error: "Invalid request." }, { status: 400 }) };
  }
}
