import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

import preview from "../../../.storybook/preview";

const CHOICES = [
  { slug: undefined, label: "Tous" },
  { slug: "aristide", label: "Aristide" },
  { slug: "pedagogique", label: "Restaurant Pédagogique" },
] as const;

function FilterDemo({ current }: { current: string | undefined }) {
  return (
    <SegmentedLinks aria-label="Restaurant affiché" size="small">
      {CHOICES.map((choice) => (
        <SegmentLink
          key={choice.label}
          to="/"
          search={{ restaurant: choice.slug }}
          current={choice.slug === current}
        >
          {choice.label}
        </SegmentLink>
      ))}
    </SegmentedLinks>
  );
}

const meta = preview.meta({ component: FilterDemo, args: { current: undefined } });

/** A filter kept in the URL, both restaurants shown: « Tous » is current. */
export const AllCurrent = meta.story({ globals: { accent: "r1" } });

/** One restaurant chosen: its segment is current and carries the check. */
export const OneCurrent = meta.story({
  args: { current: "pedagogique" },
  globals: { accent: "r2" },
});
