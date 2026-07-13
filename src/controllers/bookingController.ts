import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";
import {
  VENDOR_TRANSITIONS,
  CUSTOMER_TRANSITIONS,
  type BookingStatus,
} from "../models/Booking";
import { timeToMinutes, minutesToTime } from "../utils/generateSlots";

// POST /api/bookings — create (customer only)
export async function createBooking(req: Request, res: Response): Promise<void> {
  const customerId = req.user!.id;
  const { serviceId, vendorId, date, startTime, notes } = req.body as {
    serviceId: string;
    vendorId: string;
    date: string;
    startTime: string;
    notes?: string;
  };

  if (date < new Date().toISOString().slice(0, 10)) {
    res.status(400).json({ error: "Cannot book a past date" });
    return;
  }

  if (!ObjectId.isValid(serviceId)) { res.status(400).json({ error: "Invalid service ID" }); return; }
  const service = await collections.services().findOne({ _id: new ObjectId(serviceId), isActive: true });
  if (!service) { res.status(404).json({ error: "Service not found or unavailable" }); return; }

  const startMin = timeToMinutes(startTime);
  const endTime  = minutesToTime(startMin + service.durationMinutes);

  const conflict = await collections.bookings().findOne({
    vendorId,
    date,
    startTime,
    status: { $in: ["pending", "confirmed"] as BookingStatus[] },
  });
  if (conflict) { res.status(409).json({ error: "This time slot is already booked" }); return; }

  const now = new Date();
  const result = await collections.bookings().insertOne({
    _id: new ObjectId(),
    serviceId,
    vendorId,
    customerId,
    date,
    startTime,
    endTime,
    status: "pending",
    notes,
    createdAt: now,
    updatedAt: now,
  });

  res.status(201).json({ _id: result.insertedId });
}

// GET /api/bookings/my — customer's own bookings
export async function getMyBookings(req: Request, res: Response): Promise<void> {
  const customerId = req.user!.id;
  const { status, page = "1", limit = "10" } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = { customerId };
  if (status) filter.status = status;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [bookings, total] = await Promise.all([
    collections.bookings()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .toArray(),
    collections.bookings().countDocuments(filter),
  ]);

  res.json({ bookings, total, page: parseInt(page), limit: parseInt(limit) });
}

// GET /api/bookings/vendor — vendor's incoming bookings
export async function getVendorBookings(req: Request, res: Response): Promise<void> {
  const vendorId = req.user!.id;
  const { status, page = "1", limit = "10" } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = { vendorId };
  if (status) filter.status = status;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [bookings, total] = await Promise.all([
    collections.bookings()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .toArray(),
    collections.bookings().countDocuments(filter),
  ]);

  res.json({ bookings, total, page: parseInt(page), limit: parseInt(limit) });
}

// PATCH /api/bookings/:id/status — vendor updates status (state machine)
export async function updateBookingStatus(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const { status: newStatus } = req.body as { status: BookingStatus };
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid booking ID" }); return; }

  const booking = await collections.bookings().findOne({ _id: new ObjectId(id) });
  if (!booking) { res.status(404).json({ error: "Booking not found" }); return; }

  if (booking.vendorId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden — not your booking" });
    return;
  }

  const allowed = VENDOR_TRANSITIONS[booking.status];
  if (!allowed.includes(newStatus)) {
    res.status(422).json({
      error: `Invalid transition: ${booking.status} → ${newStatus}. Allowed: ${allowed.join(", ") || "none"}`,
    });
    return;
  }

  const updated = await collections.bookings().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status: newStatus, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  res.json(updated);
}

// PATCH /api/bookings/:id/cancel — customer or vendor cancels
export async function cancelBooking(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid booking ID" }); return; }

  const booking = await collections.bookings().findOne({ _id: new ObjectId(id) });
  if (!booking) { res.status(404).json({ error: "Booking not found" }); return; }

  const userId = req.user!.id;
  const role   = req.user!.role;

  if (booking.customerId !== userId && booking.vendorId !== userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const actingRole = booking.customerId === userId ? "customer" : "vendor";
  const transitions = actingRole === "vendor" ? VENDOR_TRANSITIONS : CUSTOMER_TRANSITIONS;
  if (!transitions[booking.status].includes("cancelled")) {
    res.status(422).json({ error: `Cannot cancel a booking with status: ${booking.status}` });
    return;
  }

  const updated = await collections.bookings().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  res.json(updated);
}
