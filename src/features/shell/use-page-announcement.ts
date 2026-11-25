import { useEffect } from "react";
import { defineMessage, useIntl } from "react-intl";

const pageTitle = defineMessage<{ page: string }>({
  id: "shell.documentTitle",
  defaultMessage: "{page} · Restaurants pédagogiques",
  description: "titre de l'onglet du navigateur ; {page} : le titre de la page affichée",
});
const pageTitleInContext = defineMessage<{ page: string; context: string }>({
  id: "shell.documentTitle.context",
  defaultMessage: "{page} · {context} · Restaurants pédagogiques",
  description:
    "titre de l'onglet du navigateur d'une page qui a un surtitre ; {page} : son titre, {context} : son surtitre (restaurant, jour)",
});

/**
 * Announces the page to the browser and to a screen reader. The title of the tab follows the `<h1>` of the page
 * (and the line above it, marked `data-page-context`), whatever put it there: a route, the sign-in wall, the error
 * page. When that title changes after the first page, the focus moves to the `<h1>`, which a screen reader then
 * reads. A calendar that moves between days, or a filter, keeps its `<h1>`: the focus stays where it is.
 */
export function usePageAnnouncement(): void {
  const intl = useIntl();
  useEffect(() => {
    let announced: string | null = null;
    const announce = () => {
      const heading = document.querySelector<HTMLElement>("main h1");
      const page = heading?.textContent ?? "";
      // A pending page has no title: the tab keeps the one before.
      if (heading === null || page === "") return;
      const context = document.querySelector("main [data-page-context]")?.textContent ?? "";
      const title =
        context === ""
          ? intl.formatMessage(pageTitle, { page })
          : intl.formatMessage(pageTitleInContext, { page, context });
      if (title === announced) return;
      document.title = title;
      if (announced !== null) {
        heading.tabIndex = -1;
        // The router restores the scroll position itself.
        heading.focus({ preventScroll: true });
      }
      announced = title;
    };
    announce();
    const observer = new MutationObserver(announce);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }, [intl]);
}
