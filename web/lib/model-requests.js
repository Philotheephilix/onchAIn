/* Model request validation. Server-only: imported by
   app/api/model-requests/route.js. See docs/waitlist-plan.md. */

import "server-only";
import { MODEL_TYPES } from "@/lib/waitlist";
import { CHAIN_OPTIONS, values } from "@/lib/form-options";

export const CHAINS = values(CHAIN_OPTIONS);

const MIN_IDEA = 10;
const MAX_IDEA = 600;
const MAX_INPUTS = 280;

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const pick = (v, allowed) => (typeof v === "string" && allowed.includes(v) ? v : null);

/* Returns { ok: true, value }, { ok: true, spam: true } or { ok: false, error }.
   Requests carry no contact details: no email is asked for or stored. */
export function validateModelRequest(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request." };

  if (typeof body.website === "string" && body.website.trim() !== "") {
    return { ok: true, spam: true };
  }

  const idea = text(body.idea, MAX_IDEA);
  if (idea.length < MIN_IDEA) {
    return { ok: false, error: "Tell us a bit more about what the model should do." };
  }

  return {
    ok: true,
    value: {
      idea,
      inputs: text(body.inputs, MAX_INPUTS) || null,
      modelType: pick(body.modelType, MODEL_TYPES),
      chain: pick(body.chain, CHAINS),
    },
  };
}
