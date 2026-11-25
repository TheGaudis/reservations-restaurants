import { expect, it } from "vitest";

import {
  bookingProblems,
  guestsOf,
  OBSERVATION_MAX_LENGTH,
} from "@/features/booking/booking-rules";
import { intl } from "@/intl/intl";

const EMPTY = { students: null, staff: null, externals: null, observation: "" };
const NONE = "Indiquez au moins une personne.";

it("counts an emptied counter as 0", () => {
  expect(guestsOf({ ...EMPTY, staff: 2 })).toStrictEqual({ students: 0, staff: 2, externals: 0 });
});

it.each([
  ["no one", EMPTY, 8, NONE],
  ["zeros", { ...EMPTY, students: 0, staff: 0 }, 8, NONE],
  ["one person", { ...EMPTY, externals: 1 }, 8, undefined],
  ["as many as the seats left", { ...EMPTY, students: 5, staff: 3 }, 8, undefined],
  [
    "more than the seats left",
    { ...EMPTY, students: 5, staff: 3, externals: 1 },
    8,
    "8 couverts au maximum (places restantes ce jour-là).",
  ],
  [
    "two people for one seat left",
    { ...EMPTY, students: 2 },
    1,
    "1 couvert au maximum (places restantes ce jour-là).",
  ],
])("%s: the counters say %s", (_, values, max, message) => {
  const problems = bookingProblems(intl, values, max);
  expect(problems?.fields).toStrictEqual(
    message === undefined ? undefined : { students: message, staff: message, externals: message },
  );
});

it("adds the account's own seat to the counters", () => {
  const own = { students: 0, staff: 1, externals: 0 };
  expect(guestsOf({ ...EMPTY, staff: 1, externals: 2 }, own)).toStrictEqual({
    students: 0,
    staff: 2,
    externals: 2,
  });
});

it.each([
  ["no guest", EMPTY, 8, undefined],
  ["guests up to the seats left", { ...EMPTY, externals: 7 }, 8, undefined],
  [
    "one guest too many",
    { ...EMPTY, externals: 8 },
    8,
    "8 couverts au maximum (places restantes ce jour-là).",
  ],
])("with the account's own seat, %s: the counters say %s", (_, values, max, message) => {
  const own = { students: 1, staff: 0, externals: 0 };
  const problems = bookingProblems(intl, values, max, own);
  expect(problems?.fields).toStrictEqual(
    message === undefined ? undefined : { students: message, staff: message, externals: message },
  );
});

it.each([
  [OBSERVATION_MAX_LENGTH, undefined],
  [OBSERVATION_MAX_LENGTH + 1, "300 caractères au plus."],
])("an observation of %i characters: %s", (length, message) => {
  const values = { ...EMPTY, students: 1, observation: ` ${"a".repeat(length)} ` };
  expect(bookingProblems(intl, values, 8)?.fields.observation).toBe(message);
});
