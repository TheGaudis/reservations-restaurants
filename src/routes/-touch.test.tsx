import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

import { addDays } from "@/domain/dates";
import { liveQuery } from "@/live-query";
import { myBooking, myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { aristideService, itemsService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";
import { badTapAreas, pageOverflowX } from "@/test/touch";

// The loaders read « today » and « now » from the clock: Monday 5 October 2026, 9:30 in Paris.
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
  await page.viewport(390, 844);
});

afterEach(() => {
  vi.useRealTimers();
});

const menu = menuService();
const takeaway = itemsService();
const past = menuService(22, "2026-09-29");
const services = [menu, aristideService(), takeaway, past];

/** Before measuring: a tap that opens the part of the page to measure too. */
type Open = (main: Locator) => Promise<void>;

const visitor = () => sessionCache(null, services);
const user = () => sessionCache("user", services);
const booked = () =>
  sessionCache("user", services, [myBooking(menu), myOrder(takeaway), myBooking(past)]);

function signUp(): QueryClient {
  const cache = visitor();
  cache.setQueryData(liveQuery(api.users.signUpDomains, {}).queryKey, ["example.org"]);
  return cache;
}

// Every diner page on a phone, in each state that draws other controls. A page grows taller than the screen: each
// target is scrolled into view before it is measured.
describe.each<[string, string, () => QueryClient, Open?]>([
  ["the home page of a visitor", "/", visitor],
  ["the home page with bookings", "/", booked],
  ["a menu day for a visitor", "/pedagogique/2026-10-06", visitor],
  [
    "a menu day, booking with guests",
    "/pedagogique/2026-10-06",
    user,
    (main) => main.getByRole("button", { name: "Ajouter des invités ou une remarque" }).click(),
  ],
  ["a menu day booked", "/pedagogique/2026-10-06", booked],
  ["a menu day booked, its ticket unfolded", "/pedagogique/2026-10-06?ticket=open", booked],
  ["a menu day booked, changing it", "/pedagogique/2026-10-06?change=true", booked],
  [
    "a menu day booked, cancelling it",
    "/pedagogique/2026-10-06?ticket=open",
    booked,
    (main) => main.getByRole("button", { name: "Annuler ma réservation" }).click(),
  ],
  ["a takeaway day for a visitor", "/aristide/2026-10-08", visitor],
  ["a takeaway day ordered", "/aristide/2026-10-08", booked],
  ["a takeaway day ordered, its ticket unfolded", "/aristide/2026-10-08?ticket=open", booked],
  ["a takeaway day ordered, changing it", "/aristide/2026-10-08?change=true", booked],
  [
    "a takeaway day, ordering two lasagne",
    "/aristide/2026-10-08",
    user,
    async (main) => {
      const add = main.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
      await add.click();
      await add.click();
      await main.getByRole("radio", { name: "Frites" }).first().click();
    },
  ],
  ["the account page", "/me", booked],
  ["the sign-in page", "/sign-in", visitor],
  ["the sign-up page", "/sign-up", signUp],
  ["the password reset page", "/reset-password", visitor],
  ["the page not found", "/nowhere/at/all", visitor],
])("%s (%s), under a finger", (_, url, cache, open) => {
  it("gives every link and control a tap area of at least 44 px that no neighbour takes, and never scrolls sideways", async () => {
    const { screen } = await renderRoute(url, cache());
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("heading", { level: 1 })).toBeInTheDocument();
    await open?.(main);
    // What a tap opens slides into place: measure where it lands.
    await Promise.all(document.getAnimations().map((animation) => animation.finished));
    expect(badTapAreas(document.body)).toEqual([]);
    expect(pageOverflowX()).toBe(0);
  });
});

describe("the ribbon of dates of the home page, under a finger", () => {
  // Two menu days a week for three months: the ribbon is wider than the screen, the later months fold.
  const term = Array.from({ length: 13 }, (_, week) => [
    menuService(3, addDays("2026-10-06", 7 * week)),
    menuService(3, addDays("2026-10-08", 7 * week)),
  ]).flat();

  it("gives every date a whole tap area, scrolls sideways only, and lands on the date tapped", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, term));
    const ribbon = screen.getByRole("navigation", { name: "Aller à une date" });
    await expect.element(ribbon).toBeVisible();
    const list = ribbon.getByRole("list").element();
    expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
    expect(list.scrollHeight).toBe(list.clientHeight);
    expect(badTapAreas(ribbon.element())).toEqual([]);
    expect(pageOverflowX()).toBe(0);

    // In a folded month, two screens down once unfolded: the page glides there, and the date ends at the top.
    const far = ribbon.getByRole("link", { name: /^jeudi 3 décembre/u });
    await far.click();
    await expect.poll(() => router.state.location.hash).toBe("date-2026-12-03");
    expect(router.state.location.search).toEqual({ months: ["2026-12"] });
    const date = document.getElementById("date-2026-12-03");
    await expect
      .poll(() => date?.getBoundingClientRect().top, { timeout: 5000 })
      .toBeCloseTo(16, 0);
    expect(pageOverflowX()).toBe(0);
  });
});
