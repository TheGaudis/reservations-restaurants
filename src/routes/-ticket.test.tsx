import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cdp, page } from "vitest/browser";

import { myBooking } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { menuService } from "@/test/services";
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
