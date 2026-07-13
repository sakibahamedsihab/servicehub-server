import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Request, Response, NextFunction } from "express";

if (!process.env.BETTER_AUTH_URL) {
  throw new Error("BETTER_AUTH_URL is not defined in environment variables");
}

// Fetch the public key set from Better Auth's JWKS endpoint (cached + auto-refreshed by jose)
const JWKS = createRemoteJWKSet(
  new URL(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`)
);

export async function verifyToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid Authorization header" });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const { payload } = await jwtVerify(token, JWKS);

    // Better Auth jwt plugin puts user id in `sub`, role comes from the admin plugin
    req.user = {
      id: payload.sub as string,
      // role may be top-level or nested inside payload.user
      role:
        (payload.role as string) ??
        ((payload.user as Record<string, unknown>)?.role as string) ??
        "user",
      email:
        (payload.email as string) ??
        ((payload.user as Record<string, unknown>)?.email as string),
    };

    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
