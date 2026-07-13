import { ObjectId } from "mongodb";

export interface VendorProfile {
  _id: ObjectId;
  userId: string;           // Better Auth user ID
  businessName: string;
  description: string;
  categories: string[];
  contactPhone?: string;
  address?: {
    street?: string;
    city: string;
    state?: string;
    zipCode?: string;
    country: string;
  };
  avatarUrl?: string;
  isVerified: boolean;
  rating: number;           // average, updated on every new review
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}
