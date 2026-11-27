import { useLocation } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { renderWithProviders } from "@/test/render";
import { StoryRouter, storyRouter } from "@/test/story-router";
import { spread, widthsDuring } from "@/test/widths";
import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

const CHOICES = [
  { slug: undefined, label: "Tous" },
  { slug: "aristide", label: "Aristide" },
  { slug: "pedagogique", label: "Restaurant Pédagogique" },
] as const;

/** A filter kept in the URL, as the one of the home page: the current segment read from the search. */
function Filter() {
  const searchStr = useLocation({ select: (location) => location.searchStr });
  return (
    <SegmentedLinks aria-label="Restaurant affiché" size="small">
      {CHOICES.map((choice) => (
        <SegmentLink
          key={choice.label}
          to="/"
          search={{ restaurant: choice.slug }}
          replace
          resetScroll={false}
          current={searchStr === (choice.slug === undefined ? "" : `?restaurant=${choice.slug}`)}
        >
          {choice.label}
        </SegmentLink>
      ))}
    </SegmentedLinks>
  );
}

async function renderFilter() {
  const router = await storyRouter();
  const rendered = await renderWithProviders(
    <StoryRouter router={router}>
      <Filter />
    </StoryRouter>,
  );
  return { ...rendered, router };
}

describe("SegmentedLinks", () => {
  it("is a named group of links, each showing where it leads, the current one marked", async () => {
    const { screen } = await renderFilter();
    const group = screen.getByRole("group", { name: "Restaurant affiché" });
    await expect.element(group.getByRole("link")).toHaveLength(3);
    await expect.element(group.getByRole("link", { name: "Tous" })).toHaveAttribute("href", "/");
    await expect
      .element(group.getByRole("link", { name: "Aristide" }))
      .toHaveAttribute("href", "/?restaurant=aristide");
    await expect
      .element(group.getByRole("link", { name: "Tous" }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(group.getByRole("link", { name: "Aristide" }))
      .not.toHaveAttribute("aria-current");
  });

  it("moves the current segment with the URL, and the chosen one bounces once", async () => {
    const { screen, router } = await renderFilter();
    const aristide = screen.getByRole("link", { name: "Aristide" });
    await userEvent.click(aristide);
    await expect.poll(() => router.state.location.searchStr).toBe("?restaurant=aristide");
    await expect.element(aristide).toHaveAttribute("aria-current", "true");
    await expect.element(aristide).toHaveAttribute("data-pop");
    await expect
      .element(screen.getByRole("link", { name: "Tous" }))
      .not.toHaveAttribute("aria-current");
  });

  it("keeps its width, frame after frame, while the current segment moves", async () => {
    const { screen } = await renderFilter();
    const group = screen.getByRole("group", { name: "Restaurant affiché" }).element();
    const target = screen.getByRole("link", { name: "Restaurant Pédagogique" });
    await expect.element(target).toBeVisible();
    const widths = await widthsDuring(group, () => userEvent.click(target));
    await expect.element(target).toHaveAttribute("aria-current", "true");
    expect(spread(widths)).toBeLessThanOrEqual(0.5);
  });
});
