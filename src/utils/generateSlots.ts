// Converts "HH:MM" → total minutes since midnight
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// Converts minutes since midnight → "HH:MM"
export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60).toString().padStart(2, "0");
  const m = (total % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

export interface SlotInput {
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
}

export interface GeneratedSlot {
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

/**
 * Generates bookable time slots from an availability window.
 *
 * Edge cases handled:
 *  - durationMinutes <= 0 → returns []
 *  - empty availableSlots → returns []
 *  - invalid range (startTime >= endTime) → skips that window
 *  - overlapping windows → each is processed independently (no duplicates within one window)
 *  - a slot is marked isBooked if its startTime is in bookedStartTimes
 */
export function generateSlots(
  availableSlots: SlotInput[],
  durationMinutes: number,
  bookedStartTimes: string[]
): GeneratedSlot[] {
  if (durationMinutes <= 0 || !availableSlots.length) return [];

  const bookedSet = new Set(bookedStartTimes);
  const result: GeneratedSlot[] = [];

  for (const window of availableSlots) {
    const start = timeToMinutes(window.startTime);
    const end   = timeToMinutes(window.endTime);

    // Skip invalid/zero-length windows
    if (start >= end) continue;

    let cursor = start;
    while (cursor + durationMinutes <= end) {
      const slotStart = minutesToTime(cursor);
      const slotEnd   = minutesToTime(cursor + durationMinutes);

      result.push({
        startTime: slotStart,
        endTime:   slotEnd,
        isBooked:  bookedSet.has(slotStart),
      });

      cursor += durationMinutes;
    }
  }

  return result;
}
