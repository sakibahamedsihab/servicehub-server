import { ObjectId } from "mongodb";

export interface TimeSlot {
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
}

export interface DayAvailability {
  dayOfWeek: number; // 0 = Sunday … 6 = Saturday
  isAvailable: boolean;
  slots: TimeSlot[];
}

export interface DateException {
  date: string;       // "YYYY-MM-DD"
  isAvailable: boolean;
  slots?: TimeSlot[];
}

export interface Availability {
  _id: ObjectId;
  vendorId: string;
  regularHours: DayAvailability[]; // 7 entries, one per day
  exceptions: DateException[];      // date-specific overrides
  updatedAt: Date;
}
