import { SignJWT, jwtVerify } from "jose";

export interface LicensePayload {
  sub: string;
  plan: "pro";
  customerId?: string;
  exp?: number;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.LICENSE_JWT_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("LICENSE_JWT_SECRET must be set to at least 32 characters in production.");
    }
    return new TextEncoder().encode("dev-only-export-studio-secret-change-in-production-32chars");
  }
  return new TextEncoder().encode(secret);
}

export async function signLicenseToken(
  subject: string,
  expiresIn = "30d",
  customerId?: string
): Promise<string> {
  return new SignJWT({
    plan: "pro",
    ...(customerId ? { customerId } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey());
}

export async function verifyLicenseToken(token: string): Promise<{
  valid: boolean;
  payload?: LicensePayload;
  error?: string;
}> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (payload.plan !== "pro") {
      return { valid: false, error: "Invalid plan claim" };
    }
    return {
      valid: true,
      payload: {
        sub: String(payload.sub ?? ""),
        plan: "pro",
        customerId: typeof payload.customerId === "string" ? payload.customerId : undefined,
        exp: payload.exp,
      },
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid or expired license token",
    };
  }
}
