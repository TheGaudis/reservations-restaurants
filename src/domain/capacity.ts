// Seats and portions left, and what the gauge shows of them.

/** Gauge state: green, orange, red. */
export type CapacityClass = "available" | "almostFull" | "full";

/** « Almost full » once fewer than half the seats or portions remain. */
const ALMOST_FULL_RATIO = 0.5;

/** Seats or portions still free; never negative, whatever an import or a staff edit left in the counters. */
export function remaining(capacity: number, booked: number): number {
  return Math.max(0, capacity - booked);
}

export function capacityClass(capacity: number, booked: number): CapacityClass {
  const left = remaining(capacity, booked);
  if (left === 0) return "full";
  return left < capacity * ALMOST_FULL_RATIO ? "almostFull" : "available";
}

/** Share still free, in percent, 0 to 100 with one decimal; 0 without capacity. */
export function freePercent(capacity: number, booked: number): number {
  if (capacity <= 0) return 0;
  return Math.round((remaining(capacity, booked) / capacity) * 1000) / 10;
}
