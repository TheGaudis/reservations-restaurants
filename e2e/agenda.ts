import type { Page } from "@playwright/test";

import type { IsoDate } from "@/domain/paris";
import { formatLongDate } from "@/intl/dates";

const NAMES: Record<string, string> = {
  aristide: "Aristide",
  pedagogique: "Restaurant Pédagogique",
};

/**
 * Opens the agenda of the home page on the services of `restaurant`, with the month of `date` unfolded: the days of
 * the tests are centuries ahead, where the agenda folds every month.
 */
export async function openAgendaAt(page: Page, restaurant: string, date: IsoDate): Promise<void> {
  const months = encodeURIComponent(JSON.stringify([date.slice(0, 7)]));
  await page.goto(`./?restaurant=${restaurant}&months=${months}`);
}

/**
 * The row of the agenda of `restaurant` on `date`, whose whole surface is one link, by its accessible name:
 * « mardi 6 mars 2931, Restaurant Pédagogique, sur place : réserver ».
 */
export function agendaRow(page: Page, restaurant: string, date: IsoDate, state: string) {
  const mode = state.startsWith("command") ? "à emporter" : "sur place";
  return page.getByRole("region", { name: "Prochains services" }).getByRole("link", {
    name: `${formatLongDate(date)}, ${NAMES[restaurant] ?? restaurant}, ${mode} : ${state}`,
  });
}
