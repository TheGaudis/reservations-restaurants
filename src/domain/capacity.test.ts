import { expect, it } from "vitest";

import { capacityClass, freePercent, remaining } from "@/domain/capacity";

it.each([
  // capacity, booked, remaining, class, free percent
  [30, 0, 30, "available", 100],
  [30, 15, 15, "available", 50],
  [30, 16, 14, "almostFull", 46.7],
  [30, 29, 1, "almostFull", 3.3],
  [30, 30, 0, "full", 0],
  [30, 34, 0, "full", 0],
  [1, 0, 1, "available", 100],
  [0, 0, 0, "full", 0],
] as const)(
  "capacity %i with %i booked: %i left, %s, %s %% free",
  (capacity, booked, left, state, percent) => {
    expect(remaining(capacity, booked)).toBe(left);
    expect(capacityClass(capacity, booked)).toBe(state);
    expect(freePercent(capacity, booked)).toBe(percent);
  },
);
