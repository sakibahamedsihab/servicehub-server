import { getDb } from "../config/mongo";

export async function ensureIndexes(): Promise<void> {
  const db = getDb();

  await db.collection("vendorProfiles").createIndexes([
    { key: { userId: 1 }, unique: true },
    { key: { isVerified: 1 } },
    { key: { categories: 1 } },
    { key: { rating: -1 } },
  ]);

  await db.collection("services").createIndexes([
    { key: { vendorId: 1 } },
    { key: { categoryId: 1 } },
    { key: { isActive: 1 } },
    { key: { price: 1 } },
    { key: { rating: -1 } },
    { key: { createdAt: -1 } },
    // compound: browsing active services by category
    { key: { categoryId: 1, isActive: 1, createdAt: -1 } },
  ]);

  await db.collection("availability").createIndexes([
    { key: { vendorId: 1 }, unique: true },
  ]);

  await db.collection("bookings").createIndexes([
    { key: { customerId: 1, createdAt: -1 } },
    { key: { vendorId: 1, createdAt: -1 } },
    { key: { serviceId: 1 } },
    { key: { status: 1 } },
    // compound: slot conflict check
    { key: { vendorId: 1, date: 1, status: 1 } },
    // unique compound: prevent exact same time double bookings (race condition safety)
    { 
      key: { vendorId: 1, date: 1, startTime: 1 },
      unique: true,
      partialFilterExpression: { status: { $in: ["pending", "confirmed"] } }
    },
  ]);

  await db.collection("reviews").createIndexes([
    { key: { bookingId: 1 }, unique: true }, // one review per booking
    { key: { serviceId: 1, createdAt: -1 } },
    { key: { vendorId: 1 } },
    { key: { customerId: 1 } },
  ]);

  console.log("✅ MongoDB indexes ensured");
}
