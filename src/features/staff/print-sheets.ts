import type { StaffBooking } from "@/features/staff/staff-service-query";

/** A booking as the printed sheets show it: its person's name, `null` for an account removed since. */
type Named = Pick<StaffBooking, "status" | "name">;

/** Removed accounts after everyone else, then by name as French sorts it. */
function byName(a: Named, b: Named): number {
  if (a.name === null || b.name === null) return Number(a.name === null) - Number(b.name === null);
  return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
}

/** The rows of the dining room sheet: the active bookings, in alphabetical order. */
export function diningRoomRows<Booking extends Named>(bookings: readonly Booking[]): Booking[] {
  return bookings.filter((booking) => booking.status === "active").toSorted(byName);
}

/** What the kitchen reads: the active bookings that carry an observation, in alphabetical order. */
export function kitchenObservations<Booking extends Named & Pick<StaffBooking, "observation">>(
  bookings: readonly Booking[],
): Booking[] {
  return diningRoomRows(bookings).filter((booking) => booking.observation !== "");
}

/** What the rows of a sheet add up to, in cents. */
export function amountDue(rows: readonly Pick<StaffBooking, "total">[]): number {
  return rows.reduce((sum, row) => sum + row.total, 0);
}

interface OrderedLines {
  lines: readonly { itemId: string; quantity: number; unitPrice: number }[];
}

/** What `orders` hold of the item `itemId`: its portions, and their amount in cents at the price each order paid. */
export function itemSales(
  itemId: string,
  orders: readonly OrderedLines[],
): { portions: number; amount: number } {
  const lines = orders.flatMap((order) => order.lines.filter((line) => line.itemId === itemId));
  return {
    portions: lines.reduce((sum, line) => sum + line.quantity, 0),
    amount: lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
  };
}
