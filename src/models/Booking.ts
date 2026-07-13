import { ObjectId } from "mongodb";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected";

export interface Booking {
  _id: ObjectId;
  serviceId: string;
  vendorId: string;
  customerId: string; // Better Auth user ID
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // calculated: startTime + service.durationMinutes
  status: BookingStatus;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ── State machine: allowed status transitions ─────────────────
// Key = current status, Value = statuses that role can move to
export const VENDOR_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending:   ["confirmed", "rejected"],
  confirmed: ["completed"],
  completed: [],
  cancelled: [],
  rejected:  [],
};

export const CUSTOMER_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending:   ["cancelled"],
  confirmed: ["cancelled"],
  completed: [],
  cancelled: [],
  rejected:  [],
};
