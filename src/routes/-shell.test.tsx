import { ConvexReactClient } from "convex/react";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";
import { myBooking, myOrder } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { fillService, sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock; the test of the minute tick moves the intervals too.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, "visibilityState");
});

/** The tab goes to the background, or comes back. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("a page left open", () => {
  // Tuesday 6 October 2026, bookings closing at 10:00 in Paris.
  const menu = menuService(3);

  function serviceCache() {
    const cache = sessionCache(null, [menu]);
    fillService(cache, "pedagogique", menu.date, menu);
    return cache;
  }

  it("reads the clock again when the tab comes back: a service that closed meanwhile is closed", async () => {
    const { screen } = await renderRoute("/pedagogique/2026-10-06", serviceCache());
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .toBeVisible();

    setVisibility("hidden");
    vi.setSystemTime(menu.closesAt);
    // Still the page of the morning while nobody looks at it.
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .toBeVisible();
    setVisibility("visible");
    await expect
      .element(screen.getByText(/^Les réservations en ligne sont closes depuis le /u))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .not.toBeInTheDocument();
  });

  it("knows that today's service is past on a tab resumed the next morning", async () => {
    const today = { ...menuService(3, TODAY), closesAt: TEST_NOW + 3600 * 1000 };
    const { screen } = await renderRoute(`/pedagogique/${TODAY}`, sessionCache(null, [today]));
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .toBeVisible();

    setVisibility("hidden");
    vi.setSystemTime(TEST_NOW + 24 * 3600 * 1000);
    setVisibility("visible");
    await expect.element(screen.getByText("Ce service est passé.")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .not.toBeInTheDocument();
  });

  it("reads the clock again every minute while it shows", async () => {
    const { screen } = await renderRoute("/pedagogique/2026-10-06", serviceCache());
    await expect
      .element(screen.getByRole("link", { name: "Se connecter pour réserver" }))
      .toBeVisible();
    vi.setSystemTime(menu.closesAt);
    vi.advanceTimersByTime(60_000);
    await expect
      .element(screen.getByText(/^Les réservations en ligne sont closes depuis le /u))
      .toBeVisible();
  });
});

describe("announcement of a page", () => {
  const menu = menuService(22);
  const TITLE = /^Réservations · Restaurants pédagogiques$/u;

  it("titles the tab after the first page and leaves the focus alone", async () => {
    const { screen } = await renderRoute("/", sessionCache(null));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
      .toBeInTheDocument();
    await expect.poll(() => document.title).toMatch(TITLE);
    expect(document.activeElement).toBe(document.body);
  });

  it("titles the tab after each page and moves the focus to its heading", async () => {
    const cache = sessionCache("user", [menu]);
    fillService(cache, "pedagogique", menu.date, menu);
    const { screen } = await renderRoute("/", cache);
    await screen.getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique/u }).click();
    const day = screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" });
    await expect.element(day).toHaveFocus();
    expect(document.title).toBe(
      "mardi 6 octobre 2026 · Restaurant Pédagogique · Restaurants pédagogiques",
    );

    await screen.getByRole("link", { name: "Prochains services" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
      .toHaveFocus();
    expect(document.title).toMatch(TITLE);
  });

  it("leaves the focus on the filter when it changes the agenda of the same page", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, [menu]));
    const aristide = screen
      .getByRole("group", { name: "Restaurant affiché" })
      .getByRole("link", { name: "Aristide" });
    await aristide.click();
    await expect.poll(() => router.state.location.searchStr).toBe("?restaurant=aristide");
    await expect.element(aristide).toHaveFocus();
  });
});

describe("the first page", () => {
  it("opened on an anchor, shows once its fonts are loaded, so that the anchor stays where it scrolled", async () => {
    let fontsArrive = () => {};
    const fonts = new Promise<FontFace[]>((resolve) => {
      fontsArrive = () => resolve([]);
    });
    const load = vi.spyOn(document.fonts, "load").mockReturnValue(fonts);
    try {
      const { screen, router } = await renderRoute(
        "/#date-2026-10-06",
        sessionCache(null, [menuService(22)]),
      );
      await expect.poll(() => load.mock.calls.length).toBe(2);
      expect(router.state.status).toBe("pending");
      expect(screen.getByRole("region", { name: "Prochains services" }).query()).toBeNull();
      fontsArrive();
      await expect
        .element(screen.getByRole("region", { name: "Prochains services" }))
        .toBeVisible();
    } finally {
      load.mockRestore();
    }
  });
});

describe("the first page, opened without an anchor", () => {
  it("does not wait for its fonts", async () => {
    const load = vi.spyOn(document.fonts, "load").mockReturnValue(new Promise(() => {}));
    try {
      const { screen } = await renderRoute("/", sessionCache(null, [menuService(22)]));
      await expect
        .element(screen.getByRole("region", { name: "Prochains services" }))
        .toBeVisible();
      expect(load).not.toHaveBeenCalled();
    } finally {
      load.mockRestore();
    }
  });
});

describe("bookings that cannot be read", () => {
  const menu = menuService(22);

  it("says so on the account page, and reads them again on « Réessayer »", async () => {
    const cache = sessionCache("user");
    let answer = (): MyBooking[] => {
      throw new Error("network");
    };
    cache.removeQueries({ queryKey: myBookingsQuery.queryKey });
    cache.setQueryDefaults(myBookingsQuery.queryKey, { queryFn: () => answer() });
    const { screen } = await renderRoute("/me", cache);
    const section = screen.getByRole("region", { name: "Réservations passées" });
    await expect
      .element(
        section.getByRole("alert").getByText(/^Vos réservations n'ont pas pu être chargées\./u),
      )
      .toBeVisible();
    // The rest of the page still works.
    await expect.element(screen.getByRole("textbox", { name: "Nom et prénom" })).toBeVisible();

    answer = () => [myBooking(menuService(3, "2026-09-29"))];
    await section.getByRole("button", { name: "Réessayer" }).click();
    await expect.element(section.getByText("mardi 29 septembre 2026")).toBeVisible();
    await expect.element(section.getByRole("alert")).not.toBeInTheDocument();
  });

  it("says so in one line on the home page, keeps the agenda, and reads them again on « Réessayer »", async () => {
    const cache = sessionCache("user", [menu]);
    let answer = (): MyBooking[] => {
      throw new Error("network");
    };
    cache.removeQueries({ queryKey: myBookingsQuery.queryKey });
    cache.setQueryDefaults(myBookingsQuery.queryKey, { queryFn: () => answer() });
    const { screen } = await renderRoute("/", cache);
    const alert = screen.getByRole("alert");
    await expect.element(alert).toHaveTextContent("Vos réservations n'ont pas pu être chargées.");
    await expect
      .element(screen.getByRole("region", { name: "Vos réservations" }))
      .not.toBeInTheDocument();
    await expect
      .element(
        screen
          .getByRole("region", { name: "Prochains services" })
          .getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique/u }),
      )
      .toBeVisible();

    answer = () => [myBooking(menu)];
    await screen.getByRole("button", { name: "Réessayer" }).click();
    await expect
      .element(screen.getByRole("region", { name: "Vos réservations" }).getByRole("listitem"))
      .toBeVisible();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  });

  it("says so on the service page instead of the booking block, and keeps the rest of the page", async () => {
    const cache = sessionCache("user", [menu]);
    // No answer for `bookings.mine`: the query fails, as it does when the backend cannot be reached.
    cache.removeQueries({ queryKey: myBookingsQuery.queryKey });
    const { screen } = await renderRoute("/pedagogique/2026-10-06", cache);
    await expect
      .element(
        screen.getByRole("alert").getByText(/^Vos réservations n'ont pas pu être chargées\./u),
      )
      .toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Réessayer" })).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("8 places restantes")).toBeVisible();
  });
});

describe("profile the backend refuses", () => {
  async function save(error: unknown) {
    vi.spyOn(ConvexReactClient.prototype, "mutation").mockRejectedValue(error);
    const { screen } = await renderRoute("/me", sessionCache("user"));
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    return screen;
  }

  it.each([
    ["name", "Nom et prénom", "Indiquez vos nom et prénom, en 80 caractères au plus."],
    ["className", "Classe ou service", "40 caractères au plus."],
  ])("shows a refusal about %s under its field", async (field, label, message) => {
    const screen = await save(new ConvexError({ code: "invalidProfile", field }));
    const input = screen.getByRole("textbox", { name: label });
    await expect.element(input).toHaveAttribute("aria-invalid", "true");
    await expect.element(input).toHaveAccessibleDescription(new RegExp(`^${message}`, "u"));
  });

  it.each([
    [
      "an expired session",
      new ConvexError({ code: "unauthenticated" }),
      "Votre session a expiré. Reconnectez-vous, puis réessayez.",
    ],
    [
      "a network failure",
      new Error("network"),
      "Le profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.",
    ],
  ])("says so for %s", async (_, error, message) => {
    const screen = await save(error);
    await expect.element(screen.getByText(message)).toBeVisible();
  });
});

describe("the foot of a page", () => {
  const LIVE = "Les places restantes se mettent à jour en direct, sans recharger la page.";
  const menu = menuService();
  const takeaway = itemsService();
  const today = { ...menuService(22, TODAY), closesAt: TEST_NOW - 1 };
  const services: Service[] = [
    menu,
    takeaway,
    today,
    menuService(22, "2026-09-29"),
    { ...menuService(22, "2026-10-07"), status: "cancelled" },
  ];

  it.each<[string, string, Role | null, MyBooking[], boolean]>([
    ["the home page", "/", null, [], true],
    ["a menu day", "/pedagogique/2026-10-06", null, [], true],
    ["a menu day to book", "/pedagogique/2026-10-06", "user", [], true],
    // The ticket says the booking: the page counts nothing.
    ["a menu day booked", "/pedagogique/2026-10-06", "user", [myBooking(menu)], false],
    ["a menu day past its cutoff", `/pedagogique/${TODAY}`, "user", [], false],
    ["a past menu day", "/pedagogique/2026-09-29", "user", [], false],
    ["a cancelled menu day", "/pedagogique/2026-10-07", "user", [], false],
    ["a takeaway day", "/aristide/2026-10-08", null, [], true],
    ["a takeaway day to order", "/aristide/2026-10-08", "user", [], true],
    ["a takeaway day ordered", "/aristide/2026-10-08", "user", [myOrder(takeaway)], false],
    // The list is the form again, with its stock lines.
    [
      "an order being changed",
      "/aristide/2026-10-08?change=true",
      "user",
      [myOrder(takeaway)],
      true,
    ],
    ["the account page", "/me", "user", [], false],
    ["the sign-in page", "/sign-in", null, [], false],
    ["a page not found", "/nowhere/at/all", null, [], false],
    ["a day that is not a date", "/pedagogique/someday", null, [], false],
    ["the staff planning", "/staff", "staff", [], false],
  ])(
    "on %s (%s, signed in as %s), says that counts follow live: %s",
    async (_, url, who, bookings, said) => {
      const { screen } = await renderRoute(url, sessionCache(who, services, bookings));
      // Once the page has its title, the foot is final.
      await expect
        .element(screen.getByRole("main").getByRole("heading", { level: 1 }))
        .toBeInTheDocument();
      const notes = () => screen.getByRole("contentinfo").getByText(LIVE).elements().length;
      await expect.poll(notes).toBe(said ? 1 : 0);
      await new Promise((resolve) => {
        setTimeout(resolve, 100);
      });
      expect(notes()).toBe(said ? 1 : 0);
    },
  );
});

describe("the foot of the page and what the site measures", () => {
  it("leads to the privacy page, which offers nothing to refuse while nothing is measured", async () => {
    const { screen } = await renderRoute("/", sessionCache(null));
    const foot = screen.getByRole("contentinfo");
    // No project key in a test: no flag is on, so no support widget to open.
    await expect.element(foot.getByRole("link", { name: "Confidentialité" })).toBeVisible();
    await expect
      .element(foot.getByRole("button", { name: "Signaler un problème" }))
      .not.toBeInTheDocument();
    await foot.getByRole("link", { name: "Confidentialité" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Confidentialité" }))
      .toBeVisible();
    await expect.element(screen.getByText(/remplacés par des astérisques/)).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Refuser les mesures" }))
      .not.toBeInTheDocument();
  });
});
