import { useIntl } from "react-intl";

import type { Facts } from "@/features/booking/service-view";
import { ItemList } from "@/features/services/ItemList";
import {
  noItemsText,
  orderCutoffText,
  ordersClosedText,
  themeText,
} from "@/features/services/service-messages";
import type { ItemsService } from "@/features/services/services-query";
import { formatParisDayTime } from "@/intl/dates";

import styles from "@/features/services/ServiceDetails.module.css";

interface ItemsDetailsProps {
  service: ItemsService;
  /** What the facts block says, `factsOf`: the portions left of each item and the cutoff. */
  facts: Pick<Facts, "seats" | "cutoff">;
}

/** What one needs to decide on a takeaway day: theme, note, each item with its price, options and portions left. */
export function ItemsDetails({ service, facts }: ItemsDetailsProps) {
  const intl = useIntl();
  const { items } = service.detail;
  return (
    <div className={styles["details"]}>
      {service.theme === "" ? null : (
        <p className={styles["theme"]}>{intl.formatMessage(themeText, { theme: service.theme })}</p>
      )}
      {service.note === "" ? null : <p className={styles["note"]}>{service.note}</p>}
      {items.length === 0 ? (
        <p className={styles["note"]}>{intl.formatMessage(noItemsText)}</p>
      ) : (
        <ItemList items={items} detail="full" left={facts.seats} />
      )}
      {facts.cutoff === null ? null : (
        <div className={styles["facts"]}>
          <p className={styles["cutoff"]}>
            {intl.formatMessage(facts.cutoff === "until" ? orderCutoffText : ordersClosedText, {
              cutoff: formatParisDayTime(service.closesAt),
            })}
          </p>
        </div>
      )}
    </div>
  );
}
