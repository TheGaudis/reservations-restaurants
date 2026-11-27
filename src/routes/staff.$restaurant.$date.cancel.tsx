import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, useIntl, type IntlShape } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { openDayRefusal, openDayRefusalMessage } from "@/features/staff/open-day-errors";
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
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// Cancelling a service, after a confirmation that says what it takes with it. The staff page of the day is the way
// here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/cancel")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
    ]);
    return { today };
  },
  pendingComponent: PagePending,
  component: CancelServicePage,
});

const title = defineMessage({
  id: "staff.cancel.title",
  defaultMessage: "Annuler le service ?",
  description: "titre de la page qui confirme l'annulation d'un service",
});
const consequence = defineMessage<{ bookings: number; seats: number }>({
  id: "staff.cancel.consequence",
  defaultMessage:
    "{bookings, plural, =0 {Personne n'a réservé ce service.} one {Annuler ce service annule aussi sa réservation en cours ({seats, plural, one {# couvert} other {# couverts}}).} other {Annuler ce service annule aussi ses # réservations en cours ({seats, plural, one {# couvert} other {# couverts}}).}}",
  description:
    "confirmation de l'annulation d'un service : combien de réservations elle annule ; {bookings} : réservations actives, {seats} : leurs couverts",
});
const orderConsequence = defineMessage<{ bookings: number }>({
  id: "staff.cancel.consequence.orders",
  defaultMessage:
    "{bookings, plural, =0 {Personne n'a commandé ce jour-là.} one {Annuler ce service annule aussi sa commande en cours.} other {Annuler ce service annule aussi ses # commandes en cours.}}",
  description:
    "confirmation de l'annulation d'un jour de plats à emporter : combien de commandes elle annule ; {bookings} : commandes actives",
});
const lasting = defineMessage({
  id: "staff.cancel.lasting",
  defaultMessage:
    "Le service et ses réservations restent visibles, marqués annulés. Ce jour ne pourra pas être rouvert.",
  description: "confirmation de l'annulation d'un service : ce qui reste après",
});
const notified = defineMessage({
  id: "staff.cancel.notified",
  defaultMessage:
    "Les personnes qui ont un compte sont prévenues par e-mail. Les noms saisis à la main ne le sont pas : prévenez-les vous-même.",
  description:
    "confirmation de l'annulation d'un service qui a des réservations : qui reçoit un e-mail, qui n'en reçoit pas",
});
const confirm = defineMessage({
  id: "staff.cancel.confirm",
  defaultMessage: "Annuler le service",
  description: "bouton qui annule un service et ses réservations",
});
const keep = defineMessage({
  id: "staff.cancel.keep",
  defaultMessage: "Garder le service",
  description: "lien qui renonce à annuler un service et revient à sa page",
});
const done = defineMessage<{ bookings: number }>({
  id: "staff.cancel.done",
  defaultMessage:
    "{bookings, plural, =0 {Service annulé.} one {Service annulé, avec sa réservation.} other {Service annulé, avec ses # réservations.}}",
  description:
    "confirmation après l'annulation d'un service ; {bookings} : réservations annulées avec lui",
});
const alreadyCancelled = defineMessage({
  id: "staff.cancel.already",
  defaultMessage: "Ce service est déjà annulé.",
  description: "annuler un service : il l'est déjà",
});
const past = defineMessage({
  id: "staff.cancel.past",
  defaultMessage: "Ce service est passé : il ne s'annule plus.",
  description: "annuler un service : son jour est passé",
});

/** The sentence for what `services.cancel` threw. */
function refusalMessage(intl: IntlShape, error: unknown): string {
  const refusal = openDayRefusal(error);
  if (refusal === "serviceCancelled") return intl.formatMessage(alreadyCancelled);
  if (refusal === "pastDate") return intl.formatMessage(past);
  return openDayRefusalMessage(intl, refusal);
}

function CancelServicePage() {
  const intl = useIntl();
  const { today } = Route.useLoaderData();
  const { restaurant: slug, date } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.services.cancel),
    onSuccess: (bookings: number) => {
      showToast(intl.formatMessage(done, { bookings }));
      void navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
    },
    onError: (error) => {
      showToast(refusalMessage(intl, error), "error");
    },
  });
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const back = (
    <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant: slug, date }}>
      {intl.formatMessage(keep)}
    </ButtonLink>
  );
  return (
    <Page
      back={<DayBackLink restaurant={slug} date={date} />}
      accent={accentOf(slug)}
      kicker={intl.formatMessage(dayKicker, {
        restaurant: restaurant === undefined ? slug : restaurant.name,
        date: formatLongDate(date),
      })}
      title={intl.formatMessage(title)}
    >
      {service === null || service.status !== "open" || service.date < today ? (
        <>
          <Note tone="warning">
            {intl.formatMessage(
              service === null
                ? noService
                : service.status === "cancelled"
                  ? alreadyCancelled
                  : service.status === "draft"
                    ? draftDay
                    : past,
            )}
          </Note>
          <div className={styles["actions"]}>{back}</div>
        </>
      ) : (
        <>
          <Note tone="warning">
            {isMenuStaffService(service)
              ? intl.formatMessage(consequence, {
                  bookings: service.totals.bookings,
                  seats: service.totals.seats,
                })
              : intl.formatMessage(orderConsequence, { bookings: service.totals.bookings })}
          </Note>
          <p className={styles["empty"]}>{intl.formatMessage(lasting)}</p>
          {service.totals.bookings === 0 ? null : (
            <p className={styles["empty"]}>{intl.formatMessage(notified)}</p>
          )}
          <div className={styles["actions"]}>
            <Button
              variant="danger"
              busy={cancel.isPending}
              onClick={() => {
                cancel.mutate({ serviceId: service.id });
              }}
            >
              {intl.formatMessage(confirm)}
            </Button>
            {back}
          </div>
        </>
      )}
    </Page>
  );
}
