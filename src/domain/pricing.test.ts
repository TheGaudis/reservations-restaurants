import { expect, it } from "vitest";

import { menuTotal, seatCount } from "@/domain/pricing";

const PRICES = { student: 495, staff: 610, external: 990 };

it.each([
  [{ students: 0, staff: 0, externals: 0 }, 0, 0],
  [{ students: 1, staff: 0, externals: 0 }, 1, 495],
  [{ students: 2, staff: 1, externals: 0 }, 3, 1600],
  [{ students: 0, staff: 0, externals: 2 }, 2, 1980],
  [{ students: 3, staff: 2, externals: 1 }, 6, 3695],
])("%o is %i seats for %i cents", (guests, seats, total) => {
  expect(seatCount(guests)).toBe(seats);
  expect(menuTotal(guests, PRICES)).toBe(total);
});

it("has no total for a service without prices", () => {
  expect(menuTotal({ students: 2, staff: 0, externals: 0 }, null)).toBeNull();
});
