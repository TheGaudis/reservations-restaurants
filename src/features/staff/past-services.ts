import { addDays } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { servicesBetweenQuery } from "@/features/services/services-query";

/** How far back « Reprendre un jour précédent » looks. */
const PAST_DAYS = 365;

/** The past days whose menus can be taken again: a year up to yesterday. */
export function pastServicesQuery(today: IsoDate) {
  return servicesBetweenQuery(addDays(today, -PAST_DAYS), addDays(today, -1));
}
