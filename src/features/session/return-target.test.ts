import { describe, expect, it } from "vitest";

import {
  forgetReturnTarget,
  readReturnTarget,
  rememberReturnTarget,
  type TargetStorage,
} from "@/features/session/return-target";

function memoryStorage(): TargetStorage & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

describe("the page to come back to after an emailed link", () => {
  it("is kept per flow, and forgotten once used", () => {
    const storage = memoryStorage();
    rememberReturnTarget("signUp", "/pedagogique/2026-10-06", storage);
    expect(readReturnTarget("signUp", storage)).toBe("/pedagogique/2026-10-06");
    expect(readReturnTarget("passwordRecovery", storage)).toBeUndefined();
    forgetReturnTarget("signUp", storage);
    expect(readReturnTarget("signUp", storage)).toBeUndefined();
    expect(storage.items.size).toBe(0);
  });

  it("is forgotten by a later request without one", () => {
    const storage = memoryStorage();
    rememberReturnTarget("signUp", "/me", storage);
    rememberReturnTarget("signUp", undefined, storage);
    expect(readReturnTarget("signUp", storage)).toBeUndefined();
  });

  it.each([
    ["/aristide/2026-10-07", "/aristide/2026-10-07"],
    ["//evil.example", undefined],
    ["https://evil.example/", undefined],
    ["", undefined],
  ])("read back from %j, is %j", (stored, expected) => {
    const storage = memoryStorage();
    storage.setItem("returnTarget.signUp", stored);
    expect(readReturnTarget("signUp", storage)).toBe(expected);
  });

  it("is missing, without an error, where the browser refuses storage", () => {
    const refusing: TargetStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(() => {
      rememberReturnTarget("signUp", "/me", refusing);
    }).not.toThrow();
    expect(readReturnTarget("signUp", refusing)).toBeUndefined();
  });

  it("is missing where there is no storage at all", () => {
    rememberReturnTarget("signUp", "/me", null);
    expect(readReturnTarget("signUp", null)).toBeUndefined();
  });
});
