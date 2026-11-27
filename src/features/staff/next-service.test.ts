import { describe, expect, it } from "vitest";

import {
  filterDays,
  knownFilters,
  nextService,
  type DayFilters,
} from "@/features/staff/next-service";

interface Day {
  id: string;
  restaurant: string;
  status: "draft" | "open" | "cancelled";
  following: boolean;
}

const day = (
  id: string,
  restaurant: string,
  status: Day["status"] = "open",
  following = false,
): Day => ({ id, restaurant, status, following });

// In date order, as `services.staffList` answers.
const cancelledFollowed = day("cancelled-followed", "pedagogique", "cancelled", true);
const draftFollowed = day("draft-followed", "pedagogique", "draft", true);
const pedagogique = day("pedagogique", "pedagogique");
const aristide = day("aristide", "aristide");
const aristideFollowed = day("aristide-followed", "aristide", "open", true);
const pedagogiqueFollowed = day("pedagogique-followed", "pedagogique", "open", true);

const ALL = [
  cancelledFollowed,
  draftFollowed,
  pedagogique,
  aristide,
  aristideFollowed,
  pedagogiqueFollowed,
];
const NONE_FOLLOWED = [pedagogique, aristide];

describe("nextService", () => {
  it.each<[string, Day[], Day | undefined]>([
    ["nothing without days", [], undefined],
    ["the first published day the caller follows", ALL, aristideFollowed],
    ["nothing followed: the first published day", NONE_FOLLOWED, pedagogique],
    [
      "past the drafts and the cancelled days, even followed",
      [cancelledFollowed, draftFollowed, pedagogique],
      pedagogique,
    ],
    [
      "nothing when every day is cancelled or a draft",
      [cancelledFollowed, draftFollowed],
      undefined,
    ],
  ])("%s", (_, days, expected) => {
    expect(nextService(days)).toStrictEqual(expected);
  });
});

describe("filterDays", () => {
  it.each<[string, DayFilters, Day[]]>([
    ["every day without a filter", {}, ALL],
    [
      "the followed days, drafts and cancelled ones included",
      { days: "mine" },
      [cancelledFollowed, draftFollowed, aristideFollowed, pedagogiqueFollowed],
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
