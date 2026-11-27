import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cdp, page } from "vitest/browser";

import { myBooking, myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";
import { framesDuring } from "@/test/widths";

// The loaders read « today » and « now » from the clock: Monday 5 October 2026, 9:30 in Paris.
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
  await page.viewport(390, 844);
});

afterEach(async () => {
  vi.useRealTimers();
  await cdp().send("Emulation.setEmulatedMedia", { features: [] });
});

const menu = menuService();

/** The ticket and the card below it, on every frame of a tap on the ticket's line. */
async function foldFrames() {
  const { screen } = await renderRoute(
    "/pedagogique/2026-10-06",
    sessionCache("user", [menu], [myBooking(menu)]),
  );
  const line = screen.getByRole("button", { name: /^Votre réservation/u });
  await expect.element(line).toBeVisible();
  const ticket = screen.getByRole("region", { name: "Votre réservation" }).element();
  const card = ticket.nextElementSibling;
  if (card === null) throw new Error("No card under the ticket");
  const read = () => {
    const a = ticket.getBoundingClientRect();
    const b = card.getBoundingClientRect();
    return { height: a.height, gap: b.top - a.bottom };
  };
  const unfold = await framesDuring(read, () => line.click());
  const fold = await framesDuring(read, () => line.click());
  return { unfold, fold };
}

function isMonotonic(values: readonly number[], growing: boolean): boolean {
  return values.every((value, index) => {
    const before = values[index - 1];
    return before === undefined || (growing ? value >= before - 0.5 : value <= before + 0.5);
  });
}

describe("the fold of a ticket", () => {
  it("grows and shrinks frame by frame, never past its end, and pushes the card below without overlapping it", async () => {
    const { unfold, fold } = await foldFrames();
    const unfolded = unfold.map((frame) => frame.height);
    const folded = fold.map((frame) => frame.height);
    const [closed] = unfolded;
    const open = unfolded.at(-1);
    if (closed === undefined || open === undefined) throw new Error("No frame");
    expect(open).toBeGreaterThan(closed * 2);
    // Several frames in between: it moves, it does not jump.
    expect(
      unfolded.filter((height) => height > closed + 1 && height < open - 1).length,
    ).toBeGreaterThan(3);
    expect(isMonotonic(unfolded, true)).toBe(true);
    expect(Math.max(...unfolded)).toBeLessThanOrEqual(open + 0.5);
    expect(isMonotonic(folded, false)).toBe(true);
    expect(folded.at(-1)).toBeCloseTo(closed, 0);
    // The gap to the card stays what it is at rest on every frame.
    const gaps = [...unfold, ...fold].map((frame) => frame.gap);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.5);
  });

  it("jumps to its end without motion when the system asks for less motion", async () => {
    await cdp().send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    const { unfold } = await foldFrames();
    const [closed] = unfold.map((frame) => frame.height);
    const open = unfold.at(-1)?.height;
    if (closed === undefined || open === undefined) throw new Error("No frame");
    expect(unfold.every((frame) => frame.height === closed || frame.height === open)).toBe(true);
  });
});

describe("the cancel zone at the foot of a ticket", () => {
  const takeaway = itemsService();
  it.each([
    ["a booking", "/pedagogique/2026-10-06", [myBooking(menu)], "réservation"],
    ["an order", "/aristide/2026-10-08", [myOrder(takeaway)], "commande"],
  ] as const)(
    "of %s grows to its question and back frame by frame, pushing the card without overlapping it",
    async (_, url, bookings, word) => {
      const { screen } = await renderRoute(
        `${url}?ticket=open`,
        sessionCache("user", [menu, takeaway], [...bookings]),
      );
      const ask = screen.getByRole("button", { name: `Annuler ma ${word}` });
      await expect.element(ask).toBeVisible();
      // Wait for the fold of the ticket to end.
      await new Promise((resolve) => {
        setTimeout(resolve, 600);
      });
      const ticket = screen.getByRole("region", { name: `Votre ${word}` }).element();
      const card = ticket.nextElementSibling;
      const zone = ask.element().closest("[class*=zone]");
      if (card === null || zone === null) throw new Error("No card or zone");
      const read = () => ({
        zone: zone.getBoundingClientRect().height,
        gap: card.getBoundingClientRect().top - ticket.getBoundingClientRect().bottom,
      });
      const asked = await framesDuring(read, () => ask.click());
      const kept = await framesDuring(read, () =>
        screen.getByRole("button", { name: `Garder ma ${word}` }).click(),
      );
      for (const [frames, growing] of [
        [asked, true],
        [kept, false],
      ] as const) {
        const heights = frames.map((frame) => frame.zone);
        const [from] = heights;
        const to = heights.at(-1);
        if (from === undefined || to === undefined) throw new Error("No frame");
        expect(growing ? to > from : to < from).toBe(true);
        expect(isMonotonic(heights, growing)).toBe(true);
        expect(Math.max(...heights)).toBeLessThanOrEqual(Math.max(from, to) + 0.5);
        expect(
          heights.filter(
            (height) => height > Math.min(from, to) + 1 && height < Math.max(from, to) - 1,
          ).length,
        ).toBeGreaterThan(3);
        const gaps = frames.map((frame) => frame.gap);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.5);
      }
    },
  );
});
