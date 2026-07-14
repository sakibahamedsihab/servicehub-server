import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";
import {
  VENDOR_TRANSITIONS,
  CUSTOMER_TRANSITIONS,
  type BookingStatus,
} from "../models/Booking";
import { timeToMinutes, minutesToTime } from "../utils/generateSlots";

function getLocalYYYYMMDD(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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

  if (vendorId === customerId) {
    res.status(403).json({ error: "Vendors cannot book their own services" });
    return;
  }

  const todayStr = getLocalYYYYMMDD(new Date());
  if (date < todayStr) {
    res.status(400).json({ error: "Cannot book a past date" });
    return;
  }

  const maxDate = new Date();
  maxDate.setMonth(maxDate.getMonth() + 3);
  if (date > getLocalYYYYMMDD(maxDate)) {
    res.status(400).json({ error: "Cannot book more than 3 months in advance" });
    return;
  }

  if (!ObjectId.isValid(serviceId)) { res.status(400).json({ error: "Invalid service ID" }); return; }
  const service = await collections.services().findOne({ _id: new ObjectId(serviceId), isActive: true });
  if (!service) { res.status(404).json({ error: "Service not found or unavailable" }); return; }

  if (service.vendorId !== vendorId) {
    res.status(400).json({ error: "Service does not belong to the specified vendor" });
    return;
  }

  const startMin = timeToMinutes(startTime);
  const endTime  = minutesToTime(startMin + service.durationMinutes);
  const endMin   = startMin + service.durationMinutes;

  // Prevent past times on today's date (1 hour buffer)
  if (date === todayStr) {
    const now = new Date();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    if (startMin < currentMin + 60) {
      res.status(400).json({ error: "Must book at least 1 hour in advance" });
      return;
    }
  }

  // Check Availability
  const avail = await collections.availability().findOne({ vendorId });
  if (!avail) { res.status(400).json({ error: "Vendor has no availability set" }); return; }

  const exception = (avail.exceptions || []).find((e) => e.date === date);
  let daySlots: { startTime: string; endTime: string }[] = [];
  if (exception) {
    if (!exception.isAvailable) { res.status(400).json({ error: "Vendor is not available on this date" }); return; }
    daySlots = exception.slots ?? [];
  } else {
    const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
    const day = (avail.regularHours || []).find((d) => d.dayOfWeek === dayOfWeek);
    if (!day?.isAvailable) { res.status(400).json({ error: "Vendor is closed on this day of the week" }); return; }
    daySlots = day.slots || [];
  }

  // Ensure the requested slot is fully within AT LEAST ONE valid availability window
  const isWithinWindow = daySlots.some(window => {
    return startMin >= timeToMinutes(window.startTime) && endMin <= timeToMinutes(window.endTime);
  });
  if (!isWithinWindow) {
    res.status(400).json({ error: "Requested time is outside vendor's available hours" });
    return;
  }

  // Check Overlaps with existing bookings
  const existingBookings = await collections.bookings().find({
    vendorId,
    date,
    status: { $in: ["pending", "confirmed"] as BookingStatus[] },
  }).toArray();

  const hasOverlap = existingBookings.some(b => {
    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);
    // overlap condition: (StartA < EndB) and (EndA > StartB)
    return (startMin < bEnd) && (endMin > bStart);
  });

  if (hasOverlap) { res.status(409).json({ error: "This time slot overlaps with an existing booking" }); return; }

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

  // Atomic update checking old status to prevent race conditions
  const updated = await collections.bookings().findOneAndUpdate(
    { _id: new ObjectId(id), status: booking.status },
    { $set: { status: newStatus, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updated) {
    res.status(409).json({ error: "Booking status was changed by another process" });
    return;
  }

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

  // Atomic update
  const updated = await collections.bookings().findOneAndUpdate(
    { _id: new ObjectId(id), status: booking.status },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updated) {
    res.status(409).json({ error: "Booking status was changed by another process" });
    return;
  }

  res.json(updated);
}
