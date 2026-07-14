import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";
import { generateSlots } from "../utils/generateSlots";
import type { BookingStatus } from "../models/Booking";

// GET /api/services — public list with filters + pagination
export async function listServices(req: Request, res: Response): Promise<void> {
  const {
    category,
    vendorId,
    minPrice,
    maxPrice,
    sort  = "createdAt",
    page  = "1",
    limit = "12",
  } = req.query as Record<string, string>;

  const pageInt = Math.max(1, parseInt(page) || 1);
  const limitInt = Math.min(50, Math.max(1, parseInt(limit) || 12));

  const filter: Record<string, unknown> = { isActive: true };
  if (category) filter.categoryId = category;
  if (vendorId) filter.vendorId = vendorId;
  if (minPrice || maxPrice) {
    filter.price = {
      ...(minPrice ? { $gte: parseFloat(minPrice) } : {}),
      ...(maxPrice ? { $lte: parseFloat(maxPrice) } : {}),
    };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    price:     { price: 1 },
    priceDesc: { price: -1 },
    rating:    { rating: -1 },
    createdAt: { createdAt: -1 },
  };
  const sortQuery = sortMap[sort] ?? { createdAt: -1 };
  const skip = (pageInt - 1) * limitInt;

  const [services, total] = await Promise.all([
    collections.services()
      .find(filter)
      .sort(sortQuery)
      .skip(skip)
      .limit(limitInt)
      .toArray(),
    collections.services().countDocuments(filter),
  ]);

  res.json({ services, total, page: pageInt, limit: limitInt });
}

// GET /api/services/:id — single service (public)
export async function getService(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid service ID" }); return; }

  const service = await collections.services().findOne({ _id: new ObjectId(id) });
  if (!service) { res.status(404).json({ error: "Service not found" }); return; }
  res.json(service);
}

// POST /api/services — create service (vendor only)
export async function createService(req: Request, res: Response): Promise<void> {
  const vendorId = req.user!.id;
  const now = new Date();

  const result = await collections.services().insertOne({
    _id: new ObjectId(),
    vendorId,
    ...req.body,
    images:      req.body.images ?? [],
    isActive:    true,
    rating:      0,
    reviewCount: 0,
    createdAt:   now,
    updatedAt:   now,
  });

  res.status(201).json({ _id: result.insertedId });
}

// PUT /api/services/:id — update service (owner vendor only)
export async function updateService(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid service ID" }); return; }

  const service = await collections.services().findOne({ _id: new ObjectId(id) });
  if (!service) { res.status(404).json({ error: "Service not found" }); return; }
  if (service.vendorId !== req.user!.id) { res.status(403).json({ error: "Forbidden — not your service" }); return; }

  const updated = await collections.services().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...req.body, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  res.json(updated);
}

// DELETE /api/services/:id — soft-delete (owner vendor only)
export async function deleteService(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid service ID" }); return; }

  const service = await collections.services().findOne({ _id: new ObjectId(id) });
  if (!service) { res.status(404).json({ error: "Service not found" }); return; }
  if (service.vendorId !== req.user!.id) { res.status(403).json({ error: "Forbidden — not your service" }); return; }

  // Check for active bookings
  const activeBookings = await collections.bookings().findOne({
    serviceId: id,
    status: { $in: ["pending", "confirmed"] },
  });

  if (activeBookings) {
    res.status(409).json({ error: "Cannot delete service while there are pending or confirmed bookings. Please complete or cancel them first." });
    return;
  }

  await collections.services().updateOne(
    { _id: new ObjectId(id) },
    { $set: { isActive: false, updatedAt: new Date() } }
  );

  res.status(204).send();
}

// GET /api/services/:id/slots?date=YYYY-MM-DD
export async function getServiceSlots(req: Request, res: Response): Promise<void> {
  const id   = String(req.params.id);
  const date = String(req.query.date ?? "");

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: "date query param required (YYYY-MM-DD)" });
    return;
  }
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid service ID" }); return; }

  // Reject past dates
  if (date < new Date().toISOString().slice(0, 10)) {
    res.status(400).json({ error: "Cannot query slots for a past date" });
    return;
  }

  const service = await collections.services().findOne({ _id: new ObjectId(id), isActive: true });
  if (!service) { res.status(404).json({ error: "Service not found" }); return; }

  const avail = await collections.availability().findOne({ vendorId: service.vendorId });
  if (!avail) { res.json({ slots: [] }); return; }

  // Check date-specific exceptions first
  const exception = (avail.exceptions || []).find((e) => e.date === date);
  let daySlots: { startTime: string; endTime: string }[] = [];

  if (exception) {
    if (!exception.isAvailable) { res.json({ slots: [] }); return; }
    daySlots = exception.slots ?? [];
  } else {
    const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
    const day = (avail.regularHours || []).find((d) => d.dayOfWeek === dayOfWeek);
    if (!day?.isAvailable) { res.json({ slots: [] }); return; }
    daySlots = day.slots || [];
  }

  // Get already-booked start times for this vendor/date (only active statuses)
  const activeStatuses: BookingStatus[] = ["pending", "confirmed"];
  const existingBookings = await collections.bookings()
    .find({ vendorId: service.vendorId, date, status: { $in: activeStatuses } })
    .toArray();
  const bookedStartTimes = existingBookings.map((b) => b.startTime);

  const slots = generateSlots(daySlots, service.durationMinutes, bookedStartTimes);
  res.json({ date, serviceId: id, slots });
}
