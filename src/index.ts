import "dotenv/config";
import express from "express";
import cors from "cors";

import { connectMongo } from "./config/mongo";
import { ensureIndexes } from "./db/indexes";

import { verifyToken } from "./middleware/verifyToken";
import { requireRole } from "./middleware/requireRole";
import { errorHandler } from "./middleware/errorHandler";

import vendorRoutes  from "./routes/vendorRoutes";
import serviceRoutes from "./routes/serviceRoutes";
import bookingRoutes from "./routes/bookingRoutes";
import reviewRoutes  from "./routes/reviewRoutes";

import {
  adminListVendors,
  adminVerifyVendor,
} from "./controllers/vendorController";

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
}));
app.use(express.json());

// ── Health (public) ───────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", message: "ServiceHub API is running", timestamp: new Date().toISOString() });
});

// ── Auth Bridge Test Routes (smoke tests) ────────────────────
app.get("/api/ping-public",  (_req, res) => res.json({ message: "Public route — no auth required" }));
app.get("/api/ping-auth",    verifyToken, (req, res) => res.json({ message: "Auth bridge working ✓", user: req.user }));
app.get("/api/ping-vendor",  verifyToken, requireRole("vendor", "admin"), (req, res) => res.json({ message: "Vendor route ✓", user: req.user }));

// ── Business Routes ───────────────────────────────────────────
app.use("/api/vendors",  vendorRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/reviews",  reviewRoutes);

// ── Admin Routes (inline — small surface) ────────────────────
app.get(  "/api/admin/vendors",          verifyToken, requireRole("admin"), adminListVendors);
app.patch("/api/admin/vendors/:id/verify", verifyToken, requireRole("admin"), adminVerifyVendor);

// ── Global Error Handler ──────────────────────────────────────
app.use(errorHandler);

// ── Start ─────────────────────────────────────────────────────
async function start() {
  await connectMongo();
  await ensureIndexes();
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

export default app;
