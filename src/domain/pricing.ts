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

/** Total in cents; `null` for a service imported without prices. */
export function menuTotal(guests: Guests, prices: MenuPrices | null): number | null {
  if (prices === null) return null;
  return (
    guests.students * prices.student +
    guests.staff * prices.staff +
    guests.externals * prices.external
  );
}
