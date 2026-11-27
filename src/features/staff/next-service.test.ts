import { describe, expect, it } from "vitest";

import {
  filterDays,
  knownFilters,
  pinnedDays,
  type PinnedDays,
  type DayFilters,
} from "@/features/staff/next-service";

interface Day {
  id: string;
  date: string;
  restaurant: string;
  status: "draft" | "open" | "cancelled";
  following: boolean;
}

const day = (
  id: string,
  restaurant: string,
  status: Day["status"] = "open",
  following = false,
  date = "2026-10-06",
): Day => ({ id, date, restaurant, status, following });

// In date order, as `services.staffList` answers.
const cancelledFollowed = day("cancelled-followed", "pedagogique", "cancelled", true, "2026-10-05");
const draftFollowed = day("draft-followed", "pedagogique", "draft", true, "2026-10-05");
const aristide = day("aristide", "aristide");
const pedagogique = day("pedagogique", "pedagogique");
const pedagogiqueFollowed = day("pedagogique-followed", "pedagogique", "open", true);
const aristideFollowed = day("aristide-followed", "aristide", "open", true, "2026-10-07");
const laterFollowed = day("later-followed", "pedagogique", "open", true, "2026-10-08");

const ALL = [
  cancelledFollowed,
  draftFollowed,
  aristide,
  pedagogique,
  aristideFollowed,
  laterFollowed,
];

describe("pinnedDays", () => {
  it.each<[string, Day[], PinnedDays<Day>]>([
    ["nothing without days", [], { next: [], followed: undefined }],
    [
      "both restaurants of the soonest date, then the first later day followed",
      ALL,
      { next: [aristide, pedagogique], followed: aristideFollowed },
    ],
    [
      "one restaurant that date, nothing followed",
      [aristide],
      { next: [aristide], followed: undefined },
    ],
    [
      "both restaurants in the order given, whatever the order of the answer",
      [pedagogique, aristide],
      { next: [aristide, pedagogique], followed: undefined },
    ],
    [
      "no second card when the soonest day is followed",
      [pedagogiqueFollowed, aristideFollowed],
      { next: [pedagogiqueFollowed], followed: undefined },
    ],
    [
      "no second card when one restaurant of the soonest date is followed",
      [aristide, pedagogiqueFollowed, laterFollowed],
      { next: [aristide, pedagogiqueFollowed], followed: undefined },
    ],
    [
      "past the drafts and the cancelled days, even followed",
      [cancelledFollowed, draftFollowed, pedagogique],
      { next: [pedagogique], followed: undefined },
    ],
    [
      "nothing when every day is cancelled or a draft",
      [cancelledFollowed, draftFollowed],
      { next: [], followed: undefined },
    ],
  ])("%s", (_, days, expected) => {
    expect(pinnedDays(days, ["aristide", "pedagogique"])).toStrictEqual(expected);
  });
});

describe("filterDays", () => {
  it.each<[string, DayFilters, Day[]]>([
    ["every day without a filter", {}, ALL],
    [
      "the followed days, drafts and cancelled ones included",
      { days: "mine" },
      [cancelledFollowed, draftFollowed, aristideFollowed, laterFollowed],
    ],
    ["the days of a restaurant", { at: "aristide" }, [aristide, aristideFollowed]],
    ["both at once", { days: "mine", at: "aristide" }, [aristideFollowed]],
  ])("%s", (_, filters, expected) => {
    expect(filterDays(ALL, filters)).toStrictEqual(expected);
  });
});

describe("knownFilters", () => {
  it.each<[string, DayFilters, DayFilters]>([
    [
      "keeps a known restaurant",
      { days: "mine", at: "aristide" },
      { days: "mine", at: "aristide" },
    ],
    ["drops an unknown one", { days: "mine", at: "ailleurs" }, { days: "mine", at: undefined }],
    ["keeps no filter", {}, {}],
  ])("%s", (_, filters, expected) => {
    expect(knownFilters(filters, ["pedagogique", "aristide"])).toStrictEqual(expected);
  });
});
