# Wanderlust: security audit and load test

Date: 26 Nov 2026. Scope: this repository (`main` @ 011190d) plus the live site at
https://major-project-wanderlust-sbyb.onrender.com (headers and load only; no login was attempted there).

## Vulnerabilities found and fixed

| # | Severity | Issue (before) | Fix |
|---|----------|----------------|-----|
| 1 | Critical | 15 vulnerable npm packages (2 critical, 9 high), including `proxy-addr` IP spoofing, `path-to-regexp` ReDoS, `qs` DoS and a `cloudinary@1` argument-injection flaw | Upgraded everything; replaced `multer-storage-cloudinary` (which pinned `cloudinary@1`) with direct `cloudinary@2` uploads. `npm audit`: **0 vulnerabilities** |
| 2 | High | No CSRF protection on any form (create/edit/delete listings, reviews, logout) | Session-bound synchronizer token on every POST/PUT/DELETE (`utils/csrf.js`) plus `SameSite=Lax` cookie |
| 3 | High | No brute-force protection on login | Per-IP rate limits (login 10 per 15 min, signup, reset, account changes, posting) and a per-account lockout after 5 failures for 15 min |
| 4 | High | Weak password hashing (PBKDF2-SHA256, 25k iterations) and no password rules ("1234" allowed) | bcrypt (cost 12). Old hashes are verified once and migrated on next login. Policy: 10+ chars, upper, lower, number, symbol, not a common password (incl. "Password123!" style), not containing username/email |
| 5 | High | No security headers; `X-Powered-By: Express` exposed | Helmet with a strict Content-Security-Policy (no inline scripts), HSTS, frame-ancestors none, nosniff, Referrer-Policy, Permissions-Policy |
| 6 | Medium | Session cookie without `Secure`/`SameSite`; session created for every anonymous visitor | `Secure` (prod), `SameSite=Lax`, `HttpOnly`, renamed cookie, `saveUninitialized:false`; anonymous browsing sets no cookie |
| 7 | Medium | Logout over GET (any site could log users out) | Logout is POST + CSRF |
| 8 | Medium | Changing a password didn't end other sessions | Sessions carry a token version; password change/reset signs out every other device |
| 9 | Medium | Uploads trusted the file extension/MIME header and had no size limit | 5 MB limit, magic-byte check (PNG/JPEG/WebP) **before** anything is sent to Cloudinary; old images are deleted from Cloudinary on replace/delete |
| 10 | Medium | NoSQL operator injection possible through `extended` body parsing (`username[$ne]=`) | Request sanitizer strips `$`/`.` keys; login rejects non-string input |
| 11 | Low | Invalid ObjectIds crashed with a 500 and leaked Mongoose error text | ObjectId validation (404) and generic messages for 5xx errors |
| 12 | Low | Review/listing ownership checks crashed if an author was missing | Null-safe ownership checks |
| 13 | Low | Review `createdAt` default was evaluated once at server start | `default: Date.now` |
| 14 | Low | Hard-coded port 8080 | `process.env.PORT` |

New features built with the same care:
- **Forgot password**: random 256-bit token, only its SHA-256 is stored, 30-minute expiry, single use. The response is identical for unknown emails (no account enumeration), the email is sent in the background so timing doesn't leak either, and links are built from `APP_URL`, never the Host header.
- **Profile**: photo upload (face-cropped 400×400), email change and password change, both requiring the current password, with a security notice emailed to the account.

## Verification

`tests/smoke.js` drives the real HTTP endpoints. **58 / 58 checks pass**, including CSRF rejection, NoSQL injection, account lockout, legacy-hash migration, reset-token single use, session invalidation, XSS escaping, ownership checks and open-redirect safety.

```
npm run dev:memory                                  # app + throwaway in-memory MongoDB
node tests/smoke.js http://localhost:8080 <server-log-file>
```

## Load test

Tool: `autocannon` via `npm run loadtest -- <url> <path> <stages> <seconds>`. Each connection fires its next
request as soon as the previous one returns, so **one connection is far heavier than one real visitor**
(a real visitor loads roughly one page every 10–30 seconds).

### Live site on Render (current deployed code, free instance), `GET /listings`

| Concurrent connections | Req/s | Median | p99 | Errors |
|---:|---:|---:|---:|---:|
| 5 | 5 | 0.87 s | 3.6 s | 0 |
| 10 | 7 | 1.3 s | 3.6 s | 0 |
| 25 | 7 | 2.6 s | 7.2 s | 0 |
| 50 | 8 | 2.7 s | 12.8 s | 0 |

- Cold start after idling: **23 s** for the first request (Render free instances sleep after 15 min).
- Ceiling ≈ **7–8 page loads per second**. The app never errored; requests queued instead.
- In practice that's about **50–100 people browsing at the same time** before pages take more than 2–3 s.
  The limit is the free instance's fractional CPU, not the code.

### New code, local (one Node process, Windows laptop, in-memory DB), `GET /listings`

| Concurrent connections | Req/s | Median | p99 | Errors |
|---:|---:|---:|---:|---:|
| 10 | 255 | 37 ms | 73 ms | 0 |
| 50 | 320 | 153 ms | 211 ms | 0 |
| 100 | 318 | 310 ms | 354 ms | 0 |
| 250 | 307 | 823 ms | 8.8 s | 180 timeouts |
| 500 | 287 | 1.7 s | 13.8 s | 2,285 timeouts |

A listing page with reviews (`/listings/:id`) at 100 connections: 300 req/s, p99 457 ms, 0 errors.
On one CPU core the new code handles roughly **3,000+ simultaneously browsing users**. Per-request work was also
reduced: the listings query now paginates (24 per page), selects only needed fields and uses `lean()`,
and responses are gzip-compressed.

### To raise capacity on Render
1. Move off the free instance (removes the 23 s cold start; a paid instance has a full CPU).
2. Add instances (sessions are already in MongoDB, so instances are interchangeable). Note that the
   in-memory rate limiter then counts per instance; switch it to a shared store if that matters.
3. Upgrade the Atlas tier if DB latency becomes the bottleneck.

## Remaining recommendations
- **Email on Render free plan:** Render blocks outbound SMTP (ports 25/465/587) on free instances, so Gmail SMTP cannot work there. Set `BREVO_API_KEY` and `EMAIL_FROM` (a Brevo-verified sender); the app then sends over HTTPS. Startup logs show the active transport (`[mailer] transport: ...`) and every send logs `Sent` or `FAILED` with the reason.
- Rotate `SECRET` to a random value of 32+ characters (the current one is 16).
- Rotate the Gmail account password, since it was shared in plain text.
