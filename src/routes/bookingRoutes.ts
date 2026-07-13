import { Router } from "express";
import { verifyToken } from "../middleware/verifyToken";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { createBookingSchema, updateBookingStatusSchema } from "../schemas/booking.schema";
import {
  createBooking,
  getMyBookings,
  getVendorBookings,
  updateBookingStatus,
  cancelBooking,
} from "../controllers/bookingController";

const router = Router();

// All booking routes are protected
router.post(
  "/",
  verifyToken,
  requireRole("customer"),
  validate(createBookingSchema.shape.body),
  createBooking
);

router.get("/my",     verifyToken, requireRole("customer"), getMyBookings);
router.get("/vendor", verifyToken, requireRole("vendor"),   getVendorBookings);

router.patch(
  "/:id/status",
  verifyToken,
  requireRole("vendor"),
  validate(updateBookingStatusSchema.shape.body),
  updateBookingStatus
);

router.patch("/:id/cancel", verifyToken, cancelBooking);

export default router;
