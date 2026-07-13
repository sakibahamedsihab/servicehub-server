import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { createReviewSchema } from "../schemas/review.schema";
import { createReview } from "../controllers/reviewController";

const router = Router();

router.post(
  "/",
  verifyToken,
  requireRole("customer"),
  validate(createReviewSchema.shape.body),
  createReview
);

export default router;
