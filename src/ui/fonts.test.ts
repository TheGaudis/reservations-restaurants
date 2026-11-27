import { afterEach, describe, expect, it, vi } from "vitest";

import { fontsLoaded } from "@/ui/fonts";

/** Each family's load as a promise the test settles. */
function holdFonts() {
  const pending = new Map<string, { resolve: () => void; reject: () => void }>();
  vi.spyOn(document.fonts, "load").mockImplementation(
    (font) =>
      new Promise<FontFace[]>((resolve, reject) => {
        pending.set(font, { resolve: () => resolve([]), reject: () => reject(new Error(font)) });
      }),
  );
  return pending;
}

/** Follows whether `promise` has settled. */
function track(promise: Promise<void>): { done: boolean } {
  const state = { done: false };
  void promise.finally(() => {
    state.done = true;
  });
  return state;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("fontsLoaded", () => {
  it("waits for both families", async () => {
    const pending = holdFonts();
    const loaded = fontsLoaded();
    const state = track(loaded);
    expect([...pending.keys()]).toEqual(['1em "Work Sans"', '1em "Outfit"']);
    pending.get('1em "Work Sans"')?.resolve();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state.done).toBe(false);
    pending.get('1em "Outfit"')?.resolve();
    await expect(loaded).resolves.toBeUndefined();
  });

  it("gives up on a font that fails", async () => {
    const pending = holdFonts();
    const loaded = fontsLoaded();
    pending.get('1em "Outfit"')?.reject();
    await expect(loaded).resolves.toBeUndefined();
  });

  it("gives up on fonts that take longer than 1.5 s", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    holdFonts();
    const state = track(fontsLoaded());
    await vi.advanceTimersByTimeAsync(1499);
    expect(state.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(state.done).toBe(true);
  });
});
