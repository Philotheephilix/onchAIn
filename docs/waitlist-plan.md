# Waitlist plan (MongoDB)

Status: form and API are built in `web/` (this branch). It stores nothing until
`MONGODB_URI` is set; until then the form answers "The waitlist isn't open yet."

## Why a waitlist

Self-serve model upload (upload, compile to integer-only code, deploy, register
under ENS) is not built yet. The site presents it as coming soon and collects
interest so we can onboard teams whose models fit the integer-only runtime first.

## Where it sits

- Home page section `#waitlist` (`web/components/Waitlist.jsx`), linked from the
  hero's primary button, the nav, the footer, and the two "coming soon" steps in
  the developer flow (`web/components/BuildFlow.jsx`).
- Fields: email (required), role (optional select), "what model would you deploy"
  (optional, 280 chars). No checkbox; a line under the button explains how the
  email is used and links to `/privacy`.

## API

`POST /api/waitlist` (`web/app/api/waitlist/route.js`, Node runtime, never cached)

Request JSON: `{ email, role?, model?, website? }` (`website` is the honeypot).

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
lower-cases the email, checks shape and length (254), accepts only known role
values, truncates `model` to 280 characters.

## Data model

Database `MONGODB_DB` (default `onchain`).

`waitlist`
```
{
  _id: ObjectId,
  email: string,          // lower-cased, unique index
  role: "app-builder" | "model-author" | "protocol" | "curious" | null,
  model: string | null,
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

## Later

- Export: a small script or Atlas query to export `email, role, model, createdAt`
  for invites.
- Double opt-in confirmation email before inviting (needs an email provider).
- Admin view behind auth to mark `status` as invited/onboarded.
- Deletion requests: delete by email; the privacy page says people can reply to
  any email to be removed.
