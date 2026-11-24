import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { capacityClass, freePercent, remaining } from "@/domain/capacity";
import { accentOf } from "@/features/restaurants/accent";
import type { Service, ServiceItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";
import { CapacityPill } from "@/ui/feedback/CapacityPill";

import styles from "@/features/services/ServiceCard.module.css";

interface ServiceCardProps {
  service: Service;
  /** Name of the service's restaurant, shown above the date. */
  restaurantName: string;
}

/** One service in a list: its day, what is served, and what is left. The day links to the service page. */
export function ServiceCard({ service, restaurantName }: ServiceCardProps) {
  const { detail } = service;
  return (
    <article className={styles["card"]} data-accent={accentOf(service.restaurant)}>
      <header className={styles["top"]}>
        <div>
          <p className="kicker">{restaurantName}</p>
          <h2 className={styles["date"]}>
            <Link
              to="/$restaurant/$date"
              params={{ restaurant: service.restaurant, date: service.date }}
            >
              {formatLongDate(service.date)}
            </Link>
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
      {service.theme === "" ? null : <p className={styles["theme"]}>{service.theme}</p>}
      {detail.mode === "menu" ? (
        <p className={styles["menu"]}>{detail.menu}</p>
      ) : (
        <ul className={styles["items"]}>
          {detail.items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {service.note === "" ? null : <p className="text-muted">{service.note}</p>}
    </article>
  );
}

function ItemRow({ item }: { item: ServiceItem }) {
  return (
    <li className={styles["item"]}>
      <span className={styles["itemName"]}>{item.name}</span>
      {item.price === null ? null : <span className="num">{formatCents(item.price)}</span>}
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
    </li>
  );
}
