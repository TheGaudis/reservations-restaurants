import { expect, it } from "vitest";

import {
  bookingOf,
  personOf,
  staffBookingProblems,
  typesName,
  type PersonKind,
  type StaffBookingValues,
} from "@/features/staff/staff-booking-rules";
import { intl } from "@/intl/intl";
import { SAMPLE_ACCOUNTS } from "@/test/staff-services";

const [ACCOUNT] = SAMPLE_ACCOUNTS;
if (ACCOUNT === undefined) throw new Error("missing account");

const VALUES: StaffBookingValues = {
  name: "",
  className: "",
  account: null,
  students: 2,
  staff: null,
  externals: null,
  observation: "",
};

it.each([
  ["new", null, true],
  ["new", ACCOUNT, false],
  ["typed", null, true],
  ["account", null, false],
] as const)(
  "a %s booking with account %o carries the typed name: %s",
  (kind, account, expected) => {
    expect(typesName(kind, { account })).toBe(expected);
  },
);

it.each<
  [string, Partial<StaffBookingValues>, PersonKind, Partial<Record<string, string>> | undefined]
>([
  ["a typed name", { name: "Zoé Petit" }, "new", undefined],
  ["no name and no account", {}, "new", { name: "Indiquez le nom de la personne." }],
  ["blanks only", { name: "   " }, "typed", { name: "Indiquez le nom de la personne." }],
  ["an account and no name", { account: ACCOUNT }, "new", undefined],
  ["a booking of an account", {}, "account", undefined],
  [
    "a name over 80 characters",
    { name: "a".repeat(81) },
    "new",
    { name: "80 caractères au plus." },
  ],
  [
    "a class over 40 characters",
    { name: "Zoé Petit", className: "a".repeat(41) },
    "typed",
    { className: "40 caractères au plus." },
  ],
  [
    "nobody",
    { name: "Zoé Petit", students: null },
    "new",
    {
      students: "Indiquez au moins une personne.",
      staff: "Indiquez au moins une personne.",
      externals: "Indiquez au moins une personne.",
    },
  ],
])("%s: %o", (_, values, kind, expected) => {
  expect(staffBookingProblems(intl, { ...VALUES, ...values }, 8, kind)?.fields).toStrictEqual(
    expected,
  );
});

it.each([
  [
    "the trimmed name and class without an account",
    { ...VALUES, name: " Zoé Petit ", className: " 1 CAP " },
    { name: "Zoé Petit", className: "1 CAP" },
  ],
  [
    "the account alone once one is picked",
    { ...VALUES, name: "Cam", account: ACCOUNT },
    { account: ACCOUNT.id },
  ],
])("sends %s", (_, values, expected) => {
  expect(personOf(values)).toStrictEqual(expected);
});

it("sends the people and the trimmed remark", () => {
  expect(bookingOf({ ...VALUES, externals: 1, observation: " Sans gluten " })).toStrictEqual({
    guests: { students: 2, staff: 0, externals: 1 },
    observation: "Sans gluten",
  });
});
