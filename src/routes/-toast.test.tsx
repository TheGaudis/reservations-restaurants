import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

import { myBookingsQuery } from "@/features/booking/bookings-query";
import { myBooking, myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";
import { targetsUnder } from "@/test/touch";
import { toastManager } from "@/ui/feedback/toast";

// The loaders read « today » and « now » from the clock: Monday 5 October 2026, 9:30 in Paris.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  toastManager.close();
  vi.useRealTimers();
});

const menu = menuService();
const takeaway = itemsService();

/** The toast once it has landed: its entry moves it. */
async function landed(toast: Locator): Promise<Element> {
  await expect.element(toast).toBeVisible();
  const element = toast.element();
  await Promise.all(element.getAnimations().map((animation) => animation.finished));
  return element;
}

/** A booking of one seat, the toast it shows, and the page under it. */
async function book() {
  const cache = sessionCache("user", [menu]);
  mockMutations((name) => {
    if (name === "bookings:book") {
      cache.setQueryData(myBookingsQuery.queryKey, [myBooking(menu)]);
    }
  });
  const { screen } = await renderRoute("/pedagogique/2026-10-06", cache);
  await screen.getByRole("button", { name: /^Réserver 1 place/u }).click();
  const toast = await landed(screen.getByRole("dialog", { name: "Réservation enregistrée." }));
  return { screen, toast };
}

/** The toast stays inside the top bar, page at its top. */
function expectInBar(toast: Element, header: Element) {
  const bar = header.getBoundingClientRect();
  const box = toast.getBoundingClientRect();
  expect(box.top).toBeGreaterThanOrEqual(bar.top);
  expect(box.bottom).toBeLessThanOrEqual(bar.bottom);
}

describe("a toast on a phone", () => {
  beforeEach(async () => {
    await page.viewport(390, 844);
  });

  it("covers no link or button of the page after booking, nor of the change one opens next", async () => {
    const { screen, toast } = await book();
    expectInBar(toast, screen.getByRole("banner").element());
    const main = screen.getByRole("main").element();
    expect(targetsUnder(toast, main)).toEqual([]);
    await screen.getByRole("button", { name: "Modifier ma réservation" }).click();
    await expect.element(screen.getByRole("button", { name: "Enregistrer" })).toBeVisible();
    expect(targetsUnder(toast, main)).toEqual([]);
  });

  it("covers no link or button of the day page reached after ordering", async () => {
    const cache = sessionCache("user", [takeaway]);
    mockMutations((name) => {
      if (name === "orders:order") {
        cache.setQueryData(myBookingsQuery.queryKey, [myOrder(takeaway)]);
      }
    });
    const { screen, router } = await renderRoute("/aristide/2026-10-08/book", cache);
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("radio", { name: "Frites" }).click();
    await screen.getByRole("button", { name: /^Commander · /u }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/aristide/2026-10-08");
    await expect.element(screen.getByRole("button", { name: "Annuler ma commande" })).toBeVisible();
    const toast = await landed(screen.getByRole("dialog", { name: "Commande enregistrée." }));
    expect(targetsUnder(toast, screen.getByRole("main").element())).toEqual([]);
  });
});

describe("a toast on a desktop", () => {
  beforeEach(async () => {
    await page.viewport(1280, 900);
  });

  it("sits in the top bar between its logo and its links, over nothing one taps", async () => {
    const { screen, toast } = await book();
    expect(targetsUnder(toast, document.body)).toEqual([]);
    expectInBar(toast, screen.getByRole("banner").element());
  });
});
