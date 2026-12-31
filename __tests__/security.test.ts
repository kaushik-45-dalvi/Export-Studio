import { describe, expect, it, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  checkRateLimit,
  isAllowedOrigin,
  isPayloadTooLarge,
  resetRateLimitBucketsForTest,
} from "@/lib/security/server";
import { safeJsonParse, sanitizeCsvCell } from "@/lib/parsers/utils";
import { signLicenseToken, verifyLicenseToken } from "@/lib/license/verify";
import { MessageThreadMetaSchema } from "@/lib/schemas/export";
import {
  clearSessionZips,
  getSessionZip,
  registerSessionZip,
  removeSessionZip,
} from "@/lib/zip/extract-media";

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

  it("blocks leading-whitespace, pipe DDE, and newline CSV formula injection", () => {
    expect(sanitizeCsvCell("  =SUM(1,1)")).toBe("'  =SUM(1,1)");
    expect(sanitizeCsvCell("\t+cmd|' /C calc'!A0")).toBe("'\t+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("|calc")).toBe("'|calc");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell("normal.user")).toBe("normal.user");
  });

  it("signs and verifies HS256 license tokens and rejects invalid algorithms/tampering", async () => {
    const token = await signLicenseToken("usr_test", "1h", "cus_test");
    const ok = await verifyLicenseToken(token);
    expect(ok.valid).toBe(true);
    expect(ok.payload?.plan).toBe("pro");

    // Unsigned 'none' alg forgery must fail
    const fakeHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const fakeBody = Buffer.from(JSON.stringify({ sub: "attacker", plan: "pro" })).toString("base64url");
    const forged = `${fakeHeader}.${fakeBody}.`;
    expect((await verifyLicenseToken(forged)).valid).toBe(false);
  });

  it("removes individual session ZIP references cleanly on snapshot delete", () => {
    clearSessionZips();
    const f1 = new File([new Uint8Array([1, 2])], "a.zip", { type: "application/zip" });
    const f2 = new File([new Uint8Array([3, 4])], "b.zip", { type: "application/zip" });
    registerSessionZip("imp_1", f1);
    registerSessionZip("imp_2", f2);
    removeSessionZip("imp_1");
    expect(getSessionZip("imp_1")).toBeUndefined();
    expect(getSessionZip("imp_2")).toBe(f2);
    clearSessionZips();
  });

  it("enforces Zod bounds on oversized arrays and participant names", () => {
    const bad = MessageThreadMetaSchema.safeParse({
      participants: Array.from({ length: 600 }, () => ({ name: "x" })),
      messages: [],
    });
    expect(bad.success).toBe(false);

    const longName = MessageThreadMetaSchema.safeParse({
      participants: [{ name: "a".repeat(300) }],
      messages: [],
    });
    expect(longName.success).toBe(false);
  });
});
