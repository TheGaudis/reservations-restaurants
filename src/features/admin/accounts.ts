import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";

import { hasRole, meQuery } from "@/features/session/me";
import { liveQuery } from "@/live-query";

/** Every confirmed account, by name. The backend refuses it to anyone but an admin. */
export const accountsQuery = liveQuery(api.admin.accounts, {});

export type Account = FunctionReturnType<typeof api.admin.accounts>[number];

/**
 * Loader step of the accounts page: preloads the list for an admin only. Links preload on intent, so anyone runs
 * this: for them it does nothing, and the page's guard says why. A failure is left to the page.
 */
export async function loadAccounts(queryClient: QueryClient): Promise<void> {
  const me = await queryClient.ensureQueryData(meQuery);
  if (me === null || !hasRole(me.role, "admin")) return;
  try {
    await queryClient.ensureQueryData(accountsQuery);
  } catch {
    // Read again by the page.
  }
}

/** Lowercase, without accents: « Élodie » is found by « elo ». */
function folded(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** The accounts whose name or address holds `search`, accents and case ignored; all of them for an empty search. */
export function filterAccounts(accounts: readonly Account[], search: string): Account[] {
  const needle = folded(search.trim());
  return accounts.filter(
    (account) => folded(account.name).includes(needle) || folded(account.email).includes(needle),
  );
}
