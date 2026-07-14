import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { collections } from "../db/collections";

// POST /api/reviews — customer creates review after completed booking
export async function createReview(req: Request, res: Response): Promise<void> {
  const customerId = req.user!.id;
  const { bookingId, rating, comment } = req.body as {
    bookingId: string;
    rating: number;
    comment?: string;
  };

  if (!ObjectId.isValid(bookingId)) { res.status(400).json({ error: "Invalid booking ID" }); return; }

  const booking = await collections.bookings().findOne({ _id: new ObjectId(bookingId) });
  if (!booking) { res.status(404).json({ error: "Booking not found" }); return; }
  if (booking.customerId !== customerId) { res.status(403).json({ error: "Forbidden — not your booking" }); return; }
  if (booking.status !== "completed") { res.status(422).json({ error: "Can only review a completed booking" }); return; }

  const existing = await collections.reviews().findOne({ bookingId });
  if (existing) { res.status(409).json({ error: "You have already reviewed this booking" }); return; }

  const now = new Date();
  const result = await collections.reviews().insertOne({
    _id: new ObjectId(),
    bookingId,
    serviceId:  booking.serviceId,
    vendorId:   booking.vendorId,
    customerId,
    rating,
    comment,
    createdAt: now,
  });

  // Update service rating (running average) atomically
  const svcOid = ObjectId.isValid(booking.serviceId) ? new ObjectId(booking.serviceId) : null;
  if (svcOid) {
    await collections.services().updateOne(
      { _id: svcOid },
      [
        {
          $set: {
            rating: {
              $round: [
                {
                  $divide: [
                    { $add: [{ $multiply: [{ $ifNull: ["$rating", 0] }, { $ifNull: ["$reviewCount", 0] }] }, rating] },
                    { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] }
                  ]
                },
                1 // 1 decimal place
              ]
            },
            reviewCount: { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] },
            updatedAt: now
          }
        }
      ]
    );
  }

  // Update vendor profile rating atomically
  await collections.vendorProfiles().updateOne(
    { userId: booking.vendorId },
    [
      {
        $set: {
          rating: {
            $round: [
              {
                $divide: [
                  { $add: [{ $multiply: [{ $ifNull: ["$rating", 0] }, { $ifNull: ["$reviewCount", 0] }] }, rating] },
                  { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] }
                ]
              },
              1
            ]
          },
          reviewCount: { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] },
          updatedAt: now
        }
      }
    ]
  );

  res.status(201).json({ _id: result.insertedId });
}

// GET /api/services/:id/reviews — public list of reviews for a service
export async function getServiceReviews(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const { page = "1", limit = "10" } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [reviews, total] = await Promise.all([
    collections.reviews()
      .find({ serviceId: id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .toArray(),
    collections.reviews().countDocuments({ serviceId: id }),
  ]);

  res.json({ reviews, total, page: parseInt(page), limit: parseInt(limit) });
}
