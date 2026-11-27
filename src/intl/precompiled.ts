// Read by `scripts/post-build.ts`, which Node runs as is: no `@/` import here.

const SPECIAL = /[.*+?^${}()|[\]\\]/gu;

/**
 * The ids that no built chunk holds in the form `@formatjs/unplugin` compiles a message to: its id, then its
 * text as an array (`id:"a.b",defaultMessage:[`). A message left as a string would need the ICU parser, which the
 * production build drops: it would throw when shown, in production only.
 */
export function notPrecompiled(ids: readonly string[], chunks: readonly string[]): string[] {
  return ids.filter((id) => {
    const quoted = `["'\`]${id.replaceAll(SPECIAL, String.raw`\$&`)}["'\`]`;
    const compiled = new RegExp(String.raw`\bid:\s*${quoted},\s*defaultMessage:\s*\[`, "u");
    return !chunks.some((chunk) => compiled.test(chunk));
  });
}

/**
 * The ids that a built catalogue of translations (the default export of its chunk) does not hold as an AST: missing,
 * or left as a string that would need the ICU parser.
 */
export function notInCatalogue(ids: readonly string[], catalogue: unknown): string[] {
  const entries = typeof catalogue === "object" && catalogue !== null ? catalogue : {};
  return ids.filter((id) => !Array.isArray(Object.getOwnPropertyDescriptor(entries, id)?.value));
}
