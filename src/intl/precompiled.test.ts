import { expect, it } from "vitest";

import { notInCatalogue, notPrecompiled } from "@/intl/precompiled";

const COMPILED =
  'x({id:`service.book`,defaultMessage:[{type:0,value:`Réserver`}]}),y({id:"me.title",defaultMessage:[]})';

it.each([
  [
    "compiled, in any quotes and any chunk",
    ["service.book", "me.title"],
    ["let a=1", COMPILED],
    [],
  ],
  [
    "left as a string",
    ["service.book", "home.title"],
    [COMPILED, "x({id:`home.title`,defaultMessage:`Réservations`})"],
    ["home.title"],
  ],
  ["missing from the build", ["service.gone"], [COMPILED], ["service.gone"]],
  ["only a prefix of a compiled id", ["service"], [COMPILED], ["service"]],
  [
    "matched as text, not as a pattern",
    ["service.book"],
    [COMPILED.replace("service.book", "serviceXbook")],
    ["service.book"],
  ],
])("reports an id that is %s", (_, ids, chunks, expected) => {
  expect(notPrecompiled(ids, chunks)).toStrictEqual(expected);
});

it.each([
  ["held as an AST", ["me.title"], { "me.title": [{ type: 0, value: "Mi Konto" }] }, []],
  ["missing", ["me.title", "home.title"], { "me.title": [] }, ["home.title"]],
  ["left as a string", ["me.title"], { "me.title": "Mi Konto" }, ["me.title"]],
  ["in no catalogue at all", ["me.title"], undefined, ["me.title"]],
])("reports a translation %s", (_, ids, catalogue, expected) => {
  expect(notInCatalogue(ids, catalogue)).toStrictEqual(expected);
});
