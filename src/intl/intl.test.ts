import type { MessageDescriptor } from "react-intl";
import { expect, it } from "vitest";

it("types message ids from translations/fr.json", () => {
  const known: MessageDescriptor = { id: "common.action.cancel" };
  // @ts-expect-error: an id missing from translations/fr.json does not compile (src/intl/types.d.ts)
  const unknown: MessageDescriptor = { id: "common.action.unknown" };
  expect([known.id, unknown.id]).toStrictEqual(["common.action.cancel", "common.action.unknown"]);
});
