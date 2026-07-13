import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

/**
 * Generic Zod validation middleware.
 * Validates req.body against `schema` and assigns sanitized data back.
 *
 * Usage in routes:
 *   router.post('/services', verifyToken, requireRole('vendor'), validate(bodySchema), controller)
 */
export const validate =
  (schema: z.ZodTypeAny) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: "Validation failed",
        details: result.error.issues.map((e) => ({
          path: e.path.join("."),
          message: e.message,
        })),
      });
      return;
    }
    req.body = result.data; // assign sanitized/coerced data
    next();
  };
