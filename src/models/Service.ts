import { ObjectId } from "mongodb";

export interface Service {
  _id: ObjectId;
  vendorId: string;         // Better Auth user ID of the vendor
  title: string;
  description: string;
  categoryId: string;
  price: number;
  durationMinutes: number;
  images: string[];         // Cloudinary secure_url array
  isActive: boolean;
  rating: number;           // running average
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}
