import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import { servicesFromQuery } from "@/features/services/services-query";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { aristideService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";
import { fontsLoaded } from "@/ui/fonts";

import styles from "@/features/shell/PagePending.module.css";

// The loaders read « today » and « now » from the clock: Monday 5 October 2026, 9:30 in Paris.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const services = [menuService(22), aristideService()];

/** Top of the first element `selector` matches in the page, in CSS px. */
function topOf(selector: string): number {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`Nothing matches ${selector}`);
  return element.getBoundingClientRect().top;
}

describe("the home page while it loads", () => {
  it.each([
    ["a phone", 390, 844],
    ["a wide screen", 1280, 900],
  ])(
    "keeps, on %s, the title and the first row of a visitor where the page draws them",
    async (_, width, height) => {
      await page.viewport(width, height);
      // As on any page after the first: a font that arrives rewraps the text and moves what is measured here.
      await fontsLoaded();
      // The services arrive late: the router shows the pending state of the page meanwhile.
      const cache = sessionCache(null, services);
      const key = servicesFromQuery(TODAY).queryKey;
      const coming = cache.getQueryData(key);
      cache.removeQueries({ queryKey: key });
      let arrive = () => {};
      cache.setQueryDefaults(key, {
        queryFn: () =>
          new Promise((resolve) => {
            arrive = () => resolve(coming);
          }),
      });
      const { screen } = await renderRoute("/", cache);
      await expect
        .poll(() => document.querySelector('main[aria-busy="true"]'), { timeout: 3000 })
        .not.toBeNull();
      // The card of the site, as the page draws it for a visitor.
      await expect.element(screen.getByText("Lycée professionnel Aristide Briand")).toBeVisible();
      const pendingTitle = topOf(`.${styles["agendaTitle"]}`);
      const pendingRow = topOf(`.${styles["row"]}`);

      arrive();
      await expect
        .element(screen.getByRole("heading", { name: "Prochains services" }))
        .toBeVisible();
      expect(Math.abs(topOf("#home-agenda") - pendingTitle)).toBeLessThanOrEqual(2);
      expect(Math.abs(topOf('[id^="service-"]') - pendingRow)).toBeLessThanOrEqual(2);
    },
  );
});
