import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";
import {
  checkRateLimit,
  isAllowedOrigin,
  isPayloadTooLarge,
  rateLimitExceededResponse,
} from "@/lib/security/server";

const CheckoutRequestSchema = z.object({
  plan: z.enum(["monthly", "annual"]).default("monthly"),
});

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const limit = checkRateLimit(req, "stripe-checkout", 10, 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  if (isPayloadTooLarge(req, 4 * 1024)) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || secretKey.includes("replace_me")) {
    return NextResponse.json(
      {
        message:
          "Stripe keys are not configured yet. Add STRIPE_SECRET_KEY and price IDs in .env.local to enable live Checkout.",
      },
      { status: 503 }
    );
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CheckoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan selection." }, { status: 400 });
  }

  const priceId =
    parsed.data.plan === "annual"
      ? process.env.STRIPE_PRICE_ANNUAL
      : process.env.STRIPE_PRICE_MONTHLY;

  if (!priceId) {
    return NextResponse.json(
      { error: "Requested Stripe price ID is not configured." },
      { status: 503 }
    );
  }

  try {
    const stripe = new Stripe(secretKey);
    const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    if (process.env.NODE_ENV === "production" && !origin.startsWith("https://")) {
      return NextResponse.json({ error: "Insecure app origin configuration." }, { status: 500 });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/app/import?pro=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/app/import?cancelled=true`,
    });

    if (!session.url || !session.url.startsWith("https://checkout.stripe.com/")) {
      return NextResponse.json(
        { error: "Received unexpected checkout destination." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { url: session.url },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create checkout session right now." },
      { status: 502 }
    );
  }
}
