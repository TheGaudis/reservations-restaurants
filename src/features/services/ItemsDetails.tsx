import { useIntl } from "react-intl";

import { ItemList } from "@/features/services/ItemList";
import { noItemsText, orderCutoffText, themeText } from "@/features/services/service-messages";
import type { ItemsService } from "@/features/services/services-query";
import { formatParisDayTime } from "@/intl/dates";

import styles from "@/features/services/ServiceDetails.module.css";

interface ItemsDetailsProps {
  service: ItemsService;
  /** The cutoff is still ahead, and the service neither past nor cancelled. */
  showCutoff: boolean;
}

/** What one needs to decide on a takeaway day: theme, note, each item with its price, options and portions left. */
export function ItemsDetails({ service, showCutoff }: ItemsDetailsProps) {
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
        <ItemList items={items} detail="full" />
      )}
      {showCutoff ? (
        <div className={styles["facts"]}>
          <p className={styles["cutoff"]}>
            {intl.formatMessage(orderCutoffText, {
              cutoff: formatParisDayTime(service.closesAt),
            })}
          </p>
        </div>
      ) : null}
    </div>
  );
}
