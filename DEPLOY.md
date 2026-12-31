# Deployment Guide — Export Studio

Export Studio is a **local-first** Next.js 14 (App Router) application. All Instagram ZIP parsing, storage (IndexedDB), analytics, and share-card rendering happen entirely inside the user's browser.

## 1. Pre-Deploy Checks (All Passing)
```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit & security test suite (19 tests)
npm run build       # Production Next.js build (18 routes)
```

## 2. Deploy to Vercel (Recommended)
1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project in **Vercel** (`Framework Preset: Next.js`).
3. Build settings (defaults work out of the box):
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `.next`
4. Node.js version: **20 LTS** or **22 LTS**.

## 3. Environment Variables (Optional — Required Only If Enabling Billing)
Set these in Vercel Project Settings → Environment Variables (see `.env.example`):

| Variable | Required? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Recommended | Your production domain (e.g. `https://exportstudio.app`) |
| `LICENSE_JWT_SECRET` | If billing enabled | Random 32+ char secret for signing/verifying license tokens |
| `STRIPE_SECRET_KEY` | If billing enabled | Server-only Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | If billing enabled | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PRICE_MONTHLY` | If billing enabled | Stripe Price ID for monthly plan |
| `STRIPE_PRICE_ANNUAL` | If billing enabled | Stripe Price ID for annual plan |

> **Note:** Without Stripe env vars, the app still works **100% end-to-end** as a free local-first analyzer. The `/api/stripe/*` endpoints fail safely with `503`.

## 4. Security Checklist Before Public Launch
- [ ] HTTPS enforced (automatic on Vercel)
- [ ] Test uploading **both** a real Instagram JSON export and an HTML export
- [ ] Verify in browser DevTools → Network tab that **0 bytes** of user data are sent during import
- [ ] For multi-region/serverless rate limiting, swap the in-memory limiter in `lib/security/server.ts` for **Upstash Redis**
- [ ] Plan a major upgrade branch to `next@16` + `zod@4` to resolve upstream `npm audit` advisories
- [ ] Have Terms & Privacy Policy reviewed if you monetize or use Instagram-like branding
