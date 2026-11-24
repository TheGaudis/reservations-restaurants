import { describe, expect, it } from "vitest";

import { bookingState, serviceStatus } from "@/features/services/service-state";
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
