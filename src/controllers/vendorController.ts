import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";

// GET /api/vendors — list all verified vendors
export async function listVendors(req: Request, res: Response): Promise<void> {
  const { category, page = "1", limit = "12" } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const filter: Record<string, unknown> = { isVerified: true };
  if (category) filter.categories = category;

  const [vendors, total] = await Promise.all([
    collections.vendorProfiles()
      .find(filter)
      .sort({ rating: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .toArray(),
    collections.vendorProfiles().countDocuments(filter),
  ]);

  res.json({ vendors, total, page: parseInt(page), limit: parseInt(limit) });
}

// GET /api/vendors/:id — single vendor profile
export async function getVendor(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);

  const vendor = ObjectId.isValid(id)
    ? await collections.vendorProfiles().findOne({ _id: new ObjectId(id) })
    : await collections.vendorProfiles().findOne({ userId: id });

  if (!vendor) { res.status(404).json({ error: "Vendor not found" }); return; }
  res.json(vendor);
}

// POST /api/vendors/profile — create profile (vendor only)
export async function createVendorProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const existing = await collections.vendorProfiles().findOne({ userId });
  if (existing) { res.status(409).json({ error: "Profile already exists — use PUT to update" }); return; }

  const now = new Date();
  const result = await collections.vendorProfiles().insertOne({
    _id: new ObjectId(),
    userId,
    ...req.body,
    isVerified: false,
    rating: 0,
    reviewCount: 0,
    createdAt: now,
    updatedAt: now,
  });

  res.status(201).json({ _id: result.insertedId });
}

// PUT /api/vendors/profile — update own profile (vendor only)
export async function updateVendorProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const result = await collections.vendorProfiles().findOneAndUpdate(
    { userId },
    { $set: { ...req.body, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!result) { res.status(404).json({ error: "Vendor profile not found" }); return; }
  res.json(result);
}

// GET /api/admin/vendors — list all vendors (admin only)
export async function adminListVendors(_req: Request, res: Response): Promise<void> {
  const vendors = await collections.vendorProfiles()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
  res.json(vendors);
}

// PATCH /api/admin/vendors/:id/verify — toggle verification (admin only)
export async function adminVerifyVendor(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  if (!ObjectId.isValid(id)) { res.status(400).json({ error: "Invalid vendor ID" }); return; }

  const vendor = await collections.vendorProfiles().findOne({ _id: new ObjectId(id) });
  if (!vendor) { res.status(404).json({ error: "Vendor not found" }); return; }

  const updated = await collections.vendorProfiles().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { isVerified: !vendor.isVerified, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  res.json(updated);
}
