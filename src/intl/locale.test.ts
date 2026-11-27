import { afterEach, describe, expect, it, vi } from "vitest";

import { chooseLocale, parseLocale, storedLocale } from "@/intl/locale";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseLocale", () => {
  it.each([
    ["fr", "fr"],
    ["gsw", "gsw"],
    [null, "fr"],
    ["", "fr"],
    ["de", "fr"],
    ["GSW", "fr"],
  ])("%s → %s", (value, expected) => {
    expect(parseLocale(value)).toBe(expected);
  });
});

describe("storedLocale", () => {
  it("is French outside a page", () => {
    expect(storedLocale()).toBe("fr");
  });

  it("reads the choice of the device", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "gsw" } });
    expect(storedLocale()).toBe("gsw");
  });

  it("is French when storage is blocked", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new DOMException("blocked", "SecurityError");
        },
      },
    });
    expect(storedLocale()).toBe("fr");
  });
});

describe("chooseLocale", () => {
  it("stores the choice, then reloads the page", () => {
    const calls: string[] = [];
    vi.stubGlobal("window", {
      localStorage: { setItem: (key: string, value: string) => calls.push(`${key}=${value}`) },
      location: { reload: () => calls.push("reload") },
    });
    chooseLocale("gsw");
    expect(calls).toStrictEqual(["locale=gsw", "reload"]);
  });

  it("still reloads when storage is blocked", () => {
    const reload = vi.fn();
    vi.stubGlobal("window", {
      localStorage: {
        setItem: () => {
          throw new DOMException("blocked", "SecurityError");
        },
      },
      location: { reload },
    });
    chooseLocale("fr");
    expect(reload).toHaveBeenCalledOnce();
  });
});
