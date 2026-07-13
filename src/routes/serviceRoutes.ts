import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { createServiceSchema, updateServiceSchema } from "../schemas/service.schema";
import { setAvailabilitySchema } from "../schemas/availability.schema";
import {
  listServices,
  getService,
  createService,
  updateService,
  deleteService,
  getServiceSlots,
} from "../controllers/serviceController";
import {
  getAvailability,
  setAvailability,
} from "../controllers/availabilityController";
import { getServiceReviews } from "../controllers/reviewController";

const router = Router();

// ── Public ─────────────────────────────────────────────────────
router.get("/",                    listServices);
router.get("/:id",                 getService);
router.get("/:id/slots",           getServiceSlots);
router.get("/:id/reviews",         getServiceReviews);

// ── Vendor-only writes ──────────────────────────────────────────
router.post(
  "/",
  verifyToken,
  requireRole("vendor"),
  validate(createServiceSchema.shape.body),
  createService
);

router.put(
  "/:id",
  verifyToken,
  requireRole("vendor"),
  validate(updateServiceSchema.shape.body),
  updateService
);

router.delete(
  "/:id",
  verifyToken,
  requireRole("vendor"),
  deleteService
);

// ── Availability (nested under vendor, exposed here for convenience) ─
router.get(
  "/:vendorId/availability",
  getAvailability
);

router.post(
  "/:vendorId/availability",
  verifyToken,
  requireRole("vendor"),
  validate(setAvailabilitySchema.shape.body),
  setAvailability
);

export default router;
