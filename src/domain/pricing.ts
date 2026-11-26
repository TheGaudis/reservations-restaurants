// Seats and amounts of a `menu` booking, in integer cents. The backend computes the total it stores; this one is
// what the form shows while the counters change.

/** People of a `menu` booking, by price. */
export interface Guests {
  students: number;
  staff: number;
  externals: number;
}

/** Prices of a `menu` service, in cents. */
export interface MenuPrices {
  student: number;
  staff: number;
  external: number;
}

export function seatCount(guests: Guests): number {
  return guests.students + guests.staff + guests.externals;
}

/** Total in cents. */
export function menuTotal(guests: Guests, prices: MenuPrices): number {
  return (
    guests.students * prices.student +
    guests.staff * prices.staff +
    guests.externals * prices.external
  );
}

const PRICE_INPUT = /^(\d{1,4})(?:[,.](\d{1,2}))?$/u;

/**
 * Cents of a price typed in euros (« 4,95 », « 4.9 », « 5 », a trailing « € » or spaces allowed); `null` when the
 * text is not an amount with at most two decimals.
 */
export function parsePrice(text: string): number | null {
  const match = PRICE_INPUT.exec(text.replaceAll(/[\s  €]/gu, ""));
  if (match === null) return null;
  const [, euros = "0", decimals = ""] = match;
  return Number(euros) * 100 + Number(decimals.padEnd(2, "0"));
}

/** A price in cents as a field shows it to be edited: « 4,95 », « 5,00 ». */
export function priceInput(cents: number): string {
  return `${Math.trunc(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

/** Portions an order holds: the sum of its lines. */
export function portionCount(lines: readonly { quantity: number }[]): number {
  return lines.reduce((count, line) => count + line.quantity, 0);
}

/** A line of an order: how many portions of which item. */
interface PortionLine {
  itemId: string;
  quantity: number;
}

/**
 * Price of a portion of each item, in cents: its price of now, or the price an order being changed already holds
 * it at (`held`), which the backend keeps.
 */
export function portionPrices(
  items: readonly { id: string; price: number }[],
  held: readonly (PortionLine & { unitPrice: number })[] = [],
): Map<string, number> {
  const prices = new Map(items.map((item) => [item.id, item.price]));
  for (const line of held) prices.set(line.itemId, line.unitPrice);
  return prices;
}

/** Total in cents of the lines at `prices`; an item without a price counts nothing. */
export function orderTotal(
  lines: readonly PortionLine[],
  prices: ReadonlyMap<string, number>,
): number {
  return lines.reduce((sum, line) => sum + line.quantity * (prices.get(line.itemId) ?? 0), 0);
}

/**
 * Portions of each item an order may hold: what is left, plus what the order being changed already holds
 * (`held`), which comes back to the stock when it changes.
 */
export function portionsAvailable(
  items: readonly { id: string; left: number }[],
  held: readonly PortionLine[] = [],
): Map<string, number> {
  const available = new Map(items.map((item) => [item.id, Math.max(0, item.left)]));
  for (const line of held) {
    available.set(line.itemId, (available.get(line.itemId) ?? 0) + line.quantity);
  }
  return available;
}
