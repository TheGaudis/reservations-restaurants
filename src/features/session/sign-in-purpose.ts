import { isIsoDate } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";

/**
 * The page a sign-in or sign-up comes back to, as far as it says why one signs in: a day of a restaurant (its page,
 * or the order page it had before, which now leads to it), the account, the staff area, the consent page of an agent.
 * `null`: no target, or one that says nothing.
 */
export type ReturnPlace =
  | { kind: "day"; restaurant: string; date: IsoDate }
  | { kind: "account" }
  | { kind: "staff" }
  | { kind: "connect" };

const DAY = /^\/([a-z0-9-]+)\/(\d{4}-\d{2}-\d{2})(?:\/book)?\/?$/u;

export function returnPlace(target: string | undefined): ReturnPlace | null {
  if (target === undefined) return null;
  const path = target.split(/[?#]/u, 1)[0] ?? "";
  if (path === "/me" || path.startsWith("/me/")) return { kind: "account" };
  if (path === "/staff" || path.startsWith("/staff/")) return { kind: "staff" };
  if (path === "/connect") return { kind: "connect" };
  const day = DAY.exec(path);
  const [, restaurant, date] = day ?? [];
  if (restaurant === undefined || date === undefined || !isIsoDate(date)) return null;
  return { kind: "day", restaurant, date };
}

/**
 * What the line above the form says: `book` or `order` on a day of a known restaurant, `bookOrOrder` on a day
 * whose service is not known (none that day), `account`, `staff`, `connect`; `null`: nothing.
 */
export type Purpose =
  | { kind: "book" | "order" | "bookOrOrder"; restaurantName: string; date: IsoDate }
  | { kind: "account" | "staff" | "connect" };

interface PurposeInput {
  place: ReturnPlace | null;
  restaurants: readonly { slug: string; name: string }[];
  /** The mode of the service of the day, `null` without one: read only for a day. */
  mode: "menu" | "items" | null;
}

export function purposeOf({ place, restaurants, mode }: PurposeInput): Purpose | null {
  if (place === null) return null;
  if (place.kind !== "day") return place;
  const restaurant = restaurants.find((candidate) => candidate.slug === place.restaurant);
  if (restaurant === undefined) return null;
  const kind = mode === "items" ? "order" : mode === "menu" ? "book" : "bookOrOrder";
  return { kind, restaurantName: restaurant.name, date: place.date };
}
