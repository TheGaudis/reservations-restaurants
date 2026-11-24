import { describe, expect, it } from "vitest";

import { bookingState, canChangeBooking, serviceStatus } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import { TEST_NOW, TODAY } from "@/test/clock";
import { itemsService, menuService } from "@/test/services";

function withItems(stocks: ReadonlyArray<[stock: number, booked: number]>): Service {
  const service = itemsService();
  const [first] = service.detail.mode === "items" ? service.detail.items : [];
  if (first === undefined) throw new Error("itemsService has no item");
  return {
    ...service,
    detail: {
      mode: "items",
      items: stocks.map(([stock, booked]) => ({ ...first, stock, booked })),
    },
  };
}

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

describe("serviceStatus", () => {
  it.each([
    ["a menu with most seats free", menuService(3), "available"],
    ["a menu with fewer than half its seats free", menuService(22), "almostFull"],
    ["a full menu", menuService(30), "full"],
    ["a menu booked over its capacity", menuService(34), "full"],
    ["a cancelled menu", cancelled(menuService(3)), null],
    ["items with most portions left", withItems([[10, 2]]), "available"],
    ["items with fewer than half their portions left", itemsService(), "almostFull"],
    [
      "items mostly gone",
      withItems([
        [10, 9],
        [10, 4],
      ]),
      "almostFull",
    ],
    [
      "items all sold out, one beyond its stock",
      withItems([
        [10, 12],
        [5, 5],
      ]),
      "full",
    ],
    [
      "an item booked beyond its stock does not hide the portions of another",
      withItems([
        [10, 30],
        [10, 0],
      ]),
      "available",
    ],
    ["a service without any item", withItems([]), null],
  ])("%s: %s", (_, service, expected) => {
    expect(serviceStatus(service)).toBe(expected);
  });
});

describe("bookingState", () => {
  const menu = menuService(3); // Tuesday 6 October 2026, closes at 10:00 in Paris

  it.each([
    ["before the closing time", menu, TODAY, TEST_NOW, "open"],
    ["one millisecond before the closing time", menu, "2026-10-06", menu.closesAt - 1, "open"],
    ["at the closing time", menu, "2026-10-06", menu.closesAt, "closed"],
    ["the day after", menu, "2026-10-07", menu.closesAt + 24 * 3600 * 1000, "past"],
    ["cancelled", cancelled(menu), TODAY, TEST_NOW, "cancelled"],
    ["cancelled and past", cancelled(menu), "2026-10-07", TEST_NOW, "cancelled"],
    ["full", menuService(30), TODAY, TEST_NOW, "full"],
    ["full and closed", menuService(30), "2026-10-06", menu.closesAt, "closed"],
    ["no item yet", withItems([]), TODAY, TEST_NOW, "empty"],
    ["every item sold out", withItems([[4, 4]]), TODAY, TEST_NOW, "full"],
    ["items with portions left", itemsService(), TODAY, TEST_NOW, "open"],
  ])("%s: %s", (_, service, today, now, expected) => {
    expect(bookingState(service, today, now)).toBe(expected);
  });
});

describe("the closing time by role", () => {
  const menu = menuService(3);
  const full = menuService(30);

  it.each([
    [null, "closed", "closed"],
    ["user", "closed", "closed"],
    ["staff", "open", "full"],
    ["admin", "open", "full"],
  ] as const)("at the closing time, %s sees %s, and %s when full", (role, state, whenFull) => {
    expect(bookingState(menu, "2026-10-06", menu.closesAt, role)).toBe(state);
    expect(bookingState(full, "2026-10-06", full.closesAt, role)).toBe(whenFull);
  });

  it.each(["staff", "admin"] as const)("a past day stays past for %s", (role) => {
    expect(bookingState(menu, "2026-10-07", menu.closesAt, role)).toBe("past");
  });
});

describe("canChangeBooking", () => {
  const menu = menuService(30); // full: the booking keeps its seats

  it.each([
    ["a user before the closing time", menu, "user", TODAY, TEST_NOW, true],
    ["a user at the closing time", menu, "user", "2026-10-06", menu.closesAt, false],
    ["staff at the closing time", menu, "staff", "2026-10-06", menu.closesAt, true],
    ["admin at the closing time", menu, "admin", "2026-10-06", menu.closesAt, true],
    ["staff the day after", menu, "staff", "2026-10-07", menu.closesAt, false],
    ["a user on a cancelled service", cancelled(menu), "user", TODAY, TEST_NOW, false],
    ["staff on a cancelled service", cancelled(menu), "staff", TODAY, TEST_NOW, false],
  ] as const)("%s: %s", (_, service, role, today, now, expected) => {
    expect(canChangeBooking(service, role, today, now)).toBe(expected);
  });
});
