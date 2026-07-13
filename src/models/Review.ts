import { ObjectId } from "mongodb";

export interface Review {
  _id: ObjectId;
  bookingId: string;  // one review per booking (unique index)
  serviceId: string;
  vendorId: string;
  customerId: string;
  rating: number;     // 1–5
  comment?: string;
  createdAt: Date;
}
