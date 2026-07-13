import { getDb } from "../config/mongo";
import type { VendorProfile } from "../models/VendorProfile";
import type { Service } from "../models/Service";
import type { Availability } from "../models/Availability";
import type { Booking } from "../models/Booking";
import type { Review } from "../models/Review";

// Typed collection accessors — always called after connectMongo()
export const collections = {
  vendorProfiles: () => getDb().collection<VendorProfile>("vendorProfiles"),
  services:       () => getDb().collection<Service>("services"),
  availability:   () => getDb().collection<Availability>("availability"),
  bookings:       () => getDb().collection<Booking>("bookings"),
  reviews:        () => getDb().collection<Review>("reviews"),
};
