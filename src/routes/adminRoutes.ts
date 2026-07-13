import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireRole } from "../middleware/requireRole";
import {
  getStats,
  getVendors,
  verifyVendor
} from "../controllers/adminController";

const router = Router();

// All admin routes are strictly protected
router.use(verifyToken);
router.use(requireRole("admin"));

router.get("/stats", getStats);
router.get("/vendors", getVendors);
router.patch("/vendors/:id/verify", verifyVendor);

export default router;
