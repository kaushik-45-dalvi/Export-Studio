# Privacy Notes — Viral Features (Mystery Reveal, Group Wrapped, First Post Throwback)

Export Studio is built so your Instagram ZIP, parsed records, usernames, captions, and media stay strictly on your own device.

## Feature 1: Mystery Reveal Wrapped (Archetype & Roast Card)
- **Stored locally (IndexedDB):** Reuses the existing `imports`, `followers`, `following`, `media`, and `stats_cache` tables created during ZIP import. No extra tables or cloud storage are used.
- **Sent over the network:** **Nothing.** Archetypes (`lib/archetypes.ts`), daily streaks, top caption emoji, and seeded roast lines (`lib/roasts.ts`) are computed deterministically in your browser with zero AI or third-party API calls.
- **Exported PNG cards (9:16 & 1:1):** Contain your chosen archetype, three headline stats, roast (or softened) lines, and optional handle (hidden by default). Never contain third-party usernames, photos, or message text.
- **Rarity label:** Displays `Common / Uncommon / Rare` using fixed built-in thresholds in code — never fabricated global percentages.

## Feature 2: Group Wrapped over P2P
- **Stored locally:** Reuses your local Dexie snapshot to compute the 9 allowed aggregate fields. Peer stats received during a room session live **in React/JS memory only** and are wiped immediately when a peer leaves, disconnects, or when you close/leave the room.
- **Sent to signaling server (Firebase Realtime Database):** Only anonymous room metadata (`hostId`, `createdAt`, `expiresAt`, `locked`, `maxParticipants: 6`), ephemeral `peerId` timestamps, and WebRTC `offer` / `answer` / `ice` envelopes (capped at 8 KB each). Firebase Security Rules (`database.rules.json`) explicitly reject unexpected keys, cap rooms at 30 minutes, prevent listing `/rooms`, and block joins after lock. **Stats are never written to Firebase.**
- **Sent over `/api/turn` (optional, Node/Vercel deploys only):** Empty POST body; returns STUN + short-lived (5 min) HMAC TURN credentials when `TURN_URLS` / `TURN_SECRET` are configured. Rate limited at 15 req/min per IP.
- **Sent over WebRTC DTLS DataChannel (peer-to-peer):** Strictly validated by `GroupMemberStatsSchema` (`.strict()` Zod, max 4 KB) on both send and receive:
  1. `displayName` (free text, max 20 chars, unrelated to Instagram handle)
  2. `emoji` (avatar emoji)
  3. `totalPosts` (integer)
  4. `postsByMonth` (12 integers)
  5. `postsByWeekday` (7 integers)
  6. `postsByHour` (24 integers)
  7. `longestStreakDays` (integer)
  8. `topEmoji` (single emoji from own captions or `""`)
  9. `archetypeId` (enum ID)
- **Exported Group Card PNG:** Display names, emoji avatars, group totals, awards, and chemistry labels only — never Instagram handles.
- **Room logging:** No room contents, SDP payloads, or stats are logged to console or servers.

## Feature 3: First Post Throwback
- **Stored locally:** Reuses existing `media` metadata in IndexedDB and reads raw image bytes on demand from the active session ZIP (`lib/zip/extract-media.ts`). Media bytes are not persisted across reloads.
- **Sent over the network:** **Nothing.**
- **Privacy protections:**
  - Toggle to hide caption (`Hide Caption`).
  - Toggle to hide username (`Username Hidden` by default).
  - Prominent **"Blur faces"** consent reminder before sharing photos that may include other people.
  - Raw images are redrawn onto an offscreen `<canvas>` and re-encoded as PNG (`stripImageExifToCleanPng`), removing EXIF, GPS location, camera model, and XMP metadata.
  - If media bytes are unavailable in the current session ZIP, the card gracefully falls back to caption and date only.

## Message Content Rule (Unchanged)
Direct Message text is **never** parsed, displayed, stored, or transmitted anywhere across any feature. Message counts only are retained.

## Intentional Simplifications & Why
1. **Firebase RTDB REST polling (`900ms`) instead of persistent RTDB WebSocket SDK:** Avoids adding the heavy `firebase/database` runtime bundle to static pages, keeps CSP narrow (`https://*.firebaseio.com` / `https://*.firebasedatabase.app`), and makes peer signaling cleanly testable in isolated Playwright browser contexts. Still enforces `database.rules.json` rules, 30-minute expiry, lock state, and zero stats in signaling.
2. **TURN server fallback on static Firebase Hosting:** Firebase's free Spark Hosting tier does not run serverless functions. `app/api/turn/route.ts` is implemented with rate limiting and HMAC-SHA1 short-lived credentials for Node/Vercel deployments; static Firebase Hosting falls back cleanly to STUN (`stun.l.google.com:19302`) unless you point `fetchIceServers` at a separate serverless TURN issuer.
3. **Rule-based room cap & IP rate limiting:** Firebase RTDB rules natively enforce regex room codes, expiry, locked state, participant/signal schemas, and payload sizes, while per-IP join rate limiting on a serverless endpoint requires Firebase App Check or a backend proxy (documented in `README.md`).
4. **Static CSP `'unsafe-inline'`:** Required by Next.js static export inline hydration scripts; mitigated by zero `dangerouslySetInnerHTML`, strict Zod validation, plain-text React rendering, and `upgrade-insecure-requests`.
