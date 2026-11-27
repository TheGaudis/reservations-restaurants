import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { bookingBlockState, isChangeable } from "@/features/booking/booking-state";
import {
  activeBookingOn,
  isOrder,
  loadMyBookings,
  type MyOrder,
} from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import {
  FixedOrderText,
  UnavailableText,
  type OrderUnavailable,
} from "@/features/booking/ItemsOrder";
import {
  OrderForm,
  orderSubmit,
  updateSubmit,
  type OrderInput,
} from "@/features/booking/OrderForm";
import { ProfileStep } from "@/features/booking/ProfileStep";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { orderCutoffText } from "@/features/services/service-messages";
import {
  isItemsService,
  serviceQuery,
  type ItemsService,
} from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { PagePending } from "@/features/shell/PagePending";
import { backToDayLabel, backToDayText } from "@/intl/common-messages";
import { formatLongDate, formatParisDayTime, formatShortDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { showToast } from "@/ui/feedback/toast";
import { BackLink } from "@/ui/layout/BackLink";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-service.module.css";

const ordered = defineMessage({
  id: "order.form.ordered",
  defaultMessage: "Commande enregistrée.",
  description: "confirmation après une commande à emporter",
});
const updated = defineMessage({
  id: "order.form.updated",
  defaultMessage: "Commande modifiée.",
  description: "confirmation après la modification d'une commande à emporter",
});

// The order page of a takeaway day, which also changes the account's order. The loader fixes « today » and
// « now »: rendering never reads the clock. A visitor is sent to sign in and back by the guard.
export const Route = createFileRoute("/$restaurant/$date_/book")({
  staticData: { liveCounts: true },
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const now = Date.now();
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(serviceQuery(params.restaurant, params.date)),
      loadMyBookings(context.queryClient),
    ]);
    return { today: parisDate(now), now };
  },
  pendingComponent: PagePending,
  component: OrderPage,
});

function OrderPage() {
  return <RequireRole atLeast="user">{(me) => <OrderScreen me={me} />}</RequireRole>;
}

/**
 * Back to the page of the day, named by its day and restaurant as on the staff side: the context of the page, said
 * once.
 */
function BackToDay({ restaurant }: { restaurant: string }) {
  const intl = useIntl();
  const { restaurant: slug, date } = Route.useParams();
  return (
    <BackLink
      to="/$restaurant/$date"
      params={{ restaurant: slug, date }}
      context
      aria-label={intl.formatMessage(backToDayLabel, { restaurant, date: formatLongDate(date) })}
    >
      {intl.formatMessage(backToDayText, { restaurant, date: formatShortDate(date) })}
    </BackLink>
  );
}

function OrderScreen({ me }: { me: Me }) {
  const { restaurant: slug, date } = Route.useParams();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(serviceQuery(slug, date));
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const editing = useOwnOrder(service !== null && isItemsService(service) ? service : null);
  return (
    <Page
      back={<BackToDay restaurant={restaurant === undefined ? slug : restaurant.name} />}
      accent={restaurant === undefined ? undefined : accentOf(restaurant.slug)}
      title={
        editing ? (
          <FormattedMessage
            id="order.page.editTitle"
            defaultMessage="Modifier ma commande"
            description="titre de la page de commande quand le compte change sa commande"
          />
        ) : (
          <FormattedMessage
            id="order.page.title"
            defaultMessage="Commander"
            description="titre de la page de commande d'un jour de plats à emporter"
          />
        )
      }
    >
      {restaurant === undefined || service === null || !isItemsService(service) ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="order.page.none"
            defaultMessage="Ce jour ne prend pas de commande à emporter."
            description="page de commande d'un jour sans service, ou d'un jour de menu sur place"
          />
        </p>
      ) : (
        <OrderBlock service={service} me={me} />
      )}
    </Page>
  );
}

