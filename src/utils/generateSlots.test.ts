import { describe, it, expect } from "vitest";
import { generateSlots, timeToMinutes, minutesToTime } from "./generateSlots";

describe("timeToMinutes", () => {
  it("converts midnight correctly", () => expect(timeToMinutes("00:00")).toBe(0));
  it("converts noon correctly",     () => expect(timeToMinutes("12:00")).toBe(720));
  it("converts 23:59 correctly",    () => expect(timeToMinutes("23:59")).toBe(1439));
});

describe("minutesToTime", () => {
  it("pads hours and minutes",  () => expect(minutesToTime(65)).toBe("01:05"));
  it("handles midnight",        () => expect(minutesToTime(0)).toBe("00:00"));
  it("handles 23:59",           () => expect(minutesToTime(1439)).toBe("23:59"));
});

describe("generateSlots", () => {
  const window9to12 = { startTime: "09:00", endTime: "12:00" }; // 180 min

  it("returns [] for durationMinutes = 0", () => {
    expect(generateSlots([window9to12], 0, [])).toEqual([]);
  });

  it("returns [] for negative duration", () => {
    expect(generateSlots([window9to12], -30, [])).toEqual([]);
  });

  it("returns [] for empty availableSlots", () => {
    expect(generateSlots([], 30, [])).toEqual([]);
  });

  it("skips invalid range (start >= end)", () => {
    expect(generateSlots([{ startTime: "12:00", endTime: "09:00" }], 30, [])).toEqual([]);
  });

  it("skips equal start and end", () => {
    expect(generateSlots([{ startTime: "09:00", endTime: "09:00" }], 30, [])).toEqual([]);
  });

  it("generates correct slots for 30-minute service in 3-hour window", () => {
    const slots = generateSlots([window9to12], 30, []);
    expect(slots).toHaveLength(6);
    expect(slots[0]).toEqual({ startTime: "09:00", endTime: "09:30", isBooked: false });
    expect(slots[5]).toEqual({ startTime: "11:30", endTime: "12:00", isBooked: false });
  });

  it("does not generate slot that overflows the window", () => {
    // 9:00–10:00 = 60 min, duration = 40 min → only 1 slot (9:00–9:40), not 2
    const slots = generateSlots([{ startTime: "09:00", endTime: "10:00" }], 40, []);
    expect(slots).toHaveLength(1);
    expect(slots[0].startTime).toBe("09:00");
  });

  it("marks booked slots correctly", () => {
    const slots = generateSlots([window9to12], 30, ["09:00", "10:30"]);
    expect(slots.find((s) => s.startTime === "09:00")?.isBooked).toBe(true);
    expect(slots.find((s) => s.startTime === "10:30")?.isBooked).toBe(true);
    expect(slots.find((s) => s.startTime === "09:30")?.isBooked).toBe(false);
  });

  it("handles multiple availability windows", () => {
    const slots = generateSlots(
      [{ startTime: "09:00", endTime: "10:00" }, { startTime: "14:00", endTime: "15:00" }],
      30,
      []
    );
    expect(slots).toHaveLength(4); // 2 from each window
    expect(slots[2].startTime).toBe("14:00");
  });

  it("past date scenario: returns slots (caller is responsible for date check)", () => {
    // generateSlots is pure — it doesn't know the date; caller filters
    const slots = generateSlots([window9to12], 60, []);
    expect(slots.length).toBeGreaterThan(0);
  });
});
