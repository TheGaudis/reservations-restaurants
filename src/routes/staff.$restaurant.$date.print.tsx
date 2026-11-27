import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { ItemsPrintSheets } from "@/features/staff/ItemsPrintSheets";
import type { SheetKind } from "@/features/staff/PrintFrame";
import { PrintSheets } from "@/features/staff/PrintSheets";
import { draftDay, noService } from "@/features/staff/staff-messages";
import {
  isMenuStaffService,
  loadStaffService,
  staffServiceQuery,
} from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { usePrintTitle } from "@/features/staff/use-print-title";
import { formatLongDate } from "@/intl/dates";
import { Button } from "@/ui/button/Button";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { PrintIcon } from "@/ui/icons";
import { Panel, PanelTitle } from "@/ui/layout/Panel";
import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

import styles from "@/features/staff/PrintPage.module.css";

const PrintSearch = v.object({
  /** The one sheet to print; both without it. */
  sheet: v.fallback(v.optional(v.picklist(["list", "kitchen"])), undefined),
});

// The sheets of a service to print (dining room and kitchen; for a takeaway day, pick-up and kitchen), previewed
// on screen, both or one of them. Printing shows the sheets alone (`styles/print.css`).
// The staff page of the day is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/print")({
  validateSearch: PrintSearch,
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const printedAt = Date.now();
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
    ]);
    return { printedAt };
  },
  pendingComponent: PagePending,
  component: PrintPage,
});

const title = defineMessage({
  id: "staff.print.title",
  defaultMessage: "Imprimer les feuilles du service",
  description: "titre de la page qui montre les feuilles imprimables d'un service",
});
const cancelledService = defineMessage({
  id: "staff.print.cancelled",
  defaultMessage: "Ce service est annulé : il n'y a rien à imprimer.",
  description: "imprimer les feuilles d'un service annulé",
});
const menuHint = defineMessage({
  id: "staff.print.hint",
  defaultMessage:
    "La feuille de salle liste les réservations par nom, avec les colonnes à remplir à la main ; celle de la cuisine donne les couverts et les observations. Format A4 paysage, une feuille par page.",
  description: "page d'impression d'un service : ce qui sera imprimé",
});
const itemsHint = defineMessage({
  id: "staff.print.hint.items",
  defaultMessage:
    "La feuille de retrait liste les commandes par nom, puis le récapitulatif par plat ; celle de la cuisine donne les portions à préparer, leurs choix et les remarques. Format A4 paysage, une feuille par page.",
  description: "page d'impression d'un jour de plats à emporter : ce qui sera imprimé",
});
const sheetsLabel = defineMessage({
  id: "staff.print.sheets",
  defaultMessage: "Feuilles à imprimer",
  description: "page d'impression d'un service : nom du choix entre les deux feuilles ou une seule",
});
const bothSheets = defineMessage({
  id: "staff.print.sheets.both",
  defaultMessage: "Les deux",
  description: "page d'impression d'un service : choix d'imprimer les deux feuilles",
});
const roomSheet = defineMessage({
  id: "staff.print.sheets.room",
  defaultMessage: "Salle",
  description: "page d'impression d'un service : choix d'imprimer la feuille de la salle seule",
});
const pickUpSheet = defineMessage({
  id: "staff.print.sheets.pickUp",
  defaultMessage: "Retrait",
  description:
    "page d'impression d'un jour de plats à emporter : choix d'imprimer la feuille de retrait seule",
});
const kitchenSheet = defineMessage({
  id: "staff.print.sheets.kitchen",
  defaultMessage: "Cuisine",
  description: "page d'impression d'un service : choix d'imprimer la feuille de la cuisine seule",
});
const fileName = defineMessage<{ restaurant: string; date: string }>({
  id: "staff.print.fileName",
  defaultMessage: "{restaurant} — {date}",
  description:
    "nom que le navigateur propose pour le PDF des feuilles (« Restaurant Pédagogique — vendredi 9 octobre 2026 »)",
});

function PrintPage() {
  const intl = useIntl();
  const { printedAt } = Route.useLoaderData();
  const { restaurant: slug, date } = Route.useParams();
  const { sheet } = Route.useSearch();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: found } = useSuspenseQuery(staffServiceQuery(slug, date));
  // A draft has nothing to print.
  const service =
    found === null || found.status === "draft" || found.status === "cancelled" ? null : found;
  const nothing =
    found === null ? noService : found.status === "draft" ? draftDay : cancelledService;
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const restaurantName = restaurant === undefined ? slug : restaurant.name;
  usePrintTitle(
    intl.formatMessage(fileName, { restaurant: restaurantName, date: formatLongDate(date) }),
  );
  const sheets = { restaurantName, accent: accentOf(slug), printedAt, only: sheet };
  return (
    <main className={styles["main"]} data-print-sheets>
      <div className={styles["toolbar"]} data-screen-only>
        <div className={styles["back"]}>
          <DayBackLink restaurant={slug} date={date} />
        </div>
        <Panel accent={accentOf(slug)}>
          <PanelTitle level={1}>{intl.formatMessage(title)}</PanelTitle>
          <div className={styles["content"]}>
            {service === null ? (
              <Note tone="warning">{intl.formatMessage(nothing)}</Note>
            ) : (
              <>
                <p className={styles["hint"]}>
                  {intl.formatMessage(isMenuStaffService(service) ? menuHint : itemsHint)}
                </p>
                <SegmentedLinks aria-label={intl.formatMessage(sheetsLabel)}>
                  <SheetLink sheet={undefined} current={sheet}>
                    {intl.formatMessage(bothSheets)}
                  </SheetLink>
                  <SheetLink sheet="list" current={sheet}>
                    {intl.formatMessage(isMenuStaffService(service) ? roomSheet : pickUpSheet)}
                  </SheetLink>
                  <SheetLink sheet="kitchen" current={sheet}>
                    {intl.formatMessage(kitchenSheet)}
                  </SheetLink>
                </SegmentedLinks>
              </>
            )}
            <div className={styles["actions"]}>
              {service === null ? null : (
                <Button
                  variant="primary"
                  onClick={() => {
                    window.print();
                  }}
                >
                  <PrintIcon />
                  <FormattedMessage
                    id="staff.print.action"
                    defaultMessage="Imprimer"
                    description="page d'impression d'un service : bouton qui ouvre l'impression du navigateur"
                  />
                </Button>
              )}
              <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant: slug, date }}>
                <FormattedMessage
                  id="staff.print.back"
                  defaultMessage="Retour au service"
                  description="page d'impression d'un service : lien vers la page du jour"
                />
              </ButtonLink>
            </div>
          </div>
        </Panel>
      </div>
      {service === null ? null : isMenuStaffService(service) ? (
        <PrintSheets {...sheets} service={service} />
      ) : (
        <ItemsPrintSheets {...sheets} service={service} />
      )}
    </main>
  );
}

interface SheetLinkProps {
  sheet: SheetKind | undefined;
  /** The sheet the URL holds. */
  current: SheetKind | undefined;
  children: string;
}

/** One choice of what to print, kept in the URL. */
function SheetLink({ sheet, current, children }: SheetLinkProps) {
  return (
    <SegmentLink
      from={Route.fullPath}
      search={{ sheet }}
      replace
      resetScroll={false}
      current={sheet === current}
    >
      {children}
    </SegmentLink>
  );
}
