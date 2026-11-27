import { useEffect } from "react";

/**
 * Names the tab `title` while the browser prints: that is the file name it offers for a PDF. The title of the page
 * comes back once the print dialog closes.
 */
export function usePrintTitle(title: string): void {
  useEffect(() => {
    let shown: string | null = null;
    const name = () => {
      shown ??= document.title;
      document.title = title;
    };
    const restore = () => {
      if (shown !== null) document.title = shown;
      shown = null;
    };
    window.addEventListener("beforeprint", name);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", name);
      window.removeEventListener("afterprint", restore);
      restore();
    };
  }, [title]);
}
