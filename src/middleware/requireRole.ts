import type { Request, Response, NextFunction } from "express";

/**
 * Role-based access control middleware.
 *
 * Usage:
 *   router.get('/admin/stats', verifyToken, requireRole('admin'), handler)
 *   router.post('/services',   verifyToken, requireRole('vendor', 'admin'), handler)
 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized — no user on request" });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden — requires role: ${roles.join(" | ")}`,
      });
      return;
    }

    next();
  };
}
