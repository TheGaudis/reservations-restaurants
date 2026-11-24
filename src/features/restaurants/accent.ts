/** Colour set of `src/styles/tokens.css` for a restaurant: `r1` green, `r2` magenta. Unknown slug: the blue. */
export function accentOf(slug: string): "r1" | "r2" | undefined {
  if (slug === "pedagogique") return "r1";
  if (slug === "aristide") return "r2";
  return undefined;
}
