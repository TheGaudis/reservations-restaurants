import { describe, expect, it } from "vitest";

import { purposeOf, returnPlace } from "@/features/session/sign-in-purpose";

describe("returnPlace", () => {
  it.each([
    [undefined, null],
    ["/", null],
    ["/me", { kind: "account" }],
    ["/me?tab=past", { kind: "account" }],
    ["/staff", { kind: "staff" }],
    ["/staff/pedagogique/2026-10-06", { kind: "staff" }],
    ["/staffroom", null],
    ["/connect?request=abc", { kind: "connect" }],
    ["/pedagogique/2026-10-06", { kind: "day", restaurant: "pedagogique", date: "2026-10-06" }],
    // The order page of before, which now leads to the day.
    ["/aristide/2026-10-08/book", { kind: "day", restaurant: "aristide", date: "2026-10-08" }],
    [
      "/aristide/2026-10-08?booked=1#top",
      { kind: "day", restaurant: "aristide", date: "2026-10-08" },
    ],
    ["/aristide/2026-02-31", null],
    ["/aristide/tomorrow", null],
    ["/sign-up/confirm", null],
  ] as const)("%s: %o", (target, expected) => {
    expect(returnPlace(target)).toEqual(expected);
  });
});

describe("purposeOf", () => {
  const restaurants = [
    { slug: "pedagogique", name: "Restaurant Pédagogique" },
    { slug: "aristide", name: "Aristide" },
  ];
  const day = (restaurant: string) => ({ kind: "day", restaurant, date: "2026-10-06" }) as const;

  it.each([
    ["no target", null, null, null],
    ["the account", { kind: "account" }, null, { kind: "account" }],
    ["the staff area", { kind: "staff" }, null, { kind: "staff" }],
    ["the consent page", { kind: "connect" }, null, { kind: "connect" }],
    [
      "a menu day",
      day("pedagogique"),
      "menu",
      { kind: "book", restaurantName: "Restaurant Pédagogique", date: "2026-10-06" },
    ],
    [
      "a takeaway day",
      day("aristide"),
      "items",
      { kind: "order", restaurantName: "Aristide", date: "2026-10-06" },
    ],
    [
      "a day without service",
      day("aristide"),
      null,
      { kind: "bookOrOrder", restaurantName: "Aristide", date: "2026-10-06" },
    ],
    ["an unknown restaurant", day("nowhere"), "menu", null],
  ] as const)("%s", (_, place, mode, expected) => {
    expect(purposeOf({ place, restaurants, mode })).toEqual(expected);
  });
});
