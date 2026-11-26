import { useState } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { MenuService } from "@/features/services/services-query";
import { formatLongDate, formatShortDate } from "@/intl/dates";

import styles from "@/features/staff/PastMenuPicker.module.css";

/** Past days offered: the latest ones are those worth taking again. */
const SHOWN = 8;

const pickLabel = defineMessage<{ date: string; menu: string }>({
  id: "staff.open.past.pick",
  defaultMessage: "Reprendre le menu du {date} : {menu}",
  description: "ouvrir un jour : nom accessible du bouton qui reprend le menu d'un jour passé",
});

const themedMenu = defineMessage<{ theme: string; menu: string }>({
  id: "staff.open.past.themedMenu",
  defaultMessage: "{theme} · {menu}",
  description: "ouvrir un jour : thème et menu d'un jour passé, sur une ligne",
});

interface PastMenuPickerProps {
  /** Past services of the restaurant, most recent first. */
  services: readonly MenuService[];
  /** Copies what `service` served into the form. */
  onPick: (service: MenuService) => void;
}

/** « Reprendre un jour précédent »: the latest days of the restaurant, one button each that copies its menu. */
export function PastMenuPicker({ services, onPick }: PastMenuPickerProps) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  return (
    <details
      className={styles["picker"]}
      open={open}
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary className={styles["summary"]}>
        <FormattedMessage
          id="staff.open.past.summary"
          defaultMessage="Reprendre un jour précédent"
          description="ouvrir un jour : titre repliable de la liste des jours passés dont on peut reprendre le menu"
        />
      </summary>
      <ul className={styles["list"]}>
        {services.slice(0, SHOWN).map((service) => (
          <li key={service.id}>
            <button
              type="button"
              className={styles["day"]}
              aria-label={intl.formatMessage(pickLabel, {
                date: formatLongDate(service.date),
                menu: service.detail.menu,
              })}
              onClick={() => {
                onPick(service);
                setOpen(false);
              }}
            >
              <span className={styles["date"]}>{formatShortDate(service.date)}</span>
              <span className={styles["menu"]}>
                {service.theme === ""
                  ? service.detail.menu
                  : intl.formatMessage(themedMenu, {
                      theme: service.theme,
                      menu: service.detail.menu,
                    })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
