import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { Account, PersonKind } from "@/features/staff/staff-booking-rules";
import { accountSearchQuery } from "@/features/staff/staff-service-query";
import { intl as appIntl } from "@/intl/intl";
import { Button } from "@/ui/button/Button";
import { withFieldGroup } from "@/ui/form/app-form";

import styles from "@/features/staff/StaffBookingForm.module.css";

/** The search starts at two characters, as `staffBookings.searchAccounts` does. */
const SEARCH_MIN_LENGTH = 2;

const nameLabel = defineMessage({
  id: "staff.booking.name.label",
  defaultMessage: "Nom et prénom",
  description: "réservation saisie par l'équipe : libellé du nom de la personne",
});
const nameHelp = defineMessage({
  id: "staff.booking.name.help",
  defaultMessage: "Les comptes dont le nom ou l'adresse correspond s'affichent dessous.",
  description:
    "réservation saisie par l'équipe : aide sous le nom, qui sert aussi à chercher un compte",
});
const classLabel = defineMessage({
  id: "staff.booking.className.label",
  defaultMessage: "Classe ou service (facultatif)",
  description: "réservation saisie par l'équipe : libellé de la classe de la personne",
});
const accountsLabel = defineMessage({
  id: "staff.booking.accounts.label",
  defaultMessage: "Comptes correspondants",
  description: "réservation saisie par l'équipe : nom de la liste des comptes trouvés",
});
const pickAccount = defineMessage<{ name: string }>({
  id: "staff.booking.accounts.pick",
  defaultMessage: "Réserver pour le compte de {name}",
  description: "réservation saisie par l'équipe : nom accessible du bouton qui choisit un compte",
});

interface PersonValues {
  name: string;
  className: string;
  account: Account | null;
}

const personDefaults: PersonValues = { name: "", className: "", account: null };
const personProps: { kind: PersonKind } = { kind: "new" };

/**
 * Who a booking or an order staff write is for, when it has no account yet: a typed name and class, the name also
 * looking for accounts (`new` only), and the account picked among them in place of the name. Bound to the fields
 * `name`, `className` and `account` of the form.
 */
export const PersonFields = withFieldGroup({
  defaultValues: personDefaults,
  props: personProps,
  render: ({ group, kind }) => {
    return (
      <group.Subscribe selector={(state) => state.values.account}>
        {(account) =>
          account === null ? (
            <>
              <group.AppField name="name">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    enterKeyHint="next"
                    label={appIntl.formatMessage(nameLabel)}
                    description={kind === "new" ? appIntl.formatMessage(nameHelp) : undefined}
                  />
                )}
              </group.AppField>
              {kind === "new" ? (
                <group.Subscribe selector={(state) => state.values.name.trim()}>
                  {(text) => (
                    <AccountResults
                      text={text}
                      onPick={(picked) => {
                        group.setFieldValue("account", picked);
                      }}
                    />
                  )}
                </group.Subscribe>
              ) : null}
              <group.AppField name="className">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    enterKeyHint="next"
                    label={appIntl.formatMessage(classLabel)}
                  />
                )}
              </group.AppField>
            </>
          ) : (
            <AccountCard
              name={account.name}
              className={account.className}
              email={account.email}
              onChange={() => {
                group.setFieldValue("account", null);
              }}
            />
          )
        }
      </group.Subscribe>
    );
  },
});

interface AccountResultsProps {
  /** What was typed in the name field. */
  text: string;
  onPick: (account: Account) => void;
}

/** The accounts matching the typed name, each a button that attaches the booking to it. Nothing until two characters. */
function AccountResults({ text, onPick }: AccountResultsProps) {
  const intl = useIntl();
  const { data: accounts = [] } = useQuery({
    ...accountSearchQuery(text),
    enabled: text.length >= SEARCH_MIN_LENGTH,
    placeholderData: keepPreviousData,
  });
  if (text.length < SEARCH_MIN_LENGTH || accounts.length === 0) return null;
  return (
    <section className={styles["results"]} aria-label={intl.formatMessage(accountsLabel)}>
      <p className={styles["hint"]}>
        <FormattedMessage
          id="staff.booking.accounts.intro"
          defaultMessage="Ou réservez pour un compte : la personne verra la réservation et pourra la modifier."
          description="réservation saisie par l'équipe : phrase au-dessus des comptes trouvés"
        />
      </p>
      <ul className={styles["list"]}>
        {accounts.map((account) => (
          <li key={account.id}>
            <Button
              className={styles["pick"]}
              aria-label={intl.formatMessage(pickAccount, { name: account.name })}
              onClick={() => {
                onPick(account);
              }}
            >
              <AccountText {...account} />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface AccountTextProps {
  name: string | null;
  className: string | null;
  email?: string | undefined;
}

function AccountText({ name, className, email }: AccountTextProps) {
  return (
    <span className={styles["account"]}>
      <span className={styles["name"]}>
        {name ?? (
          <FormattedMessage
            id="staff.booking.account.removed"
            defaultMessage="Compte supprimé"
            description="réservation modifiée par l'équipe : à la place du nom, quand le compte n'existe plus"
          />
        )}
      </span>
      {className === null ? null : <span className={styles["detail"]}>{className}</span>}
      {email === undefined ? null : <span className={styles["detail"]}>{email}</span>}
    </span>
  );
}

interface AccountCardProps extends AccountTextProps {
  /** Goes back to the typed name: only while adding. */
  onChange?: (() => void) | undefined;
}

/** The account the booking is for, whose name the form does not change. */
export function AccountCard({ onChange, ...account }: AccountCardProps) {
  return (
    <div className={styles["card"]}>
      <p className={styles["kicker"]}>
        <FormattedMessage
          id="staff.booking.account.kicker"
          defaultMessage="Pour le compte de"
          description="réservation saisie par l'équipe : surtitre du compte de la personne"
        />
      </p>
      <AccountText {...account} />
      <p className={styles["hint"]}>
        <FormattedMessage
          id="staff.booking.account.help"
          defaultMessage="La personne voit cette réservation dans son compte et peut la modifier jusqu'à l'heure limite."
          description="réservation d'un compte saisie par l'équipe : ce que la personne en voit"
        />
      </p>
      {onChange === undefined ? null : (
        <Button size="small" className={styles["change"]} onClick={onChange}>
          <FormattedMessage
            id="staff.booking.account.change"
            defaultMessage="Saisir un nom à la place"
            description="réservation saisie par l'équipe : bouton qui retire le compte choisi"
          />
        </Button>
      )}
    </div>
  );
}
