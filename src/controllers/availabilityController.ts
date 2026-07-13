import type { Request, Response } from "express";
import { collections } from "../db/collections";
import { ObjectId } from "mongodb";

// GET /api/vendors/:vendorId/availability — public
export async function getAvailability(req: Request, res: Response): Promise<void> {
  const { vendorId } = req.params;

  const avail = await collections.availability().findOne({ vendorId });
  if (!avail) { res.status(404).json({ error: "Availability not set for this vendor" }); return; }
  res.json(avail);
}

// POST /api/vendors/:vendorId/availability — set/replace (owner vendor only)
export async function setAvailability(req: Request, res: Response): Promise<void> {
  const { vendorId } = req.params;

  // Ownership check
  if (vendorId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden — you can only manage your own availability" });
    return;
  }

  const result = await collections.availability().findOneAndUpdate(
    { vendorId },
    {
      $set: {
        vendorId,
        regularHours: req.body.regularHours,
        exceptions:   req.body.exceptions ?? [],
        updatedAt:    new Date(),
      },
      $setOnInsert: { _id: new ObjectId() },
    },
    { upsert: true, returnDocument: "after" }
  );

  res.status(200).json(result);
}
