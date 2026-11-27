import { Link } from "@tanstack/react-router";
import { useId } from "react";
import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import {
  agendaRowId,
  cutoffWhen,
  isQuiet,
  itemsShown,
  itemStock,
  needsYear,
  ownCount,
  priceShown,
  seatsShown,
  showsCutoff,
  type AgendaEntry,
  type Offer,
} from "@/features/services/agenda";
import {
  bookedText,
  bookText,
  closedText,
  cutoffDayBeforeText,
  cutoffOtherText,
  cutoffSameDayText,
  externalPriceText,
  fullText,
  itemFewText,
  itemSoldOutText,
  moreItemsText,
  onSiteText,
  orderedText,
  ordersClosedText,
  orderText,
  rowLabel,
  seatsText,
  soldOutText,
  soonText,
  staffPriceText,
  studentPriceText,
  takeawayText,
} from "@/features/services/agenda-messages";
import type { PublicItem, Service } from "@/features/services/services-query";
import type { Tier } from "@/features/session/me";
import { formatCents } from "@/intl/amounts";
import { formatDayLabel, formatParisDayTime, formatParisTime } from "@/intl/dates";
import { CheckIcon } from "@/ui/icons";

import styles from "@/features/services/AgendaRow.module.css";

interface AgendaRowProps {
  entry: AgendaEntry;
  /** The account's tier, whose price the row shows; `null`: the three prices. */
  tier: Tier | null;
  today: IsoDate;
}

/**
 * One restaurant on one date. The whole row is one link, to the page of its service on both kinds of day; the action
 * drawn at its end is part of it, not a second link. A service one can neither book nor order is one quiet line.
 */
export function AgendaRow({ entry, tier, today }: AgendaRowProps) {
  const intl = useIntl();
  const id = useId();
  const { service, offer, booking } = entry;
  const count = booking === undefined ? 0 : ownCount(booking);
  const quiet = isQuiet(offer);
  const label = intl.formatMessage(rowLabel, {
    date: formatDayLabel(service.date, needsYear(service.date, today)),
    restaurant: entry.restaurantName,
    mode: service.detail.mode,
    offer,
    count,
  });
  return (
    <Link
      to="/$restaurant/$date"
      params={{ restaurant: service.restaurant, date: service.date }}
      // A row one booked leads to the booking: its ticket unfolded.
      search={booking === undefined ? {} : { ticket: "open" }}
      id={agendaRowId(service.restaurant, service.date)}
      className={styles["row"]}
      data-accent={accentOf(service.restaurant)}
      data-offer={offer}
      data-quiet={quiet || undefined}
      data-service={`${service.date}-${service.restaurant}`}
      aria-label={label}
      aria-describedby={quiet ? undefined : `${id}-what ${id}-facts`}
    >
      <span className={styles["head"]}>
        <span className={styles["restaurant"]}>{entry.restaurantName}</span>
        {quiet ? (
          <span className={styles["reason"]}>{offerText(intl, offer, service)}</span>
        ) : (
          <span className={styles["mode"]}>
            {intl.formatMessage(service.detail.mode === "menu" ? onSiteText : takeawayText)}
          </span>
        )}
      </span>
      {quiet ? null : (
        <>
          <span id={`${id}-what`} className={styles["what"]}>
            {service.theme === "" ? null : <span className={styles["theme"]}>{service.theme}</span>}
            {service.detail.mode === "menu" ? (
              <span className={styles["menu"]}>{service.detail.menu}</span>
            ) : (
              <ItemLines items={service.detail.items} />
            )}
            <TierPrices service={service} tier={tier} />
          </span>
          <span id={`${id}-facts`} className={styles["facts"]}>
            <Facts service={service} tier={tier} />
            {showsCutoff(offer) ? (
              <span className={styles["cutoff"]}>{cutoffText(intl, service)}</span>
            ) : null}
          </span>
          <span className={styles["mark"]} data-own={booking === undefined ? undefined : true}>
            {booking === undefined ? null : <CheckIcon />}
            {offerText(intl, offer, service, count)}
          </span>
        </>
      )}
    </Link>
  );
}

