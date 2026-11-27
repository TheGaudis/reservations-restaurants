import { describe, expect, it } from "vitest";

import { scopeLabel } from "@/features/connect/scope-messages";
import { scopeView } from "@/features/connect/scopes";
import { intl } from "@/intl/intl";

describe("scopeView", () => {
  it.each([
    ["bookings:read", "user", true, false],
    ["bookings:write", "user", true, true],
    ["staff:read", "user", false, false],
    ["staff:write", "user", false, true],
    ["admin:read", "user", false, false],
    ["staff:read", "staff", true, false],
    ["staff:write", "staff", true, true],
    ["admin:read", "staff", false, false],
    ["admin:write", "staff", false, true],
    ["staff:write", "admin", true, true],
    ["admin:write", "admin", true, true],
    ["other:read", "user", true, false],
  ] as const)("%s for %s: available %s, writes %s", (name, role, available, writes) => {
    expect(scopeView(name, role)).toEqual({ name, available, writes });
  });
});

describe("scopeLabel", () => {
  it.each([
    ["bookings:read", "Voir les restaurants, les jours ouverts et vos réservations"],
    ["admin:write", "Changer le rôle d'un compte et les informations d'un restaurant"],
    ["account:read", "account:read"],
  ])("%s: %s", (name, label) => {
    expect(scopeLabel(intl, name)).toBe(label);
  });
});
