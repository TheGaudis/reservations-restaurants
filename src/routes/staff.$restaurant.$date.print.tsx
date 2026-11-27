import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { ItemsPrintSheets } from "@/features/staff/ItemsPrintSheets";
import { PrintSheets } from "@/features/staff/PrintSheets";
import { dayKicker, draftDay, noService } from "@/features/staff/staff-messages";
import {
  isMenuStaffService,
  loadStaffService,
  staffServiceQuery,
} from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { formatLongDate } from "@/intl/dates";
import { Button } from "@/ui/button/Button";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Panel, PanelTitle } from "@/ui/layout/Panel";

import styles from "@/features/staff/PrintPage.module.css";

// The two sheets of a service to print (dining room and kitchen; for a takeaway day, pick-up and kitchen), previewed on screen. Printing shows the sheets alone (`styles/print.css`).
// The staff page of the day is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/print")({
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

function PrintPage() {
  const intl = useIntl();
  const { printedAt } = Route.useLoaderData();
  const { restaurant: slug, date } = Route.useParams();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: found } = useSuspenseQuery(staffServiceQuery(slug, date));
  // A draft has nothing to print.
  const service = found === null || found.status === "draft" ? null : found;
  const draft = found !== null && found.status === "draft";
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const restaurantName = restaurant === undefined ? slug : restaurant.name;
  return (
    <main className={styles["main"]} data-print-sheets>
      <div className={styles["toolbar"]} data-screen-only>
        <div className={styles["back"]}>
          <DayBackLink restaurant={slug} date={date} />
        </div>
        <Panel accent={accentOf(slug)}>
          <p className="kicker">
            {intl.formatMessage(dayKicker, {
              restaurant: restaurantName,
              date: formatLongDate(date),
            })}
          </p>
          <PanelTitle level={1}>{intl.formatMessage(title)}</PanelTitle>
          <div className={styles["content"]}>
            {service === null || service.status === "cancelled" ? (
              <Note tone="warning">
                {intl.formatMessage(
                  draft ? draftDay : service === null ? noService : cancelledService,
                )}
              </Note>
            ) : (
              <p className={styles["hint"]}>
                {isMenuStaffService(service) ? (
                  <FormattedMessage
                    id="staff.print.hint"
                    defaultMessage="Deux feuilles, chacune sur sa page : la liste de la salle, puis les totaux et les observations pour la cuisine."
                    description="page d'impression d'un service : ce qui sera imprimé"
                  />
                ) : (
                  <FormattedMessage
                    id="staff.print.hint.items"
                    defaultMessage="Deux feuilles, chacune sur sa page : les commandes à remettre, par nom, puis les plats et leurs choix à préparer pour la cuisine."
                    description="page d'impression d'un jour de plats à emporter : ce qui sera imprimé"
                  />
                )}
              </p>
            )}
            <div className={styles["actions"]}>
              {service === null || service.status === "cancelled" ? null : (
                <Button
                  variant="primary"
                  onClick={() => {
                    window.print();
                  }}
                >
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
      {service === null || service.status === "cancelled" ? null : isMenuStaffService(service) ? (
        <PrintSheets restaurantName={restaurantName} service={service} printedAt={printedAt} />
      ) : (
        <ItemsPrintSheets restaurantName={restaurantName} service={service} printedAt={printedAt} />
      )}
    </main>
  );
}
