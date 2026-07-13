import "dotenv/config";
import express from "express";
import cors from "cors";
import { verifyToken } from "./middleware/verifyToken";
import { requireRole } from "./middleware/requireRole";

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
}));
app.use(express.json());

// ── Health Route (public) ─────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    message: "ServiceHub API is running",
    timestamp: new Date().toISOString(),
  });
});

// ── Auth Bridge Test Routes ───────────────────────────────────
// 2.5 — Smoke test: unauthenticated
app.get("/api/ping-public", (_req, res) => {
  res.json({ message: "Public route — no auth required" });
});

// 2.5 — Smoke test: any authenticated user
app.get("/api/ping-auth", verifyToken, (req, res) => {
  res.json({
    message: "Auth bridge working ✓",
    user: req.user,
  });
});

// 2.5 — Smoke test: vendor-only route
app.get(
  "/api/ping-vendor",
  verifyToken,
  requireRole("vendor", "admin"),
  (req, res) => {
    res.json({
      message: "Vendor route ✓",
      user: req.user,
    });
  }
);

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

export default app;

