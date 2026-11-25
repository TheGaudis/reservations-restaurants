import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";
import { showToast, toastManager } from "@/ui/feedback/toast";
import { Toaster } from "@/ui/feedback/Toaster";

afterEach(() => {
  toastManager.close();
  vi.useRealTimers();
});

async function renderToaster() {
  const { screen } = await renderWithProviders(<Toaster />);
  // The viewport is in a portal, after the rendered container.
  const region = screen.getByRole("region", { name: "Notifications" });
  await expect.element(region).toBeInTheDocument();
  return { screen, region: region.element() };
}

// Toast roots on screen: a dialog, an alertdialog for an error (Base UI); a replaced toast is leaving.
function shownToasts() {
  return [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(
    (element) => element instanceof HTMLElement && !Object.hasOwn(element.dataset, "endingStyle"),
  );
}

describe("Toaster", () => {
  it("shows a toast added outside React in the « Notifications » region", async () => {
    const { screen, region } = await renderToaster();
    showToast("Réservation confirmée.");
    const toast = screen.getByRole("dialog", { name: "Réservation confirmée." });
    await expect.element(toast).toHaveAttribute("data-type", "success");
    expect(region.textContent).toBe("Réservation confirmée.");
    expect(region.getAttribute("aria-live")).toBe("polite");
  });

  it("announces an error at once, in an alert", async () => {
    const { screen } = await renderToaster();
    const message = "Le serveur est très sollicité : réessayez dans quelques secondes.";
    showToast(message, "error");
    const alert = screen.getByRole("alert");
    await expect.element(alert).toBeInTheDocument();
    expect(alert.element().textContent).toBe(message);
  });

  it("keeps one toast: a new one replaces the shown one", async () => {
    const { region } = await renderToaster();
    showToast("Réservation confirmée.");
    showToast("Réservation enregistrée.");
    await vi.waitFor(() => {
      expect(shownToasts()).toHaveLength(1);
    });
    // The replaced toast fades out, then leaves the region.
    await expect.poll(() => region.textContent).toBe("Réservation enregistrée.");
  });

  it("leaves after 3.5 s", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { region } = await renderToaster();
    showToast("Réservation confirmée.");
    await vi.waitFor(() => {
      expect(shownToasts()).toHaveLength(1);
    });
    vi.advanceTimersByTime(3499);
    expect(shownToasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    await vi.waitFor(() => {
      expect(shownToasts()).toHaveLength(0);
    });
    vi.useRealTimers();
    await expect.poll(() => region.textContent).toBe("");
  });

  it("never takes a click meant for the page below", async () => {
    const { region } = await renderToaster();
    showToast("Réservation confirmée.");
    await vi.waitFor(() => {
      expect(shownToasts()).toHaveLength(1);
    });
    expect(getComputedStyle(region).pointerEvents).toBe("none");
  });
});
