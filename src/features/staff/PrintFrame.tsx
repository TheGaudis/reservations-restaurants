import type { ReactNode } from "react";
import {
  defineMessage,
  FormattedMessage,
  useIntl,
  type IntlShape,
  type MessageDescriptor,
} from "react-intl";

import type { IsoDate } from "@/domain/paris";
import logoUrl from "@/features/shell/logo.svg";
import { removedAccountText } from "@/features/staff/staff-messages";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";

import styles from "@/features/staff/PrintFrame.module.css";

// The frame every printed sheet shares, and the pieces both kinds of day print. The foot of the paper is in the
// page margin (`styles/print.css`), not here.

const sheetLabel = defineMessage<{ sheet: string; restaurant: string }>({
  id: "staff.print.kicker",
  defaultMessage: "{sheet} · {restaurant}",
  description: "feuilles imprimées : nom d'une feuille (« Salle · Restaurant Pédagogique »)",
});
const printedAtText = defineMessage<{ when: string }>({
  id: "staff.print.printedAt",
  defaultMessage: "Imprimé le {when}",
  description:
    "feuilles imprimées : quand elles l'ont été (« Imprimé le jeudi 26 novembre à 14 h 05 »)",
});
const dot = defineMessage<{ before: string; after: string }>({
  id: "staff.print.total.dot",
  defaultMessage: "{before} · {after}",
  description: "feuilles imprimées : séparateur des parties d'un total (« 12 couverts · 67,80 € »)",
});
const toTick = defineMessage({
  id: "staff.print.toTick",
  defaultMessage: "À cocher",
  description: "feuilles imprimées : texte masqué de la case à cocher de chaque ligne",
});
const toFill = defineMessage({
  id: "staff.print.toFill",
  defaultMessage: "À remplir",
  description: "feuilles imprimées : texte masqué d'une case laissée vide pour écrire à la main",
});

/** Non-empty `parts` joined two by two with `join`. */
export function joinParts(
  parts: readonly string[],
  join: (before: string, after: string) => string,
): string {
  const [first = "", ...rest] = parts.filter((part) => part !== "");
  return rest.reduce(join, first);
}

/** The parts of a total joined by « · », empty ones left out (« 12 couverts · 8 élèves · 67,80 € »). */
export function dotted(intl: IntlShape, parts: readonly string[]): string {
  return joinParts(parts, (before, after) => intl.formatMessage(dot, { before, after }));
}

interface PrintFrameProps {
  /** Colours of the restaurant; without it, the blue of the school. */
  accent: "r1" | "r2" | undefined;
  restaurantName: string;
  /** What the sheet is for: « Salle », « Cuisine », « Retrait ». */
  sheet: MessageDescriptor;
  date: IsoDate;
  /** When the page was loaded, from its loader. */
  printedAt: number;
  /** `PrintInfo` items, in order. */
  infos: ReactNode;
  children: ReactNode;
}

/**
 * One sheet, from top to bottom: the stripe of the school, its logo and when the sheet was printed, the restaurant
 * with the mark of its colour and the name of the sheet, the day, what is known of it, the body.
 */
export function PrintFrame({
  accent,
  restaurantName,
  sheet,
  date,
  printedAt,
  infos,
  children,
}: PrintFrameProps) {
  const intl = useIntl();
  const sheetName = intl.formatMessage(sheet);
  return (
    <section
      className={styles["sheet"]}
      data-accent={accent}
      aria-label={intl.formatMessage(sheetLabel, { sheet: sheetName, restaurant: restaurantName })}
    >
      <div className={styles["stripe"]} />
      <header className={styles["head"]}>
        <img className={styles["logo"]} src={logoUrl} alt="" />
        <p className={styles["school"]}>
          <FormattedMessage
            id="staff.print.school"
            defaultMessage="Lycée professionnel Aristide Briand"
            description="en-tête des feuilles imprimées, première ligne"
          />
          <br />
          <FormattedMessage
            id="staff.print.restaurants"
            defaultMessage="Restaurants pédagogiques"
            description="en-tête des feuilles imprimées, seconde ligne"
          />
        </p>
        <p className={styles["printed"]}>
          {intl.formatMessage(printedAtText, { when: formatParisDayTime(printedAt) })}
        </p>
      </header>
      <div className={styles["titleRow"]}>
        <h2 className={styles["title"]}>{restaurantName}</h2>
        <p className={styles["sheetName"]}>{sheetName}</p>
      </div>
      <p className={styles["date"]}>{formatLongDate(date)}</p>
      <dl className={styles["infos"]}>{infos}</dl>
      {children}
    </section>
  );
}

/**
 * The end of a sheet someone answers for: its total, then « Nom du responsable » and « Signature » with their
 * writing lines. With a `recap`, a last table, that table takes the left of the paper and the rest its right. It is
 * never split across two pages.
 */
