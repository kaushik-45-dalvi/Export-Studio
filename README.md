# Export Studio

Local-first, privacy-preserving Instagram data export analyzer built with **Next.js 14 (App Router)**, **TypeScript**, and **Tailwind CSS**.

Your official Instagram JSON ZIP is parsed inside a Web Worker and stored strictly in IndexedDB on your own device — zero uploads, zero logins, zero message text read.

## Flagship Viral Features
- **Mystery Reveal Wrapped (`/app/wrapped`)**: 8-step (plus optional First Post Throwback) reveal sequence with `prefers-reduced-motion`, screen-reader announcements, **Show all at once**, deterministic **12-archetype engine** (`lib/archetypes.ts`, rarity based on built-in thresholds), **44-template seeded Roast Card** (`lib/roasts.ts`) with **Soften it** toggle, and `9:16` / `1:1` PNG exports.
- **Group Wrapped over P2P (`/app/group`)**: 2–6 friends connect via DTLS-encrypted WebRTC data channels using Firebase Realtime Database strictly for SDP/ICE signaling (never stats). Includes 12-char room codes, 30-minute expiry, host **Lock Room**, explicit **Consent Preview**, strict `.strict()` Zod wire validation, live per-peer state, chemistry labels, playful awards, and PNG export.
- **First Post Throwback (`/app/memories`)**: Earliest post, reel, and story options, `"X years Y months ago"`, mini timeline (first post, first year count, milestone, latest post), caption/username hide toggles, **"Blur faces"** reminder, canvas **EXIF/GPS stripping**, and graceful fallback when media bytes are missing.

See [docs/privacy-notes.md](docs/privacy-notes.md) for exact data-handling details and [docs/architecture.md](docs/architecture.md) for the trust-boundary diagram and threat model.

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000/app/import` and upload your Instagram JSON export ZIP (or click a **Load Sample** button to test immediately).

### Optional: Enable Live Group Wrapped Signaling (Firebase RTDB)
1. Enable **Realtime Database** in your Firebase project.
2. Set `NEXT_PUBLIC_FIREBASE_DATABASE_URL` in `.env.local` (for example `https://export-studio-default-rtdb.firebaseio.com`).
3. Deploy the strict security rules in `database.rules.json`:
   ```bash
   firebase deploy --only database
   ```
4. *(Recommended for production)* Enable **Firebase App Check** (reCAPTCHA Enterprise/v3) on Realtime Database to rate-limit join requests per IP/device at the signaling edge.

### Optional: TURN Relay (Node / Vercel deploys)
`app/api/turn/route.ts` issues short-lived (5-minute) RFC-5766 HMAC-SHA1 TURN credentials for restrictive NAT/mobile networks:
```env
TURN_URLS=turns:turn.example.com:5349?transport=tcp
TURN_SECRET=your-random-secret-at-least-16-chars
```
When unset (or on static Firebase Spark Hosting), Group Wrapped falls back cleanly to STUN (`stun.l.google.com:19302`).

## Scripts & Tests

```bash
npm run typecheck         # TypeScript strict check
npm test                  # Vitest unit & security suite
npm run test:e2e          # Playwright E2E, WebRTC Group, network-privacy & axe tests
npm run build:firebase    # Static export into out/ for Firebase Hosting
firebase deploy --only hosting
```

## Disclaimer
Export Studio is not affiliated with, endorsed by, or sponsored by Instagram or Meta.
