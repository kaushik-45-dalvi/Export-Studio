import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  isAllowedOrigin,
  rateLimitExceededResponse,
} from "@/lib/security/server";

/**
 * Short-lived TURN credential issuer (RFC-5766 / coturn HMAC-SHA1 format).
 * Strictly rate-limited, same-origin guarded, and never caches credentials.
 * Falls back cleanly to 503 when TURN_URLS / TURN_SECRET are not configured.
 */
export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const limit = checkRateLimit(req, "turn-creds", 15, 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  const turnUrlsRaw = process.env.TURN_URLS;
  const turnSecret = process.env.TURN_SECRET;
  const stunUrls = ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"];

  if (!turnUrlsRaw || !turnSecret || turnSecret.length < 16) {
    return NextResponse.json(
      {
        iceServers: [{ urls: stunUrls }],
        turnConfigured: false,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const urls = turnUrlsRaw
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^(turns?|stuns?):/i.test(u));

  const ttlSec = 300; // 5 minutes
  const expiry = Math.floor(Date.now() / 1000) + ttlSec;
  const username = `${expiry}:${crypto.randomBytes(8).toString("hex")}`;
  const credential = crypto
    .createHmac("sha1", turnSecret)
    .update(username)
    .digest("base64");

  return NextResponse.json(
    {
      iceServers: [
        { urls: stunUrls },
        ...(urls.length > 0 ? [{ urls, username, credential }] : []),
      ],
      ttlSec,
      turnConfigured: urls.length > 0,
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-RateLimit-Remaining": String(limit.remaining),
      },
    }
  );
}
