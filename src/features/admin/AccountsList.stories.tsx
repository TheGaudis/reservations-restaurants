import { AccountsList } from "@/features/admin/AccountsList";
import { OWN_ADMIN, SAMPLE_ACCOUNTS } from "@/test/admin-accounts";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: AccountsList,
  args: {
    accounts: SAMPLE_ACCOUNTS,
    ownId: OWN_ADMIN.id,
    search: "",
    onSearchChange: () => {
      // The search of a story stays as it is.
    },
    onSetRole: () => Promise.resolve(null),
  },
});

/** Every account, by name; the admin's own row marked. */
export const Accounts = meta.story();

/** A search that finds one account. */
export const Searched = meta.story({ args: { search: "elo" } });

/** A search that finds nothing. */
export const NoResult = meta.story({ args: { search: "zzz" } });

/** No account yet. */
export const Empty = meta.story({ args: { accounts: [] } });
