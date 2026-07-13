import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import bcrypt from "bcryptjs";

const MONGO_APP_URI = process.env.MONGODB_URI as string;
const MONGO_AUTH_URI = process.env.MONGODB_AUTH_URI || MONGO_APP_URI.replace("servicehub_app", "servicehub_auth");

async function seed() {
  console.log("🌱 Starting ServiceHub Database Seed...");

  const appClient = new MongoClient(MONGO_APP_URI);
  const authClient = new MongoClient(MONGO_AUTH_URI);

  try {
    await appClient.connect();
    await authClient.connect();

    const appDb = appClient.db();
    const authDb = authClient.db();

    console.log("🧹 Clearing existing data...");
    await appDb.collection("vendorProfiles").deleteMany({});
    await appDb.collection("services").deleteMany({});
    await appDb.collection("availability").deleteMany({});
    await appDb.collection("bookings").deleteMany({});
    await appDb.collection("reviews").deleteMany({});
    await authDb.collection("user").deleteMany({});
    await authDb.collection("session").deleteMany({});
    await authDb.collection("account").deleteMany({});

    console.log("🔑 Generating password hash...");
    // Better Auth's default SCrypt hash for 'Password123!'
    const passwordHash = "3c8e5ecb66ccd89a707df3745ae1caf4:9266f4c90ee5645f4a50a122c5d0f389d1de6335fb7e68c85e13091c86695f1ee464d36cdbddcc77002df8fb1863bda67a70a29ea3abb1183380ec337e085f54";

    const users = [
      { id: new ObjectId(), name: "Admin Setup", email: "admin@servicehub.com", role: "admin", oldId: "user_admin" },
      { id: new ObjectId(), name: "John's Plumbing", email: "vendor1@servicehub.com", role: "vendor", oldId: "user_vendor1" },
      { id: new ObjectId(), name: "Sarah's Cleaning", email: "vendor2@servicehub.com", role: "vendor", oldId: "user_vendor2" },
      { id: new ObjectId(), name: "Alice Customer", email: "customer@servicehub.com", role: "customer", oldId: "user_customer" },
    ];

    console.log("👤 Seeding Users...");
    for (const u of users) {
      await authDb.collection<any>("user").insertOne({
        _id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        role: u.role,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      // Better auth credential mapping
      await authDb.collection<any>("account").insertOne({
        _id: new ObjectId(),
        userId: u.id,
        accountId: u.id,
        providerId: "credential",
        password: passwordHash,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    const vendor1 = users.find(u => u.oldId === "user_vendor1")!;
    const vendor2 = users.find(u => u.oldId === "user_vendor2")!;

    console.log("🏢 Seeding Vendor Profiles...");
    await appDb.collection("vendorProfiles").insertMany([
      {
        _id: new ObjectId(),
        userId: vendor1.id.toHexString(),
        businessName: "John's Pro Plumbing",
        description: "Professional plumbing services with over 10 years of experience. We fix leaks, install pipes, and handle all emergency plumbing needs.",
        categories: ["Plumbing", "Repairs"],
        contactPhone: "555-0101",
        address: { city: "New York", country: "USA" },
        isVerified: true,
        rating: 4.8,
        reviewCount: 12,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        userId: vendor2.id.toHexString(),
        businessName: "Sarah's Spotless Cleaning",
        description: "Top-tier home and office cleaning services. We use eco-friendly products and leave your space sparkling clean.",
        categories: ["Cleaning", "Home Services"],
        contactPhone: "555-0202",
        address: { city: "Los Angeles", country: "USA" },
        isVerified: true,
        rating: 5.0,
        reviewCount: 8,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ]);

    console.log("🛠️ Seeding Services...");
    const services = [
      {
        _id: new ObjectId(),
        vendorId: vendor1.id.toHexString(),
        title: "Emergency Pipe Repair",
        description: "Fast and reliable pipe leak repairs. Available for emergency callouts.",
        categoryId: "Plumbing",
        price: 150,
        durationMinutes: 60,
        images: ["https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800"],
        isActive: true,
        rating: 4.9,
        reviewCount: 5,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        vendorId: vendor1.id.toHexString(),
        title: "Water Heater Installation",
        description: "Complete water heater installation and testing.",
        categoryId: "Plumbing",
        price: 300,
        durationMinutes: 120,
        images: ["https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=800"],
        isActive: true,
        rating: 4.7,
        reviewCount: 7,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        vendorId: vendor2.id.toHexString(),
        title: "Deep House Cleaning",
        description: "Thorough deep cleaning of your entire house, including hard-to-reach areas.",
        categoryId: "Cleaning",
        price: 200,
        durationMinutes: 180,
        images: ["https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=800"],
        isActive: true,
        rating: 5.0,
        reviewCount: 8,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];
    await appDb.collection("services").insertMany(services);

    console.log("⏰ Seeding Availability...");
    const availability = [
      {
        _id: new ObjectId(),
        vendorId: vendor1.id.toHexString(),
        regularHours: Array.from({ length: 7 }).map((_, i) => ({
          dayOfWeek: i,
          isAvailable: i >= 1 && i <= 5, // Mon-Fri
          slots: i >= 1 && i <= 5 ? [{ startTime: "09:00", endTime: "17:00" }] : []
        })),
        exceptions: [],
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        vendorId: vendor2.id.toHexString(),
        regularHours: Array.from({ length: 7 }).map((_, i) => ({
          dayOfWeek: i,
          isAvailable: true, // Everyday
          slots: [{ startTime: "10:00", endTime: "18:00" }]
        })),
        exceptions: [],
        updatedAt: new Date()
      }
    ];
    await appDb.collection("availability").insertMany(availability);

    console.log("✅ Seed completed successfully!");
    console.log("--------------------------------------------------");
    console.log("🧪 Demo Accounts (Password for all: Password123! )");
    console.log("Admin: admin@servicehub.com");
    console.log("Vendor 1: vendor1@servicehub.com");
    console.log("Vendor 2: vendor2@servicehub.com");
    console.log("Customer: customer@servicehub.com");
    console.log("--------------------------------------------------");

  } catch (error) {
    console.error("❌ Seed failed:", error);
  } finally {
    await appClient.close();
    await authClient.close();
  }
}

seed();
