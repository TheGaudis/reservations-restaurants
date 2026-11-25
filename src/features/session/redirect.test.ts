import * as v from "valibot";
import { expect, it } from "vitest";

import { isInAppPath, RedirectSearch } from "@/features/session/redirect";

it.each([
  ["/", true],
  ["/me", true],
  ["/aristide/2026-10-06/book", true],
  ["/pedagogique?view=month&period=2026-10-13", true],
  ["", false],
  ["me", false],
  ["//evil.example", false],
  ["/\\evil.example", false],
  ["/me\\..", false],
  ["https://evil.example/me", false],
  ["javascript:alert(1)", false],
  ["/me\nSet-Cookie: x", false],
])("%j is an in-app path: %s", (text, expected) => {
  expect(isInAppPath(text)).toBe(expected);
});

it.each([
  [{ redirect: "/me" }, "/me"],
  [{ redirect: "//evil.example" }, undefined],
  [{ redirect: 12 }, undefined],
  [{}, undefined],
])("the search %j comes back to %s", (search, redirect) => {
  expect(v.parse(RedirectSearch, search).redirect).toBe(redirect);
});