/** Whether the account holds an order on the day, for the title; `false` until its bookings are known. */
function useOwnOrder(service: ItemsService | null): boolean {
  const { bookings } = useMyBookings();
  if (service === null || bookings === undefined) return false;
  const booking = activeBookingOn(bookings, service.id);
  return booking !== undefined && isOrder(booking);
}

/** The form, once the account's bookings are known: a new order, or the one to change. */
function OrderBlock({ service, me }: { service: ItemsService; me: Me }) {
  const intl = useIntl();
  const { today, now } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const { bookings, failed, retry } = useMyBookings();
  const back = () =>
    navigate({
      to: "/$restaurant/$date",
      params: { restaurant: service.restaurant, date: service.date },
    });
  const order = useMutation({
    mutationFn: useConvexMutation(api.orders.order),
    onSuccess: async () => {
      showToast(intl.formatMessage(ordered));
      await back();
    },
  });
  const update = useMutation({
    mutationFn: useConvexMutation(api.orders.update),
    onSuccess: async () => {
      showToast(intl.formatMessage(updated));
      await back();
    },
  });
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  if (bookings === undefined) {
    return failed ? <BookingsError onRetry={retry} /> : <Skeleton shape="card" />;
  }
  const booking = activeBookingOn(bookings, service.id);
  const held: MyOrder | undefined = booking !== undefined && isOrder(booking) ? booking : undefined;
  const state = bookingBlockState({
    service,
    booked: held !== undefined,
    role: me.role,
    today,
    now,
  });
  switch (state) {
    case "book":
    case "booked": {
      break;
    }
    case "signIn": {
      // Someone is signed in: never reached.
      return null;
    }
    default: {
      return <Unavailable state={state} closesAt={service.closesAt} />;
    }
  }
  if (held !== undefined) {
    if (!isChangeable(held, me.role, today, now)) {
      return (
        <Note tone="warning">
          <FixedOrderText closesAt={service.closesAt} />
        </Note>
      );
    }
    return (
      <>
        <Cutoff service={service} now={now} />
        <OrderForm
          key={held.id}
          items={service.detail.items}
          held={{ lines: held.detail.lines, observation: held.observation }}
          submitText={updateSubmit}
          onSubmit={(input: OrderInput) => update.mutateAsync({ serviceId: service.id, ...input })}
          dismiss={
            <ButtonLink
              to="/$restaurant/$date"
              params={{ restaurant: service.restaurant, date: service.date }}
              variant="ghost"
            >
              <FormattedMessage
                id="order.form.keep"
                defaultMessage="Garder ma commande"
                description="lien de la page de commande vers la page du jour, qui quitte la modification de sa commande sans rien enregistrer"
              />
            </ButtonLink>
          }
        />
      </>
    );
  }
  if (me.name === "") {
    return (
      <ProfileStep
        intro={
          <FormattedMessage
            id="order.profile.intro"
            defaultMessage="Avant votre première commande, complétez votre profil."
            description="page de commande : invitation à donner son nom avant de commander"
          />
        }
        me={me}
        onSave={(profile) => updateProfile.mutateAsync(profile)}
      />
    );
  }
  return (
    <>
      <Cutoff service={service} now={now} />
      <OrderForm
        key="new"
        items={service.detail.items}
        held={null}
        submitText={orderSubmit}
        onSubmit={(input: OrderInput) => order.mutateAsync({ serviceId: service.id, ...input })}
      />
    </>
  );
}

/** Until when the order can be sent or changed; nothing once staff write past it. */
function Cutoff({ service, now }: { service: ItemsService; now: number }) {
  const intl = useIntl();
  if (now >= service.closesAt) return null;
  return (
    <p className={styles["empty"]}>
      {intl.formatMessage(orderCutoffText, { cutoff: formatParisDayTime(service.closesAt) })}
    </p>
  );
}

function Unavailable({ state, closesAt }: { state: OrderUnavailable; closesAt: number }) {
  return (
    <Note tone="warning">
      <UnavailableText state={state} closesAt={closesAt} />
    </Note>
  );
}
