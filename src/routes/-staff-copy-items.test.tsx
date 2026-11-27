import type { QueryClient } from "@tanstack/react-query";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  copySourcesQuery,
  staffServiceQuery,
  type CopySource,
} from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { sessionCache, withDrafts } from "@/test/session";
import { copySource, itemsDraft, listed, staffItem } from "@/test/staff-services";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const DAY = "/staff/aristide/2026-10-09";
const COPY = `${DAY}/items/copy`;

const SOURCES = [
  copySource("2026-10-06", ["Lasagnes", "Bowl végétarien"]),
  copySource("2026-09-29", ["Tajine"], { status: "cancelled", theme: "Maroc" }),
];

/** Staff signed in, a takeaway draft of Aristide on Friday 9 October with one item, and `sources` before it. */
function withCopySources(sources: CopySource[]): QueryClient {
  const draft = itemsDraft([staffItem("Cookie", { price: 150, stock: 20 })]);
  const cache = withDrafts(sessionCache("staff"), [listed(draft)]);
  cache.setQueryData(staffServiceQuery(draft.restaurant, draft.date).queryKey, draft);
  cache.setQueryData(copySourcesQuery("aristide", "2026-10-09").queryKey, sources);
  return cache;
}

describe("copying the items of an earlier takeaway day", () => {
  it("is offered beside « Ajouter un plat » on the day page", async () => {
    const { screen, router } = await renderRoute(DAY, withCopySources(SOURCES));
    await screen
      .getByRole("main")
      .getByRole("link", { name: "Reprendre les plats d'un jour précédent" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe(COPY);
    await expect
      .element(
        screen.getByRole("heading", { level: 1, name: "Reprendre les plats d'un jour précédent" }),
      )
      .toBeVisible();
  });

  it("lists the earlier days with their dishes, and copies one onto the day", async () => {
    const calls = mockMutations(() => 2);
    const { screen, router } = await renderRoute(COPY, withCopySources(SOURCES));
    const main = screen.getByRole("main");
    await expect.element(main.getByText("Lasagnes et Bowl végétarien")).toBeVisible();
    await expect.element(main.getByText("Tajine")).toBeVisible();
    await expect.element(main.getByText("Maroc")).toBeVisible();
    await expect.element(main.getByText("Annulé")).toBeVisible();
    await main.getByRole("button", { name: "Reprendre les plats du mardi 6 octobre 2026" }).click();
    await expect
      .poll(() => calls)
      .toEqual([
        [
          "items:copyFrom",
          { serviceId: itemsDraft().id, fromServiceId: "service-items-2026-10-06" },
        ],
      ]);
    await expect.poll(() => router.state.location.pathname).toBe(DAY);
    await expect.element(screen.getByText("2 plats repris du mardi 6 octobre 2026.")).toBeVisible();
  });

  it("says so when the restaurant has no earlier takeaway day", async () => {
    const { screen } = await renderRoute(COPY, withCopySources([]));
    await expect
      .element(
        screen.getByText(
          "Aucun jour de plats à emporter avant celui-ci n'a de plats à reprendre. Ajoutez-les un par un.",
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Reprendre/u }))
      .not.toBeInTheDocument();
  });

  it("stays on the page and says why when the copy is refused", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "sourceEmpty" });
    });
    const { screen, router } = await renderRoute(COPY, withCopySources(SOURCES));
    await screen
      .getByRole("button", { name: "Reprendre les plats du mardi 6 octobre 2026" })
      .click();
    await expect
      .element(
        screen.getByText("Ce jour n'a plus de plats à reprendre. Choisissez-en un autre.").first(),
      )
      .toBeVisible();
    expect(router.state.location.pathname).toBe(COPY);
  });
});
