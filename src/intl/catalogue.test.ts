/// <reference types="node" />
// The Alsatian catalogue against the French one. The ICU parser is not a direct dependency: both catalogues are
// parsed by the formatjs CLI, which `pnpm i18n:compile` runs too.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import french from "@translations/fr.json";
import committed from "@translations/gsw.compiled.json";
import alsatian from "@translations/gsw.json";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Element types of a precompiled message (@formatjs/icu-messageformat-parser).
const ARGUMENT = 1;
const NUMBER = 2;
const DATE = 3;
const TIME = 4;
const SELECT = 5;
const PLURAL = 6;
const TAG = 8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * What a translation must keep of a message: each argument with its kind, the keys of a select, the `=N` keys of a
 * plural (`one`, `few`… follow the language), each tag. A French `selectordinal` (« 1er ») is an Alsatian
 * `{day, number}.`: both count as a number.
 */
function signature(elements: unknown): string[] {
  const found = new Set<string>();
  const walk = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const element of list) {
      if (!isRecord(element)) continue;
      const { type, value, options, children, pluralType } = element;
      const branches = isRecord(options) ? options : {};
      const keys = Object.keys(branches).toSorted();
      if (type === ARGUMENT) found.add(`argument ${String(value)}`);
      if (type === NUMBER || (type === PLURAL && pluralType === "ordinal")) {
        found.add(`number ${String(value)}`);
      }
      if (type === DATE || type === TIME) found.add(`date ${String(value)}`);
      if (type === SELECT) found.add(`select ${String(value)}: ${keys.join(" ")}`);
      if (type === PLURAL && pluralType !== "ordinal") {
        found.add(
          `plural ${String(value)}: ${keys.filter((key) => key.startsWith("=")).join(" ")}`,
        );
      }
      if (type === TAG) found.add(`tag ${String(value)}`);
      for (const branch of Object.values(branches)) if (isRecord(branch)) walk(branch["value"]);
      walk(children);
    }
  };
  walk(elements);
  return [...found].toSorted();
}

const dir = mkdtempSync(path.join(tmpdir(), "catalogue-"));
let frenchAst: Record<string, unknown> = {};
let alsatianAst: Record<string, unknown> = {};

/** `translations/<file>` compiled to AST; with `--skip-errors`, a message that does not parse is left out. */
function compile(file: string, ...flags: string[]): Record<string, unknown> {
  const out = path.join(dir, file);
  execFileSync(
    "node_modules/.bin/formatjs",
    ["compile", `translations/${file}`, "--ast", "--skip-errors", ...flags, "--out-file", out],
    { stdio: "pipe" },
  );
  const compiled: unknown = JSON.parse(readFileSync(out, "utf8"));
  if (!isRecord(compiled)) throw new TypeError(`${file}: not a catalogue`);
  return compiled;
}

beforeAll(() => {
  frenchAst = compile("fr.json");
  alsatianAst = compile("gsw.json", "--format", "simple");
}, 30_000);

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("the signature of a message", () => {
  const literal = { type: 0, value: "x" };
  it.each([
    ["a plain argument", [{ type: ARGUMENT, value: "name" }], ["argument name"]],
    [
      "an ordinal, as a number",
      [{ type: PLURAL, value: "day", pluralType: "ordinal", options: { one: { value: [] } } }],
      ["number day"],
    ],
    ["a number", [{ type: NUMBER, value: "day" }], ["number day"]],
    [
      "a plural, its exact keys only, and what its branches hold",
      [
        {
          type: PLURAL,
          value: "count",
          pluralType: "cardinal",
          options: {
            "=0": { value: [literal] },
            one: { value: [{ type: ARGUMENT, value: "name" }] },
            other: { value: [] },
          },
        },
      ],
      ["argument name", "plural count: =0"],
    ],
    [
      "a select with its keys, a tag",
      [
        { type: SELECT, value: "state", options: { yes: { value: [] }, other: { value: [] } } },
        { type: TAG, value: "b", children: [literal] },
      ],
      ["select state: other yes", "tag b"],
    ],
  ])("of %s", (_, ast, expected) => {
    expect(signature(ast)).toStrictEqual(expected);
  });
});

describe("translations/gsw.json", () => {
  const ids = Object.keys(alsatian);

  it("has every id of translations/fr.json", () => {
    expect(Object.keys(french).filter((id) => !Object.hasOwn(alsatian, id))).toStrictEqual([]);
  });

  it("has no id that translations/fr.json no longer has", () => {
    expect(ids.filter((id) => !Object.hasOwn(french, id))).toStrictEqual([]);
  });

  it("is sorted by id", () => {
    expect(ids).toStrictEqual(ids.toSorted());
  });

  it("has only messages that parse as ICU", () => {
    expect(ids.filter((id) => !Object.hasOwn(alsatianAst, id))).toStrictEqual([]);
  });

  it("writes apostrophes as ’, never as ' (an ICU quote)", () => {
    expect(
      Object.entries(alsatian)
        .filter(([, text]) => text.includes("'"))
        .map(([id]) => id),
    ).toStrictEqual([]);
  });

  it("keeps the arguments, select keys and tags of each French message", () => {
    const differences = Object.entries(alsatianAst).flatMap(([id, ast]) => {
      if (!Object.hasOwn(frenchAst, id)) return [];
      const expected = signature(frenchAst[id]);
      const actual = signature(ast);
      return expected.join("\n") === actual.join("\n") ? [] : [{ id, expected, actual }];
    });
    expect(differences).toStrictEqual([]);
  });

  it("is compiled: translations/gsw.compiled.json is up to date (pnpm i18n:compile)", () => {
    expect(committed).toStrictEqual(alsatianAst);
  });
});
