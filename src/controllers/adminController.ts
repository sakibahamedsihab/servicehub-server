import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";
import { getDb } from "../config/mongo";

// GET /api/admin/stats
export async function getStats(req: Request, res: Response): Promise<void> {
  const db = getDb();
  
  // Count basic metrics
  const [totalUsers, totalVendors, totalBookings] = await Promise.all([
    db.collection("user").countDocuments(),
    collections.vendorProfiles().countDocuments({ isVerified: true }),
    collections.bookings().countDocuments(),
  ]);

  // Aggregate bookings to generate chart data (last 30 days or general trend)
  // For MVP, we will group by day for the last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  const chartDataRaw = await collections.bookings().aggregate([
    {
      $match: {
        createdAt: { $gte: thirtyDaysAgo }
      }
    },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        bookings: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]).toArray();

  const chartData = chartDataRaw.map(d => ({
    date: d._id,
    bookings: d.bookings
  }));

  // Dummy revenue calculation for MVP (since price is in services)
  // Or we can do a proper lookup:
  const revenueResult = await collections.bookings().aggregate([
    { $match: { status: "completed" } },
    { $addFields: { serviceObjectId: { $toObjectId: "$serviceId" } } },
    { $lookup: {
        from: "services",
        localField: "serviceObjectId",
        foreignField: "_id",
        as: "serviceDetails"
      }
    },
    { $unwind: "$serviceDetails" },
    { $group: { _id: null, totalRevenue: { $sum: "$serviceDetails.price" } } }
  ]).toArray();

  const totalRevenue = revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0;

  res.json({
    totalUsers,
    totalVendors,
    totalBookings,
    totalRevenue,
    chartData
  });
}

// GET /api/admin/vendors
export async function getVendors(req: Request, res: Response): Promise<void> {
  const vendors = await collections.vendorProfiles().find().sort({ createdAt: -1 }).toArray();
  res.json(vendors);
}

// PATCH /api/admin/vendors/:id/verify
export async function verifyVendor(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const { isVerified } = req.body as { isVerified: boolean };

  if (!ObjectId.isValid(id)) {
    res.status(400).json({ error: "Invalid vendor ID" });
    return;
  }

  const updated = await collections.vendorProfiles().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { isVerified, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updated) {
    res.status(404).json({ error: "Vendor profile not found" });
    return;
  }

  res.json(updated);
}
