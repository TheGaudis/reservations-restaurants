import { useParams } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";

import { agendaRowId } from "@/features/services/agenda";

/** What the agenda of the home page keeps in its URL: the filter, the unfolded months, all the bookings named. */
export interface AgendaSearch {
  restaurant?: string | undefined;
  months?: string[] | undefined;
  bookings?: "all" | undefined;
}

// The agenda as this tab last showed it, or `null` before it showed: a page reached from an email goes back to the
// plain agenda. Kept here rather than in the URL of a service page, which stays the same wherever one comes from.
let last: AgendaSearch | null = null;
const listeners = new Set<() => void>();

/** Called by the router each time the agenda shows; `null` for a new router (a test). */
export function rememberAgenda(search: AgendaSearch | null): void {
  last = search === null ? null : { ...search };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Where « Prochains services » leads from a service page: the agenda as one left it, scrolled to the row of this
 * service; the plain agenda when this tab has not shown it.
 */
export function useAgendaReturn(): { to: "/"; search: AgendaSearch; hash?: string } {
  const search = useSyncExternalStore(subscribe, () => last);
  const params = useParams({ strict: false });
  if (search === null || params.restaurant === undefined || params.date === undefined) {
    return { to: "/", search: {} };
  }
  return { to: "/", search, hash: agendaRowId(params.restaurant, params.date) };
}
