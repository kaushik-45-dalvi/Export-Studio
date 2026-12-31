import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
  checkRateLimit,
  isPayloadTooLarge,
  rateLimitExceededResponse,
} from "@/lib/security/server";

/**
 * SEC-PAY-02: Verifies Stripe webhook signatures on the raw request body
 * with rate limiting and strict payload-size bounds.
 */
export async function POST(req: NextRequest) {
  const limit = checkRateLimit(req, "stripe-webhook", 120, 60_000);
  if (!limit.allowed) {
    return rateLimitExceededResponse(limit.retryAfterSec);
  }

  if (isPayloadTooLarge(req, 256 * 1024)) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secretKey || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook secrets are not configured." },
      { status: 503 }
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await req.text();
  if (rawBody.length > 256 * 1024) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const stripe = new Stripe(secretKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      // Hook billing record persistence (customer ID, plan status only — never user export data)
      break;
    default:
      break;
  }

  return NextResponse.json(
    { received: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
