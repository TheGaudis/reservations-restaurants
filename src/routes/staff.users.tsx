import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { accountsQuery, loadAccounts } from "@/features/admin/accounts";
import { AccountsList } from "@/features/admin/AccountsList";
import { adminRefusal } from "@/features/admin/admin-errors";
import { roleLabel } from "@/features/admin/role-messages";
import type { Me } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { PagePending } from "@/features/shell/PagePending";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

// `q`: the text of the search box, so that a reload or the back button keeps the list as it was.
export const Route = createFileRoute("/staff/users")({
  validateSearch: v.object({ q: v.fallback(v.optional(v.string()), undefined) }),
  loader: ({ context }) => loadAccounts(context.queryClient),
  pendingComponent: PagePending,
  component: UsersPage,
});

const roleChanged = defineMessage<{ name: string; role: string }>({
  id: "staff.users.role.changed",
  defaultMessage: "{name} : {role}.",
  description:
    "confirmation après le changement du rôle d'un compte ; {name} : nom du compte, {role} : « Équipe »",
});

function UsersPage() {
  return <RequireRole atLeast="admin">{(me) => <Accounts me={me} />}</RequireRole>;
}

// Under the role guard: the backend refuses the list to anyone but an admin, so nobody else asks for it.
function Accounts({ me }: { me: Me }) {
  const intl = useIntl();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: accounts } = useSuspenseQuery(accountsQuery);
  const setRole = useMutation({ mutationFn: useConvexMutation(api.admin.setRole) });
  return (
    <Page
      title={
        <FormattedMessage
          id="staff.users.title"
          defaultMessage="Comptes"
          description="titre de la page où un administrateur gère les comptes et leurs rôles"
        />
      }
      description={
        <FormattedMessage
          id="staff.users.description"
          defaultMessage="Un usager réserve pour lui-même. L'équipe ouvre les jours et gère toutes les réservations. Un admin gère aussi les comptes et les restaurants."
          description="sous le titre de la page des comptes : ce que permet chaque rôle"
        />
      }
    >
      <AccountsList
        accounts={accounts}
        ownId={me.id}
        search={search.q ?? ""}
        onSearchChange={(text) => {
          void navigate({ search: { q: text === "" ? undefined : text }, replace: true });
        }}
        onSetRole={async (account, role) => {
          try {
            await setRole.mutateAsync({ userId: account.id, role });
          } catch (error) {
            return adminRefusal(error);
          }
          showToast(
            intl.formatMessage(roleChanged, {
              name: account.name === "" ? account.email : account.name,
              role: roleLabel(intl, role),
            }),
          );
          return null;
        }}
      />
    </Page>
  );
}
