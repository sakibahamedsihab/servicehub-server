import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { createVendorProfileSchema, updateVendorProfileSchema } from "../schemas/vendorProfile.schema";
import {
  listVendors,
  getVendor,
  createVendorProfile,
  updateVendorProfile,
} from "../controllers/vendorController";
import {
  getAvailability,
  setAvailability,
} from "../controllers/availabilityController";
import { setAvailabilitySchema } from "../schemas/availability.schema";

const router = Router();

// Public
router.get("/",    listVendors);
router.get("/:id", getVendor);

// Vendor-only
router.post(
  "/profile",
  verifyToken,
  requireRole("vendor"),
  validate(createVendorProfileSchema.shape.body),
  createVendorProfile
);

router.put(
  "/profile",
  verifyToken,
  requireRole("vendor"),
  validate(updateVendorProfileSchema.shape.body),
  updateVendorProfile
);

router.get("/:vendorId/availability", getAvailability);

router.put(
  "/:vendorId/availability",
  verifyToken,
  requireRole("vendor"),
  validate(setAvailabilitySchema.shape.body),
  setAvailability
);

export default router;