/** The items of a takeaway day, one per line: name, stock when low or out, price. */
function ItemLines({ items }: { items: readonly PublicItem[] }) {
  const intl = useIntl();
  const { shown, more } = itemsShown(items);
  return (
    <span className={styles["items"]}>
      {shown.map((item) => {
        const stock = itemStock(item);
        return (
          <span
            key={item.id}
            className={styles["item"]}
            data-sold-out={stock?.kind === "soldOut" || undefined}
          >
            <span className={styles["itemName"]}>{item.name}</span>
            {stock === null ? null : (
              <span className={styles["stock"]} data-stock={stock.kind}>
                {stock.kind === "few"
                  ? intl.formatMessage(itemFewText, { left: stock.left })
                  : intl.formatMessage(itemSoldOutText)}
              </span>
            )}
            <span className={styles["itemPrice"]}>{formatCents(item.price)}</span>
          </span>
        );
      })}
      {more === 0 ? null : (
        <span className={styles["more"]}>{intl.formatMessage(moreItemsText, { count: more })}</span>
      )}
    </span>
  );
}

/** For whoever has no tier, the three prices of a menu on a line of their own. */
function TierPrices({ service, tier }: { service: Service; tier: Tier | null }) {
  const intl = useIntl();
  const price = priceShown(service, tier);
  if (price?.kind !== "tiers") return null;
  const tiers = [
    { label: studentPriceText, cents: price.student },
    { label: staffPriceText, cents: price.staff },
    { label: externalPriceText, cents: price.external },
  ];
  return (
    <span className={styles["tiers"]}>
      {tiers.map(({ label, cents }) => (
        <span key={label.id} className={styles["tier"]}>
          <span className={styles["tierName"]}>{intl.formatMessage(label)}</span>
          <span className={styles["price"]}>{formatCents(cents)}</span>
        </span>
      ))}
    </span>
  );
}

/** The account's price on a menu day, then the seats left. */
function Facts({ service, tier }: { service: Service; tier: Tier | null }) {
  const intl = useIntl();
  const price = priceShown(service, tier);
  const seats = seatsShown(service);
  return (
    <>
      {price?.kind === "tier" ? (
        <span className={styles["price"]}>{formatCents(price.cents)}</span>
      ) : null}
      {seats === null ? null : (
        <span className={styles["seats"]} data-few={seats.few || undefined}>
          {intl.formatMessage(seatsText, { left: seats.left })}
        </span>
      )}
    </>
  );
}

/** Until when one can book or order, without the date the heading already says. */
function cutoffText(intl: IntlShape, service: Service): string {
  const when = cutoffWhen(service.date, service.closesAt);
  if (when === "other") {
    return intl.formatMessage(cutoffOtherText, { cutoff: formatParisDayTime(service.closesAt) });
  }
  return intl.formatMessage(when === "sameDay" ? cutoffSameDayText : cutoffDayBeforeText, {
    time: formatParisTime(service.closesAt),
  });
}

function offerText(intl: IntlShape, offer: Offer, service: Service, count = 0): string {
  switch (offer) {
    case "book": {
      return intl.formatMessage(bookText);
    }
    case "order": {
      return intl.formatMessage(orderText);
    }
    case "booked": {
      return intl.formatMessage(bookedText, { count });
    }
    case "ordered": {
      return intl.formatMessage(orderedText, { count });
    }
    case "closed": {
      return intl.formatMessage(service.detail.mode === "menu" ? closedText : ordersClosedText);
    }
    case "full": {
      return intl.formatMessage(fullText);
    }
    case "soldOut": {
      return intl.formatMessage(soldOutText);
    }
    default: {
      return intl.formatMessage(soonText);
    }
  }
}
