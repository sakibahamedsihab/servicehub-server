// Extends Express's Request type so req.user is available after verifyToken middleware
import "express";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: string;
        email?: string;
      };
    }
  }
}
