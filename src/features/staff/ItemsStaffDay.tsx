import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { BookingStatus } from "@/features/staff/BookingStatus";
import { CancelZone } from "@/features/staff/CancelZone";
import { DraftPanel } from "@/features/staff/DraftPanel";
import { itemRefusalMessage } from "@/features/staff/item-errors";
import { choiceTallies } from "@/features/staff/order-tallies";
import { staffBookingRefusal } from "@/features/staff/staff-booking-errors";
import type {
  ItemsStaffService,
  StaffItem,
  StaffOrder,
} from "@/features/staff/staff-service-query";
import { StaffOrderList } from "@/features/staff/StaffOrderList";
import { StaffServiceSummary } from "@/features/staff/StaffServiceSummary";
import { UnpublishButton } from "@/features/staff/UnpublishButton";
import { formatCents } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";
import { formatList } from "@/intl/lists";
import { telemetrySession } from "@/telemetry";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { IconButton } from "@/ui/button/IconButton";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { ExpandLessIcon, ExpandMoreIcon } from "@/ui/icons";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/ItemsStaffDay.module.css";
import dayStyles from "@/features/staff/StaffDay.module.css";

const orderedText = defineMessage<{ ordered: number; stock: number }>({
  id: "staff.items.ordered",
  defaultMessage:
    "{ordered, number} / {stock, number} {ordered, plural, one {commandé} other {commandés}}",
  description:
    "un plat d'un jour de plats à emporter côté équipe : portions commandées sur le stock (« 4 / 10 commandés »)",
});
const ordersText = defineMessage<{ orders: number }>({
  id: "staff.items.orders",
  defaultMessage:
    "{orders, plural, =0 {Aucune commande pour le moment.} one {# commande en cours.} other {# commandes en cours.}}",
  description: "page d'un jour de plats à emporter côté équipe : nombre de commandes actives",
});
const tallyText = defineMessage<{ count: number; choice: string }>({
  id: "staff.items.tally",
  defaultMessage: "{count, number} {choice}",
  description:
    "un choix d'une option d'un plat côté équipe, avec les portions commandées qui l'ont pris (« 5 Frites »)",
});
const orderCancelled = defineMessage<{ name: string }>({
  id: "staff.orders.cancel.done",
  defaultMessage: "Commande de {name} annulée.",
  description: "liste des commandes côté équipe : confirmation après l'annulation d'une commande",
});
const groupText = defineMessage<{ label: string; choices: string }>({
  id: "staff.items.group",
  defaultMessage: "{label} : {choices}",
  description:
    "une option d'un plat côté équipe : son nom et ses choix (« Garniture : Frites, Salade »)",
});
const moveUp = defineMessage<{ name: string }>({
  id: "staff.items.moveUp",
  defaultMessage: "Monter {name}",
  description: "nom du bouton qui remonte un plat d'un rang dans la liste du jour",
});
const moveDown = defineMessage<{ name: string }>({
  id: "staff.items.moveDown",
  defaultMessage: "Descendre {name}",
  description: "nom du bouton qui descend un plat d'un rang dans la liste du jour",
});
const editLabel = defineMessage<{ name: string }>({
  id: "staff.items.edit.label",
  defaultMessage: "Modifier {name}",
  description: "nom accessible du lien « Modifier » d'un plat dans la liste du jour",
});

interface SectionProps {
  title: ReactNode;
  /** Actions on the title line, reachable above a long list. */
  tools?: ReactNode;
  children: ReactNode;
}

function Section({ title, tools, children }: SectionProps) {
  const id = useId();
  return (
    <section className={dayStyles["section"]} aria-labelledby={id}>
      <div className={dayStyles["sectionHead"]}>
        <h2 id={id} className={dayStyles["heading"]}>
          {title}
        </h2>
        {tools === undefined ? null : <div className={dayStyles["actions"]}>{tools}</div>}
      </div>
      {children}
    </section>
  );
}

interface ItemsStaffDayProps {
  restaurant: Restaurant;
  service: ItemsStaffService;
  /** Today in Paris: a past service is not cancelled. */
  today: IsoDate;
  /** When the page was loaded: whether online booking is still open. */
  now: number;
  /** Who opened the day and who follows it (`DayFollowers`), at the end of what the day offers. */
  followers: ReactNode;
}

