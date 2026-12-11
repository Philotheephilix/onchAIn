# Waitlist and model requests plan (MongoDB)

Status: form and API are built in `web/`. It stores nothing until
`MONGODB_URI` is set; until then the form answers "The waitlist isn't open yet."

## Why a waitlist

Self-serve model upload (upload, compile to integer-only code, deploy) is not
built yet. The site presents it as coming soon and collects
interest so we can onboard teams whose models fit the integer-only runtime first.

The waitlist is for small ML models (classifiers, risk and fraud scorers,
anomaly detectors and other compact networks), not LLMs. Today's live models
have up to about 75,000 weights: the risk classifier is a binary network with
about 74,000 one-bit weights, and the chatbot is a 2-layer INT8 transformer
with a 64 KB weight payload and a 96-token context. Models with millions or
billions of weights don't fit in a contract call. The form asks for model type
and rough size so we can see who fits before inviting anyone.

## Where it sits

- Home page section `#waitlist` (`web/components/Waitlist.jsx`), linked from the
  hero's primary button, the nav, the footer, and the "coming soon" steps in
  the developer flow (`web/components/BuildFlow.jsx`).
- Fields: email (required); role, model type and rough weight count (optional
  selects, with a hint that LLMs won't fit); a short model description
  (optional, 280 chars); an unticked "Email me product updates and launch
  news" checkbox. No checkbox; a line under the button explains how the
  email is used and links to `/privacy`.

## API

`POST /api/waitlist` (`web/app/api/waitlist/route.js`, Node runtime, never cached)

Request JSON: `{ email, role?, modelType?, modelSize?, model?, updates?, website? }` (`website` is the honeypot).

| Case | Status | Body |
| --- | --- | --- |
| Saved, or email already on the list | 200 | `{ ok: true, message }` (same answer either way, so the form can't reveal who signed up) |
| Honeypot filled | 200 | same as above, nothing stored |
| Invalid email / bad JSON | 400 | `{ error }` |
| Cross-origin browser request | 403 | `{ error }` |
| Body over 4 KB | 413 | `{ error }` |
| Over rate limit | 429 | `{ error }` |
| `MONGODB_URI` not set or DB unreachable | 503 | `{ error }` |

Validation lives in `web/lib/waitlist.js` (`validateSignup`): trims and
lower-cases the email, checks shape and length (254), accepts only known
`role`, `modelType` and `modelSize` values (anything else is stored as null),
truncates `model` to 280 characters, and treats `updates` as opted in only when
it is exactly `true`. The file imports `server-only`, so the
build fails if a client component ever imports it. The browser only talks to
`/api/waitlist`; MongoDB is reached from server code alone.

## Data model

Database `MONGODB_DB` (default `onchain`).

`waitlist`
```
{
  _id: ObjectId,
  email: string,          // lower-cased, unique index
  role: "app-builder" | "model-author" | "protocol" | "curious" | null,
  modelType: "classifier" | "scorer" | "anomaly" | "ranking" | "tiny-sequence"
           | "other" | null,
  modelSize: "under-10k" | "10k-100k" | "100k-1m" | "over-1m" | "unsure" | null,
  model: string | null,   // free-text description
  updates: boolean,       // ticked "Email me product updates"
  updatesConsentAt: Date, // set each time they sign up with the box ticked
  source: "web",
  status: "waiting",      // later: "invited" | "onboarded" | "removed"
  ipHash: string,         // sha256(WAITLIST_IP_SALT:ip), first 32 hex chars
  createdAt: Date,        // set once
  updatedAt: Date         // bumped on repeat signups
}
```
Indexes: `{ email: 1 } unique`, `{ createdAt: -1 }`.

`waitlist_rate` (rate-limit counters)
```
{ _id: "ip:<hash>:<window>", n: number, expiresAt: Date }
```
Index: `{ expiresAt: 1 }` with `expireAfterSeconds: 0` so MongoDB deletes old
windows itself. Indexes are created on first connection (idempotent).

## Spam and abuse controls

1. Honeypot field hidden off-screen; bots that fill it get a normal 200.
2. Per-IP fixed window: 5 signups per hour, counted in MongoDB so it holds
   across serverless instances. IPs are hashed with a salt, never stored raw.
3. Same-origin check on browser requests, 4 KB body cap.
4. Upsert on unique email, so repeats don't create duplicates.

Next if spam shows up: add Cloudflare Turnstile to the form and verify its token
in the route before touching the database.

## Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | yes | Atlas connection string for a user with readWrite on the one database only |
| `MONGODB_DB` | no | defaults to `onchain` |
| `WAITLIST_IP_SALT` | yes in production | long random string |

Template: `web/.env.example`. Set real values in the hosting provider's project
settings (or `web/.env.local` for local dev). Never commit them.

## Setup steps (owner)

1. Create an Atlas project and a free (M0) cluster.
2. Create a database user with `readWrite` on `onchain` only.
3. Network access: allow the hosting provider's egress (Vercel needs
   `0.0.0.0/0` unless you use a static-IP add-on).
4. Add the three env vars in the hosting provider, redeploy.
5. Submit the form once and check the `waitlist` collection.

## Model requests

A page at `/request` (`web/app/request/page.jsx`, form in
`web/components/ModelRequestForm.jsx`) lets anyone describe a model they'd
like to call from a contract. It is linked from the waitlist section and the
footer. Requests help decide which reference models to build next.

`POST /api/model-requests` (`web/app/api/model-requests/route.js`) uses the
same origin, size, honeypot and rate-limit checks as the waitlist
(`web/lib/api-guards.js`, limit key `req:<ipHash>`, 5 per hour). Validation is
in `web/lib/model-requests.js`: `idea` is required (10 to 600 characters),
`inputs` is optional (280), and `modelType` and `chain` must be known values.
Requests are separate from the waitlist and carry no contact details: no email is asked for
or stored, and any `email` field sent is ignored. Answers: 200 saved, 400
invalid, 403 cross-origin, 413 too large, 429 rate limited, 503 no database.

`model_requests`
```
{
  _id: ObjectId,
  idea: string,
  inputs: string | null,
  modelType: "classifier" | "scorer" | "anomaly" | "ranking" | "tiny-sequence"
           | "other" | null,
  chain: "ethereum" | "hedera" | "l2" | "other" | "any" | null,
  source: "web",
  status: "new",          // later: "reviewed" | "planned" | "built" | "declined"
  ipHash: string,
  createdAt: Date
}
```
Index: `{ createdAt: -1 }`. Every request is a new document, so the same
person can send several ideas.

## Later

- Review requests in Atlas and group similar ideas to pick the next
  reference models.
- Export: a small script or Atlas query to export `email, role, modelType, modelSize, model, updates, createdAt`
  for invites.
- Invite order: start with `modelSize` under 100k and a known `modelType`;
  follow up with `over-1m` signups to explain the limits.
- Product updates: send only to `updates: true`, with an unsubscribe link in
  every email (needs an email provider).
- Double opt-in confirmation email before inviting (needs an email provider).
- Admin view behind auth to mark `status` as invited/onboarded.
- Deletion requests: delete by email; the privacy page says people can reply to
  any email to be removed.
