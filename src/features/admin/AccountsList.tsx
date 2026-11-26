import { useId, useState } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { filterAccounts, type Account } from "@/features/admin/accounts";
import { adminRefusalMessage, type AdminRefusal } from "@/features/admin/admin-errors";
import { ROLES, roleLabel } from "@/features/admin/role-messages";
import type { Role } from "@/features/session/me";
import { Button } from "@/ui/button/Button";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { SearchField } from "@/ui/form/SearchField";

import styles from "@/features/admin/AccountsList.module.css";

const searchLabel = defineMessage({
  id: "staff.users.search.label",
  defaultMessage: "Rechercher un compte",
  description: "comptes : libellé de la recherche dans la liste",
});
const searchPlaceholder = defineMessage({
  id: "staff.users.search.placeholder",
  defaultMessage: "Nom ou adresse",
  description: "comptes : exemple de recherche dans la liste",
});
const count = defineMessage<{ count: number }>({
  id: "staff.users.count",
  defaultMessage: "{count, plural, one {# compte} other {# comptes}}",
  description: "comptes : nombre de comptes affichés dans la liste",
});
const noResult = defineMessage<{ search: string }>({
  id: "staff.users.noResult",
  defaultMessage: "Aucun compte ne correspond à « {search} ».",
  description: "comptes : la recherche ne trouve aucun compte",
});
const empty = defineMessage({
  id: "staff.users.empty",
  defaultMessage: "Aucun compte pour l'instant.",
  description: "comptes : la liste est vide",
});
const unnamed = defineMessage({
  id: "staff.users.unnamed",
  defaultMessage: "Nom non renseigné",
  description: "comptes : à la place du nom, pour un compte qui ne l'a pas encore indiqué",
});
const studentTier = defineMessage({
  id: "staff.users.tier.student",
  defaultMessage: "Élève",
  description: "comptes : tarif du compte, élève",
});
const staffTier = defineMessage({
  id: "staff.users.tier.staff",
  defaultMessage: "Personnel",
  description: "comptes : tarif du compte, personnel du lycée",
});
const changeRole = defineMessage({
  id: "staff.users.change",
  defaultMessage: "Changer le rôle",
  description: "comptes : bouton qui ouvre le choix du rôle d'un compte",
});
const changeRoleOf = defineMessage<{ name: string }>({
  id: "staff.users.change.label",
  defaultMessage: "Changer le rôle : {name}",
  description: "comptes : nom accessible du bouton « Changer le rôle » d'une ligne",
});
const roleLegend = defineMessage<{ name: string }>({
  id: "staff.users.role.legend",
  defaultMessage: "Nouveau rôle pour {name}",
  description: "comptes : légende du choix du rôle d'un compte",
});
const pickRole = defineMessage<{ name: string }>({
  id: "staff.users.role.pick",
  defaultMessage: "Choisissez le nouveau rôle pour {name}.",
  description: "comptes : invite tant que le rôle choisi est le rôle actuel",
});
const consequence = defineMessage<{ name: string; from: string; to: string }>({
  id: "staff.users.role.consequence",
  defaultMessage: "{name} aura le rôle {to} au lieu du rôle {from}.",
  description:
    "comptes : ce que confirme le bouton, avec le nom et les deux rôles ; {from} et {to} : « Usager », « Équipe », « Admin »",
});
const ownLoss = defineMessage({
  id: "staff.users.role.ownLoss",
  defaultMessage: "Vous n'aurez plus accès à cette page.",
  description: "comptes : l'administrateur s'apprête à retirer son propre rôle admin",
});

/** What `onSetRole` answers: the refusal, or `null` once the role is changed. */
type SetRole = (account: Account, role: Role) => Promise<AdminRefusal | null>;

interface RoleEditorProps {
  account: Account;
  /** Who the sentences name: the name, or the address of an account without one. */
  name: string;
  own: boolean;
  onSetRole: SetRole;
  onClose: () => void;
}

