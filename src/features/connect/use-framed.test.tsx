import { expect, it } from "vitest";

import { useFramed } from "@/features/connect/use-framed";
import { renderWithProviders } from "@/test/render";

function Probe() {
  return <output>{useFramed() ? "framed" : "top"}</output>;
}

// Vitest runs each browser test inside a frame of its runner page: the same place as a page framed by another site.
it("sees that the page is inside a frame", async () => {
  const { screen } = await renderWithProviders(<Probe />);
  await expect.element(screen.getByRole("status")).toHaveTextContent("framed");
});
