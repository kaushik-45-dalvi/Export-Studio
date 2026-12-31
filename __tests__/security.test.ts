import { describe, expect, it, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  checkRateLimit,
  isAllowedOrigin,
  isPayloadTooLarge,
  resetRateLimitBucketsForTest,
} from "@/lib/security/server";
import { safeJsonParse } from "@/lib/parsers/utils";

describe("Security defenses", () => {
  beforeEach(() => {
    resetRateLimitBucketsForTest();
  });

  it("blocks brute-force / flood requests with rate limiting", () => {
    const req = new NextRequest("http://localhost:3001/api/license/verify", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.10" },
    });

    expect(checkRateLimit(req, "test", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(req, "test", 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(req, "test", 2, 60_000);
    expect(blocked.allowed).toBe(false);

    // Different client IP is isolated and unaffected
    const otherUser = new NextRequest("http://localhost:3001/api/license/verify", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.20" },
    });
    expect(checkRateLimit(otherUser, "test", 2, 60_000).allowed).toBe(true);
  });

  it("rejects cross-origin CSRF POST requests", () => {
    const evilReq = new NextRequest("http://localhost:3001/api/stripe/checkout", {
      method: "POST",
      headers: {
        host: "exportstudio.com",
        origin: "https://evil-attacker.example",
      },
    });
    expect(isAllowedOrigin(evilReq)).toBe(false);

    const safeReq = new NextRequest("http://localhost:3001/api/stripe/checkout", {
      method: "POST",
      headers: {
        host: "exportstudio.com",
        origin: "https://exportstudio.com",
      },
    });
    expect(isAllowedOrigin(safeReq)).toBe(true);
  });

  it("rejects oversized payloads", () => {
    const bigReq = new NextRequest("http://localhost:3001/api/license/verify", {
      method: "POST",
      headers: { "content-length": String(1024 * 1024) },
    });
    expect(isPayloadTooLarge(bigReq, 8 * 1024)).toBe(true);

    const smallReq = new NextRequest("http://localhost:3001/api/license/verify", {
      method: "POST",
      headers: { "content-length": "120" },
    });
    expect(isPayloadTooLarge(smallReq, 8 * 1024)).toBe(false);
  });

  it("strips prototype-pollution keys during JSON parsing", () => {
    const parsed = safeJsonParse(
      '{"safe": 1, "__proto__": {"polluted": true}, "constructor": {"x": 1}, "prototype": {"y": 2}}'
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const obj = parsed.data as Record<string, unknown>;
      expect(obj.safe).toBe(1);
      expect(Object.prototype.hasOwnProperty.call(obj, "__proto__")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(obj, "constructor")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(obj, "prototype")).toBe(false);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    }
  });
});