/** The choice of a new role, and a sentence naming the person and both roles before the change is confirmed. */
function RoleEditor({ account, name, own, onSetRole, onClose }: RoleEditorProps) {
  const intl = useIntl();
  const defaultValues: { role: Role } = { role: account.role };
  const form = useAppForm({
    defaultValues,
    onSubmit: async ({ value, formApi }) => {
      if (value.role === account.role) return;
      const refusal = await onSetRole(account, value.role);
      if (refusal === null) {
        onClose();
        return;
      }
      setFormError(formApi, adminRefusalMessage(intl, refusal));
    },
  });
  return (
    <Form form={form} className={styles["editor"]}>
      <form.AppField name="role">
        {(field) => (
          <field.SegmentedRadio
            legend={intl.formatMessage(roleLegend, { name })}
            options={ROLES.map((role) => ({ value: role, label: roleLabel(intl, role) }))}
          />
        )}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.role}>
        {(role) =>
          role === account.role ? (
            <p className={styles["consequence"]}>{intl.formatMessage(pickRole, { name })}</p>
          ) : (
            <p className={styles["consequence"]} data-change>
              {intl.formatMessage(consequence, {
                name,
                from: roleLabel(intl, account.role),
                to: roleLabel(intl, role),
              })}
              {own && account.role === "admin" ? ` ${intl.formatMessage(ownLoss)}` : null}
            </p>
          )
        }
      </form.Subscribe>
      <form.FormAlert />
      <div className={styles["buttons"]}>
        <form.SubmitButton
          pendingLabel={
            <FormattedMessage
              id="staff.users.role.pending"
              defaultMessage="Enregistrement…"
              description="comptes : bouton de confirmation pendant l'envoi"
            />
          }
        >
          <FormattedMessage
            id="staff.users.role.confirm"
            defaultMessage="Confirmer"
            description="comptes : bouton qui confirme le changement de rôle"
          />
        </form.SubmitButton>
        <Button variant="ghost" onClick={onClose}>
          <FormattedMessage
            id="staff.users.role.close"
            defaultMessage="Annuler"
            description="comptes : bouton qui referme le choix du rôle sans rien changer"
          />
        </Button>
      </div>
    </Form>
  );
}

interface AccountRowProps {
  account: Account;
  own: boolean;
  editing: boolean;
  onEdit: (editing: boolean) => void;
  onSetRole: SetRole;
}

function AccountRow({ account, own, editing, onEdit, onSetRole }: AccountRowProps) {
  const intl = useIntl();
  const editorId = useId();
  const name = account.name === "" ? intl.formatMessage(unnamed) : account.name;
  const details = [
    account.className,
    account.tier === null
      ? null
      : intl.formatMessage(account.tier === "student" ? studentTier : staffTier),
  ].filter((detail) => detail !== null);
  return (
    <li className={styles["row"]}>
      <div className={styles["who"]}>
        <span className={styles["name"]}>
          <span data-missing={account.name === "" || undefined}>{name}</span>
          {own ? (
            <span className={styles["own"]}>
              <FormattedMessage
                id="staff.users.own"
                defaultMessage="Vous"
                description="comptes : marque sur la ligne du compte de l'administrateur connecté"
              />
            </span>
          ) : null}
        </span>
        <span className={styles["detail"]}>{account.email}</span>
        {details.length === 0 ? null : (
          <span className={styles["detail"]}>{details.join(" · ")}</span>
        )}
      </div>
      <div className={styles["side"]}>
        <span className={styles["role"]} data-role={account.role}>
          {roleLabel(intl, account.role)}
        </span>
        <Button
          size="small"
          aria-label={intl.formatMessage(changeRoleOf, {
            name: account.name === "" ? account.email : account.name,
          })}
          aria-expanded={editing}
          aria-controls={editing ? editorId : undefined}
          onClick={() => {
            onEdit(!editing);
          }}
        >
          {intl.formatMessage(changeRole)}
        </Button>
      </div>
      {editing ? (
        <div id={editorId} className={styles["editorSlot"]}>
          <RoleEditor
            account={account}
            name={account.name === "" ? account.email : account.name}
            own={own}
            onSetRole={onSetRole}
            onClose={() => {
              onEdit(false);
            }}
          />
        </div>
      ) : null}
    </li>
  );
}

interface AccountsListProps {
  accounts: readonly Account[];
  /** Account of the admin who reads the list. */
  ownId: Account["id"];
  /** The text of the search box, kept in the URL. */
  search: string;
  onSearchChange: (search: string) => void;
  onSetRole: SetRole;
}

/** Every account under a search box, each with its role and the way to change it, one row at a time. */
export function AccountsList({
  accounts,
  ownId,
  search,
  onSearchChange,
  onSetRole,
}: AccountsListProps) {
  const intl = useIntl();
  const [editing, setEditing] = useState<Account["id"] | null>(null);
  const shown = filterAccounts(accounts, search);
  return (
    <div className={styles["accounts"]}>
      <SearchField
        label={intl.formatMessage(searchLabel)}
        placeholder={intl.formatMessage(searchPlaceholder)}
        value={search}
        onValueChange={onSearchChange}
      />
      <output className={styles["status"]}>
        {accounts.length === 0
          ? intl.formatMessage(empty)
          : shown.length === 0
            ? intl.formatMessage(noResult, { search: search.trim() })
            : intl.formatMessage(count, { count: shown.length })}
      </output>
      {shown.length === 0 ? null : (
        <ul className={styles["list"]}>
          {shown.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              own={account.id === ownId}
              editing={editing === account.id}
              onEdit={(open) => {
                setEditing(open ? account.id : null);
              }}
              onSetRole={onSetRole}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
