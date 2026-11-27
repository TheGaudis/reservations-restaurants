/** The families of `base.css`. */
const FAMILIES = ["Work Sans", "Outfit"] as const;

/** Past this, the page shows with the fallback fonts, and swaps them in when they arrive. */
const FONT_WAIT_MS = 1500;

/**
 * Resolves once the fonts of the page are loaded, or after `FONT_WAIT_MS`. The first page waits for it: a font that
 * swaps in after the page shows rewraps its text, and a page opened on an anchor (`#service-…`) has already scrolled
 * to where the anchor was with the fallback font, hundreds of pixels off on a long list.
 */
export async function fontsLoaded(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, FONT_WAIT_MS);
  });
  // A font that fails to load leaves the fallback: the page shows all the same.
  const loaded = Promise.all(FAMILIES.map((family) => document.fonts.load(`1em "${family}"`))).then(
    () => undefined,
    () => undefined,
  );
  await Promise.race([loaded, late]);
  clearTimeout(timer);
}
