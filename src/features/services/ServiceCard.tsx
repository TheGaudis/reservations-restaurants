import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { capacityClass, freePercent, remaining } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Service, ServiceItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";
import { CapacityPill } from "@/ui/feedback/CapacityPill";
import { CheckIcon } from "@/ui/icons";

import styles from "@/features/services/ServiceCard.module.css";

const withPrice = defineMessage<{ name: string; price: string }>({
  id: "service.item.withPrice",
  defaultMessage: "{name} — {price}",
  description: "nom d'un plat et son prix (« Lasagnes — 4,50 € »)",
});

const withVoucher = defineMessage<{ name: string }>({
  id: "service.item.withVoucher",
  defaultMessage: "{name} — prix d'un ticket restaurant",
  description: "nom d'un plat payé avec un ticket restaurant",
});

interface ServiceCardProps {
  service: Service;
  /**
   * `list`: a card of its own in a list of services, named after its restaurant, whose date links to the service
   * page. `detail`: the card of the day selected in a calendar.
   */
  variant: "list" | "detail";
  /** Name of the service's restaurant, above the date of a `list` card. */
  restaurantName?: string | undefined;
  /** The signed-in account holds a booking on the service: the card says so. */
  booked?: boolean | undefined;
  /** Day before today: the card pales, its gauges lose their colour. */
  past?: boolean | undefined;
  /** Under the card's texts: « Réserver », or why the service cannot be booked. */
  children?: ReactNode;
}

/** One service: its day, the seats left or each item with its portions left, and what the staff wrote about it. */
export function ServiceCard({
  service,
  variant,
  restaurantName,
  past = false,
  booked = false,
  children,
}: ServiceCardProps) {
  const { detail } = service;
  return (
    <article
      className={styles["card"]}
      data-variant={variant}
      data-accent={accentOf(service.restaurant)}
      data-past={past || undefined}
    >
      <header className={styles["top"]}>
        <div>
          {restaurantName === undefined ? null : (
            <p className={`kicker ${styles["restaurant"]}`}>{restaurantName}</p>
          )}
          <h2 className={styles["date"]}>
            {variant === "list" ? (
              <Link
                to="/$restaurant/$date"
                params={{ restaurant: service.restaurant, date: service.date }}
              >
                {formatLongDate(service.date)}
              </Link>
            ) : (
              formatLongDate(service.date)
            )}
          </h2>
        </div>
        {detail.mode === "menu" ? (
          <CapacityPill
            percent={freePercent(detail.capacity, detail.seatsBooked)}
            state={capacityClass(detail.capacity, detail.seatsBooked)}
          >
            <FormattedMessage
              id="service.seats.left"
              defaultMessage="{left, number} / {capacity, plural, one {# couvert} other {# couverts}}"
              description="jauge d'un service à menu : couverts encore libres sur la capacité (« 8 / 30 couverts »)"
              values={{
                left: remaining(detail.capacity, detail.seatsBooked),
                capacity: detail.capacity,
              }}
            />
          </CapacityPill>
        ) : null}
      </header>
      {booked ? (
        <p className={styles["booked"]}>
          <CheckIcon />
          <FormattedMessage
            id="service.booked"
            defaultMessage="Vous avez réservé"
            description="marque de la fiche d'un service sur lequel le compte connecté a une réservation"
          />
        </p>
      ) : null}
      <ServiceTextBlock
        label={
          <FormattedMessage
            id="service.theme.label"
            defaultMessage="Thème du jour"
            description="surtitre du bloc thème de la fiche d'un service"
          />
        }
        text={service.theme}
      />
      {detail.mode === "menu" ? (
        <ServiceTextBlock
          label={
            <FormattedMessage
              id="service.menu.label"
              defaultMessage="Menu du jour"
              description="surtitre du bloc menu de la fiche d'un service à menu"
            />
          }
          text={detail.menu}
        />
      ) : null}
      <ServiceTextBlock
        label={
          <FormattedMessage
            id="service.note.label"
            defaultMessage="Note"
            description="surtitre du bloc note de la fiche d'un service"
          />
        }
        text={service.note}
      />
      {detail.mode === "items" && detail.items.length > 0 ? (
        <ul className={styles["items"]}>
          {detail.items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      ) : null}
      {children}
    </article>
  );
}

/** Card of a day on which the restaurant does not open. */
export function NoServiceCard({ date, past }: { date: IsoDate; past: boolean }) {
  return (
    <div className={styles["card"]} data-variant="detail" data-past={past || undefined}>
      <div className={styles["top"]}>
        <h2 className={styles["date"]}>{formatLongDate(date)}</h2>
      </div>
      <p className={styles["empty"]}>
        <FormattedMessage
          id="service.none"
          defaultMessage="Aucune réservation possible ce jour-là."
          description="fiche d'un jour sans service"
        />
      </p>
    </div>
  );
}

/** Row of buttons at the bottom of a card. */
export function ServiceActions({ children }: { children: ReactNode }) {
  return <div className={styles["actions"]}>{children}</div>;
}

/** Why « Réserver » is missing: « Complet. », « Tous les plats sont épuisés. » */
export function ServiceRemark({ children }: { children: ReactNode }) {
  return <p className={styles["remark"]}>{children}</p>;
}

interface TextBlockProps {
  /** Small capitals above the text. */
  label: ReactNode;
  /** Typed by the staff, shown as is. Empty: no block. */
  text: string;
}

/** A block of a card: small capitals over a text. */
export function ServiceTextBlock({ label, text }: TextBlockProps) {
  if (text === "") return null;
  return (
    <div className={styles["block"]}>
      <span className="kicker">{label}</span>
      <p className={styles["text"]}>{text}</p>
    </div>
  );
}

function ItemName({ item }: { item: ServiceItem }) {
  const intl = useIntl();
  if (item.legacyVoucher) return intl.formatMessage(withVoucher, { name: item.name });
  if (item.price === null) return item.name;
  return intl.formatMessage(withPrice, { name: item.name, price: formatCents(item.price) });
}

function ItemRow({ item }: { item: ServiceItem }) {
  return (
    <li className={styles["item"]}>
      <span className={styles["itemName"]}>
        <ItemName item={item} />
      </span>
      <span className={styles["itemGauge"]}>
        <CapacityPill
          percent={freePercent(item.stock, item.booked)}
          state={capacityClass(item.stock, item.booked)}
          fullLabel={
            <FormattedMessage
              id="service.item.soldOut"
              defaultMessage="Épuisé"
              description="mot d'état d'un plat dont toutes les portions sont réservées"
            />
          }
        >
          <FormattedMessage
            id="service.item.left"
            defaultMessage="{left, number} / {stock, number}"
            description="jauge d'un plat : portions encore libres sur le stock (« 6 / 20 »)"
            values={{ left: remaining(item.stock, item.booked), stock: item.stock }}
          />
        </CapacityPill>
      </span>
    </li>
  );
}