/**
 * The staff page of a takeaway day: its items with the portions ordered out of the stock, in the order of the list,
 * each with a way to move it and to change it; then the orders; then what the day was opened with. A draft has no
 * order: its page says what it lacks, and offers to publish or discard it; its items change as on a published day.
 */
export function ItemsStaffDay({ restaurant, service, today, now, followers }: ItemsStaffDayProps) {
  const intl = useIntl();
  const move = useMutation({
    mutationFn: useConvexMutation(api.items.move),
    onError: (error) => {
      showToast(itemRefusalMessage(intl, error), "error");
    },
  });
  const open = service.status === "open";
  const draft = service.status === "draft";
  /** Items change on a draft and on a published day, not on a cancelled one. */
  const editable = open || draft;
  const params = { restaurant: restaurant.slug, date: service.date };
  const { items } = service.detail;
  return (
    <Page
      accent={accentOf(restaurant.slug)}
      kicker={restaurant.name}
      title={formatLongDate(service.date)}
    >
      <BookingStatus service={service} today={today} now={now} />
      {service.status === "cancelled" ? (
        <Note tone="warning">
          <FormattedMessage
            id="staff.service.cancelled"
            defaultMessage="Ce service est annulé."
            description="fiche d'un service côté équipe : service annulé"
          />
        </Note>
      ) : null}
      {draft ? (
        <DraftPanel service={service} today={today} />
      ) : (
        <p className={dayStyles["empty"]}>
          {intl.formatMessage(ordersText, { orders: service.totals.bookings })}
        </p>
      )}
      <Section
        title={
          <FormattedMessage
            id="staff.items.title"
            defaultMessage="Plats à emporter"
            description="page d'un jour de plats à emporter côté équipe : titre de la liste des plats"
          />
        }
      >
        {items.length === 0 ? (
          <p className={dayStyles["empty"]}>
            <FormattedMessage
              id="staff.items.empty"
              defaultMessage="Aucun plat pour le moment : ajoutez ceux du jour, avec leur prix et leur quantité."
              description="page d'un jour de plats à emporter côté équipe, sans plat"
            />
          </p>
        ) : (
          <ol className={styles["list"]}>
            {items.map((item, index) => (
              <li key={item.id} className={styles["row"]}>
                <ItemSummary item={item} orders={service.bookings} />
                {editable ? (
                  <div className={styles["tools"]}>
                    <IconButton
                      aria-label={intl.formatMessage(moveUp, { name: item.name })}
                      disabled={index === 0 || move.isPending}
                      onClick={() => {
                        move.mutate({ itemId: item.id, direction: "up" });
                      }}
                    >
                      <ExpandLessIcon />
                    </IconButton>
                    <IconButton
                      aria-label={intl.formatMessage(moveDown, { name: item.name })}
                      disabled={index === items.length - 1 || move.isPending}
                      onClick={() => {
                        move.mutate({ itemId: item.id, direction: "down" });
                      }}
                    >
                      <ExpandMoreIcon />
                    </IconButton>
                    <ButtonLink
                      to="/staff/$restaurant/$date/items/$itemId"
                      params={{ ...params, itemId: item.id }}
                      size="small"
                      aria-label={intl.formatMessage(editLabel, { name: item.name })}
                    >
                      <FormattedMessage
                        id="staff.items.edit"
                        defaultMessage="Modifier"
                        description="lien d'un plat de la liste du jour vers sa modification"
                      />
                    </ButtonLink>
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        {editable ? (
          <div className={dayStyles["actions"]}>
            <ButtonLink to="/staff/$restaurant/$date/items/new" params={params} variant="primary">
              <FormattedMessage
                id="staff.items.add"
                defaultMessage="Ajouter un plat"
                description="page d'un jour de plats à emporter côté équipe : lien vers l'ajout d'un plat"
              />
            </ButtonLink>
            <ButtonLink to="/staff/$restaurant/$date/items/copy" params={params}>
              <FormattedMessage
                id="staff.items.copy"
                defaultMessage="Reprendre les plats d'un jour précédent"
                description="page d'un jour de plats à emporter côté équipe : lien vers la page qui ajoute les plats d'un jour précédent"
              />
            </ButtonLink>
          </div>
        ) : null}
      </Section>
      {draft ? null : <Orders restaurant={restaurant} service={service} />}
      <Section
        title={
          <FormattedMessage
            id="staff.service.details"
            defaultMessage="Le service"
            description="page d'un service côté équipe : titre de ce que le service propose (menu, fin des réservations, tarifs)"
          />
        }
      >
        <StaffServiceSummary service={service} />
        <div className={dayStyles["actions"]}>
          {editable ? (
            <ButtonLink to="/staff/$restaurant/$date/edit" params={params} variant="primary">
              <FormattedMessage
                id="staff.service.edit.items"
                defaultMessage="Modifier le jour"
                description="page d'un jour de plats à emporter côté équipe : lien vers la modification du thème, de la note et de la fin des commandes"
              />
            </ButtonLink>
          ) : null}
          {open && service.bookings.length === 0 && service.date >= today ? (
            <UnpublishButton serviceId={service.id} />
          ) : null}
          {draft ? null : (
            <ButtonLink to="/$restaurant/$date" params={params}>
              <FormattedMessage
                id="staff.service.public"
                defaultMessage="Voir la page publique"
                description="page d'un jour côté équipe : lien vers la page du jour que voient les usagers"
              />
            </ButtonLink>
          )}
        </div>
        {followers}
      </Section>
      {open && service.date >= today ? (
        <CancelZone restaurant={restaurant.slug} date={service.date} mode="items" />
      ) : null}
    </Page>
  );
}

interface OrdersProps {
  restaurant: Restaurant;
  service: ItemsStaffService;
}

/** The orders of a published takeaway day, with the ways to add, change, cancel and print them. */
function Orders({ restaurant, service }: OrdersProps) {
  const intl = useIntl();
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.staffBookings.cancel),
    onError: (error) => {
      showToast(staffBookingRefusal(intl, error).message, "error");
    },
  });
  const open = service.status === "open";
  const params = { restaurant: restaurant.slug, date: service.date };
  return (
    <Section
      title={
        <FormattedMessage
          id="staff.orders.title"
          defaultMessage="Commandes"
          description="page d'un jour de plats à emporter côté équipe : titre de la liste des commandes"
        />
      }
      tools={
        open ? (
          <>
            <ButtonLink
              to="/staff/$restaurant/$date/add"
              params={params}
              variant="primary"
              size="small"
            >
              <FormattedMessage
                id="staff.orders.add"
                defaultMessage="Ajouter une commande"
                description="page d'un jour de plats à emporter côté équipe : lien vers la saisie d'une commande pour quelqu'un"
              />
            </ButtonLink>
            <ButtonLink to="/staff/$restaurant/$date/print" params={params} size="small">
              <FormattedMessage
                id="staff.service.print"
                defaultMessage="Imprimer"
                description="page d'un service côté équipe : lien vers les feuilles à imprimer pour la salle et la cuisine"
              />
            </ButtonLink>
          </>
        ) : undefined
      }
    >
      <StaffOrderList
        orders={service.bookings}
        actions={
          open
            ? {
                restaurant: restaurant.slug,
                date: service.date,
                cancelling: cancel.isPending ? cancel.variables.bookingId : null,
                onCancel: (order, name) => {
                  cancel.mutate(
                    { bookingId: order.id, session: telemetrySession() },
                    {
                      onSuccess: () => {
                        showToast(intl.formatMessage(orderCancelled, { name }));
                      },
                    },
                  );
                },
              }
            : null
        }
      />
    </Section>
  );
}

/**
 * An item as the list shows it: name and price, portions ordered out of the stock, its options with how many
 * portions took each choice once some are ordered: what the kitchen prepares.
 */
function ItemSummary({ item, orders }: { item: StaffItem; orders: readonly StaffOrder[] }) {
  const intl = useIntl();
  return (
    <div className={styles["item"]}>
      <p className={styles["head"]}>
        <b className={styles["name"]}>{item.name}</b>
        <span className={styles["price"]}>{formatCents(item.price)}</span>
      </p>
      <p
        className={styles["ordered"]}
        data-sold-out={(item.stock > 0 && item.ordered >= item.stock) || undefined}
      >
        {intl.formatMessage(orderedText, { ordered: item.ordered, stock: item.stock })}
      </p>
      {choiceTallies(item, orders).map((group) => (
        <p key={group.id} className={styles["group"]}>
          {intl.formatMessage(groupText, {
            label: group.label,
            choices: formatList(
              group.choices.map((choice) =>
                item.ordered === 0
                  ? choice.label
                  : intl.formatMessage(tallyText, { count: choice.count, choice: choice.label }),
              ),
            ),
          })}
        </p>
      ))}
    </div>
  );
}
