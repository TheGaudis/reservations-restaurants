import { Link } from "@tanstack/react-router";
import { Fragment, useId } from "react";
import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import {
  cutoffWhen,
  fewSeatsLeft,
  isQuiet,
  itemStock,
  needsYear,
  ownCount,
  priceShown,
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
  fewSeatsText,
  fromPriceText,
  fullText,
  itemFewText,
  itemSoldOutText,
  onSiteText,
  orderedText,
  ordersClosedText,
  orderText,
  rowLabel,
  soldOutText,
  soonText,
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
  /** The account's tier, whose price the row shows; `null`: the lowest price, « dès ». */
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
      id={rowId(service)}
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
            <span className={styles["menu"]}>
              {service.detail.mode === "menu" ? (
                service.detail.menu
              ) : (
                <ItemNames items={service.detail.items} />
              )}
            </span>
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

/** The id of the row of a service, which the way back from its page scrolls to. */
function rowId(service: Pick<Service, "date" | "restaurant">): string {
  return `service-${service.date}-${service.restaurant}`;
}

/** The names of the items of a takeaway day in one sentence, each with its stock when low or out. */
function ItemNames({ items }: { items: readonly PublicItem[] }) {
  const intl = useIntl();
  const parts = intl.formatListToParts(
    items.map((item) => item.name),
    { type: "conjunction" },
  );
  const literals = parts.filter((part) => part.type === "literal").map((part) => part.value);
  return items.map((item, index) => {
    const stock = itemStock(item);
    return (
      <Fragment key={item.id}>
        <span data-sold-out={stock?.kind === "soldOut" || undefined}>
          {item.name}
          {stock === null ? null : (
            <span className={styles["stock"]} data-stock={stock.kind}>
              {stock.kind === "few"
                ? intl.formatMessage(itemFewText, { left: stock.left })
                : intl.formatMessage(itemSoldOutText)}
            </span>
          )}
        </span>
        {literals[index] ?? null}
      </Fragment>
    );
  });
}

/** « 4,95 € » at the account's tier, « dès 1,50 € » otherwise; then the seats left, when few. */
function Facts({ service, tier }: { service: Service; tier: Tier | null }) {
  const intl = useIntl();
  const price = priceShown(service, tier);
  const few = fewSeatsLeft(service);
  return (
    <>
      {price === null ? null : (
        <span className={styles["price"]}>
          {price.kind === "tier"
            ? formatCents(price.cents)
            : intl.formatMessage(fromPriceText, { price: formatCents(price.cents) })}
        </span>
      )}
      {few === null ? null : (
        <span className={styles["few"]}>{intl.formatMessage(fewSeatsText, { left: few })}</span>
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
