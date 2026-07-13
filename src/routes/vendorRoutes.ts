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

export default router;
