import { NextRequest, NextResponse } from "next/server";

/**
 * Lightweight, zero-dependency server security helpers:
 * - Sliding-window rate limiting per client IP + route bucket (prevents DoS/brute force)
 * - Bounded map eviction so attackers cannot exhaust server memory
 * - Origin/CSRF check for browser-initiated POST requests
 * - Body size cap guard (prevents oversized payload attacks)
 */

interface RateEntry {
  timestamps: number[];
}

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, RateEntry>();

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local";
}

export function checkRateLimit(
  req: NextRequest,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): { allowed: true; remaining: number } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  const key = `${bucketName}:${getClientIp(req)}`;

  // Bounded eviction to prevent memory exhaustion under distributed floods
  if (buckets.size >= MAX_BUCKETS && !buckets.has(key)) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }

  const entry = buckets.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  const fresh = entry.timestamps.filter((t) => t > cutoff);

  if (fresh.length >= maxRequests) {
    const oldest = fresh[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, { timestamps: fresh });
    return { allowed: false, retryAfterSec };
  }

  fresh.push(now);
  buckets.set(key, { timestamps: fresh });
  return { allowed: true, remaining: Math.max(0, maxRequests - fresh.length) };
}

export function rateLimitExceededResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again shortly." },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}

/**
 * Verifies Content-Length does not exceed a safe upper bound before reading body.
 */
export function isPayloadTooLarge(req: NextRequest, maxBytes: number): boolean {
  const lenHeader = req.headers.get("content-length");
  if (!lenHeader) return false;
  const parsed = Number(lenHeader);
  return Number.isFinite(parsed) && parsed > maxBytes;
}

/**
 * Same-origin CSRF check for non-webhook browser POST endpoints.
 * Allows requests with no Origin header (e.g., server-to-server/curl tests).
 */
export function isAllowedOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
}
