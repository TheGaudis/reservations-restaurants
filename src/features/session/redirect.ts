import * as v from "valibot";

const SPACE = 0x20;

/**
 * Whether `text` is a path of this site (« /me », « /aristide/2026-10-06?x=1 ») and not a link to elsewhere:
 * a slash, not followed by a second slash or a backslash, which a browser reads as the start of a host; no
 * backslash and no control character anywhere.
 */
export function isInAppPath(text: string): boolean {
  if (!text.startsWith("/") || text.startsWith("//") || text.includes("\\")) return false;
  return [...text].every((character) => (character.codePointAt(0) ?? 0) >= SPACE);
}

/**
 * Search params of the sign-in, sign-up and password reset pages. `redirect`: the page the visitor wanted, where
 * they land once signed in. Anything that is not an in-app path is dropped: the link could come from anywhere.
 */
export const RedirectSearch = v.object({
  redirect: v.fallback(v.optional(v.pipe(v.string(), v.check(isInAppPath))), undefined),
});