export function PrintClosing(props: { recap?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles["closing"]} data-split={props.recap !== undefined || undefined}>
      {props.recap === undefined ? null : <div>{props.recap}</div>}
      <div>
        {props.children}
        <div className={styles["signature"]}>
          <p>
            <FormattedMessage
              id="staff.print.signatory"
              defaultMessage="Nom du responsable"
              description="feuilles imprimées : intitulé de la signature, à gauche, suivi d'un trait pour écrire"
            />
          </p>
          <p>
            <FormattedMessage
              id="staff.print.signature"
              defaultMessage="Signature"
              description="feuilles imprimées : intitulé de la signature, à droite, suivi d'un trait pour écrire"
            />
          </p>
        </div>
      </div>
    </div>
  );
}

/** One thing known of the day, in the block under the date; `wide` for the menu. */
export function PrintInfo(props: { label: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={styles["info"]} data-wide={props.wide === true || undefined}>
      <dt>{props.label}</dt>
      <dd>{props.children}</dd>
    </div>
  );
}

/** « Thème », left out when the day has none. */
export function ThemeInfo({ theme }: { theme: string }) {
  if (theme === "") return null;
  return (
    <PrintInfo
      label={
        <FormattedMessage
          id="staff.print.info.theme"
          defaultMessage="Thème"
          description="feuilles imprimées : intitulé d'une information du jour"
        />
      }
    >
      {theme}
    </PrintInfo>
  );
}

/** « Ouvert par »: who created the day, or « Non renseigné ». */
export function OpenedByInfo({ openerName }: { openerName: string | null }) {
  return (
    <PrintInfo
      label={
        <FormattedMessage
          id="staff.print.info.openedBy"
          defaultMessage="Ouvert par"
          description="feuilles imprimées : intitulé d'une information du jour, la personne qui l'a créé"
        />
      }
    >
      {openerName ?? (
        <FormattedMessage
          id="staff.print.info.openedBy.none"
          defaultMessage="Non renseigné"
          description="feuilles imprimées : « Ouvert par » d'un jour dont on ne sait pas qui l'a créé"
        />
      )}
    </PrintInfo>
  );
}

/** The total under the tables: its label on the left, « Total » unless said otherwise, its value on the right. */
export function PrintTotal(props: { label?: ReactNode; children: string }) {
  return (
    <p className={styles["total"]}>
      <span>
        {props.label ?? (
          <FormattedMessage
            id="staff.print.total.label"
            defaultMessage="Total"
            description="feuilles imprimées : intitulé du total"
          />
        )}
      </span>
      <b>{props.children}</b>
    </p>
  );
}

/** The single row of a table with nothing to list. */
export function EmptyRow({ columns, children }: { columns: number; children: ReactNode }) {
  return (
    <tr>
      <td className={styles["empty"]} colSpan={columns}>
        {children}
      </td>
    </tr>
  );
}

/** The head of the column of boxes to tick, named for a screen reader only. */
export function TickHead({ children }: { children: ReactNode }) {
  return (
    <th scope="col" className={styles["tick"]}>
      <span className="visually-hidden">{children}</span>
    </th>
  );
}

/** A box to tick by hand. */
export function TickCell() {
  const intl = useIntl();
  return (
    <td className={styles["tick"]}>
      <span className={styles["box"]} aria-hidden="true" />
      <span className="visually-hidden">{intl.formatMessage(toTick)}</span>
    </td>
  );
}

/** A cell left empty, to write in by hand. */
export function BlankCell() {
  const intl = useIntl();
  return (
    <td>
      <span className="visually-hidden">{intl.formatMessage(toFill)}</span>
    </td>
  );
}

/** The name of a booking's person; in italics, « Compte supprimé » when the account is gone. */
export function PersonName({ name }: { name: string | null }) {
  const intl = useIntl();
  return (
    <span className={styles["person"]} data-missing={name === null || undefined}>
      {name ?? intl.formatMessage(removedAccountText)}
    </span>
  );
}

export interface PrintRemark {
  id: string;
  name: string | null;
  /** Beside the name: how many seats the remark concerns. */
  detail?: string;
  text: string;
}

/** What the kitchen must read before it cooks: each remark with whose it is. */
export function PrintRemarks(props: {
  title: string;
  empty: ReactNode;
  remarks: readonly PrintRemark[];
}) {
  return (
    <>
      <h3 className={styles["section"]}>{props.title}</h3>
      {props.remarks.length === 0 ? (
        <p className={styles["note"]}>{props.empty}</p>
      ) : (
        <ul className={styles["remarks"]}>
          {props.remarks.map((remark) => (
            <li key={remark.id} className={styles["remark"]}>
              <span className={styles["who"]}>
                <PersonName name={remark.name} />
                {remark.detail === undefined ? null : (
                  <span className={styles["detail"]}>{remark.detail}</span>
                )}
              </span>
              <span className={styles["remarkText"]}>{remark.text}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Which sheet of a day: the list of its people, or what the kitchen prepares. */
export type SheetKind = "list" | "kitchen";

/** The sheets of a day, one under the other on screen, one per page in print. */
export function SheetStack({ children }: { children: ReactNode }) {
  return <div className={styles["sheets"]}>{children}</div>;
}
