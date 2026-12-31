import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyLicenseToken } from "@/lib/license/verify";
import {
  checkRateLimit,
  isAllowedOrigin,
  isPayloadTooLarge,
  rateLimitExceededResponse,
} from "@/lib/security/server";

const VerifySchema = z.object({
  token: z.string().min(10).max(4096),
});

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ valid: false, error: "Forbidden origin." }, { status: 403 });
  }

  const limit = checkRateLimit(req, "license-verify", 20, 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  if (isPayloadTooLarge(req, 8 * 1024)) {
    return NextResponse.json({ valid: false, error: "Payload too large." }, { status: 413 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ valid: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ valid: false, error: "Missing or invalid license token." }, { status: 400 });
  }

  const result = await verifyLicenseToken(parsed.data.token);
  if (!result.valid) {
    return NextResponse.json({ valid: false, error: "Invalid or expired license token." }, { status: 401 });
  }

  return NextResponse.json(
    { valid: true, payload: result.payload },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Remaining": String(limit.remaining),
      },
    }
  );
}

