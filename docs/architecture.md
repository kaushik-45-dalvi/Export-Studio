# Architecture & Threat Model

Export Studio is a **local-first static web application** designed so a skeptical engineer can verify every privacy claim in DevTools in under 60 seconds.

## Trust Boundaries & Data Flow

```mermaid
flowchart LR
  subgraph Browser["User Browser (Zero-Upload Trust Boundary)"]
    ZIP["Official IG JSON ZIP (<= 2 GB)"] --> Worker["Web Worker (parse.worker.ts)"]
    Worker --> Engine["parse-archive.ts\nmagic bytes + path/ratio/budget guards"]
    Engine --> Zod["Zod schemas (lib/schemas/export.ts)\nbounded arrays + unknown keys ignored"]
    Zod --> DB["IndexedDB via Dexie\n(counts & own metadata only)"]
    DB --> Insights["Pure Engines\narchetypes · roasts · throwback · compare"]
    Insights --> Cards["Canvas / html-to-image\nEXIF stripped · 0 third-party handles"]
  end

  subgraph P2P["Optional Group Wrapped (2-6 peers)"]
    RTDB["Firebase RTDB\n(SDP/ICE + meta only, rules enforced)"]
    DC["WebRTC DTLS DataChannel\n(.strict() Zod, <= 4 KB, 9 numeric fields)"]
  end

  Insights -. "consent preview required" .-> DC
  Browser -. "SDP/ICE only (never stats)" .-> RTDB
```

## Key Engineering Decisions
1. **Pure testable parser core (`lib/zip/parse-archive.ts`)**: Decoupled from Web Worker globals so both the browser worker and Vitest adversarial suites execute the exact same parsing and budget logic.
2. **Defense-in-depth ZIP ingestion**:
   - Rejects non-ZIP magic bytes before unzipping.
   - Iterative URL-decoding (up to 3 rounds) rejects `%252e%252e%252f`, UNC, drive-letter, absolute, control-char, and > 1024-char entry paths.
   - Enforces entry count (`200,000`), single JSON entry (`50 MB`), compression ratio (`200:1`), spoofed `compressedSize === 0` rejection, **post-decompression `byteLength` check**, `200 MB` total JSON RAM budget, `60 s` worker parse timeout, and `65 s` main-thread watchdog.
   - Media extraction validates magic bytes (JPEG, full 8-byte PNG, GIF87a/89a, WebP, allowlisted MP4 brands) and never renders SVG/HTML bytes from untrusted archives.
3. **Message privacy invariant**: `MessageThreadMetaSchema` uses `.strip()` and retains only `timestamp_ms` and participant names (excluded on owner detection). DM text and comment text are dropped before leaving the parser.
4. **Deterministic pure engines**: Archetypes (`lib/archetypes.ts`), FNV-1a seeded roasts (`lib/roasts.ts`), daily streaks, throwback timelines (`lib/throwback.ts`), and group insights (`lib/group/schema.ts`) have zero side effects, zero AI calls, and identical outputs across peer orders.
5. **Static hosting security trade-off**: Deployed via `output: "export"` + `trailingSlash: true` on Firebase Hosting. Server-only API routes (`app/api/*`) and `middleware.ts` are excluded from the static bundle by `scripts/build-firebase.mjs` and restored in `finally {}` for optional Node/Vercel deployments.

## Threat Model Summary

| Threat | Mitigation | Verification |
| --- | --- | --- |
| Zip bomb / DoS (forged headers) | Ratio cap (200:1), zero-compressed check, post-decompression `byteLength` cap, worker watchdog | `__tests__/zip-security.test.ts` |
| Path traversal (incl. double-encoded) | Iterative `decodeURIComponent` + segment/drive/UNC/control checks | `__tests__/zip-security.test.ts` |
| XSS via captions / usernames / URLs | Plain-text React rendering, zero `dangerouslySetInnerHTML`, `isSafeInstagramUrl()` allowlist, strict CSP | Code scan + `__tests__/zip-security.test.ts` |
| CSV formula / DDE injection | `sanitizeCsvCell()` neutralizes leading whitespace + `= + - @ |`, `\t`, `\r`, `\n` | `__tests__/security.test.ts` |
| Prototype pollution | `safeJsonParse()` reviver strips `__proto__`, `constructor`, `prototype` | `__tests__/security.test.ts` |
| Malicious Group P2P payload | `.strict()` Zod union, 4 KB wire cap, `< >` banned in `displayName`, signaling isolated from stats | `__tests__/viral-features.test.ts` + `e2e/viral-features.spec.ts` |
| EXIF / GPS leakage on throwbacks | Canvas re-encode to PNG (`stripImageExifToCleanPng`) + Blur-faces consent banner | `lib/throwback.ts` |
| Silent data exfiltration | Zero upload endpoints; automated Playwright test asserts no request body contains imported data | `e2e/viral-features.spec.ts` |
| Residual risks (transparent) | `next@14.2.35` & `zod@3.x` advisories require major upgrades (SSR runtime not deployed on static Hosting; Zod arrays bounded with `.max()`); static CSP uses `'unsafe-inline'` for Next hydration; external Umami/GA4 scripts run in page context; shared browser profiles/extensions can inspect IndexedDB. | `npm audit`, [privacy-notes.md](privacy-notes.md) |

## Verification Suite
- **Static analysis**: `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint (`next/core-web-vitals`, `no-console` error).
- **Unit & security**: Vitest (57 tests across 7 suites).
- **End-to-end**: Playwright Chromium across 3 isolated browser contexts testing real WebRTC DTLS data channels, locked-room enforcement, keyboard navigation, axe-core accessibility audits, and network-body exfiltration checks.
