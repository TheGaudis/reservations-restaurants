import type { ItemsService, MenuService, Service } from "@/features/services/services-query";
import type { Account } from "@/features/staff/staff-booking-rules";
import type {
  CopySource,
  ItemsStaffService,
  MenuStaffService,
  MissingPart,
  StaffBooking,
  StaffListDay,
  StaffAccount,
  StaffService,
  StaffItem,
  StaffOrder,
} from "@/features/staff/staff-service-query";
import { aristideService, FILLING, itemsService, menuService } from "@/test/services";

// Test doubles: only the backend mints ids, which are branded strings. Free of Vitest: stories import them too.
const bookingId = (text: string) => text as StaffBooking["id"];
const accountId = (text: string) => text as NonNullable<StaffBooking["accountId"]>;

const PRICES = { student: 495, staff: 610, external: 990 };

interface BookingOptions {
  /** A name typed by staff, without an account. */
  typed?: boolean;
  className?: string | null;
  guests?: StaffBooking["guests"];
  observation?: string;
  status?: StaffBooking["status"];
}

/** A day nobody opened through the site and nobody follows, as the seed writes them. */
const NOBODY_FOLLOWS = { openerName: null, followers: [], following: false };

/** A booking as `services.forStaff` lists it: one student unless said otherwise. */
export function staffBooking(
  name: string | null,
  {
    className = "2 MHR",
    guests = { students: 1, staff: 0, externals: 0 },
    observation = "",
    status = "active",
    typed = false,
  }: BookingOptions = {},
): StaffBooking {
  return {
    id: bookingId(`booking-${name ?? "removed"}-${status}`),
    status,
    accountId: typed ? null : accountId(`account-${name ?? "removed"}`),
    name,
    className,
    observation,
    seats: guests.students + guests.staff + guests.externals,
    guests,
    total:
      guests.students * PRICES.student +
      guests.staff * PRICES.staff +
      guests.externals * PRICES.external,
  };
}

/** A few bookings of a service in the dining room: an observation, guests of each tier, one cancelled. */
export const SAMPLE_BOOKINGS: StaffBooking[] = [
  staffBooking("Alex Durand", { className: null, guests: { students: 0, staff: 2, externals: 0 } }),
  staffBooking("Bruno Leroy", {
    status: "cancelled",
    guests: { students: 4, staff: 0, externals: 0 },
  }),
  staffBooking("Émile Roux", { observation: "Allergie aux noix" }),
  staffBooking("Zoé Petit", {
    className: "1 CAP",
    guests: { students: 1, staff: 0, externals: 2 },
    observation: "Sans gluten pour les deux invités",
  }),
];

/**
 * What `services.forStaff` answers for `service` (a public one from `@/test/services`) with `bookings`: the totals
 * are those of the active ones.
 */
export function staffService(
  service: MenuService,
  bookings: StaffBooking[] = SAMPLE_BOOKINGS,
): MenuStaffService {
  const active = bookings.filter((booking) => booking.status === "active");
  const sum = (count: (booking: StaffBooking) => number) =>
    active.reduce((total, booking) => total + count(booking), 0);
  return {
    id: service.id,
    restaurant: service.restaurant,
    date: service.date,
    theme: service.theme,
    note: service.note,
    closesAt: service.closesAt,
    status: service.status,
    missing: [],
    ...NOBODY_FOLLOWS,
    detail: {
      mode: "menu",
      menu: service.detail.menu,
      capacity: service.detail.capacity,
      prices: service.detail.prices,
    },
    totals: {
      bookings: active.length,
      seats: sum((booking) => booking.seats),
      guests: {
        students: sum((booking) => booking.guests.students),
        staff: sum((booking) => booking.guests.staff),
        externals: sum((booking) => booking.guests.externals),
      },
      observations: active.filter((booking) => booking.observation !== "").length,
    },
    bookings,
  };
}

/** Accounts as `staffBookings.searchAccounts` lists them, by name. */
export const SAMPLE_ACCOUNTS: Account[] = [
  {
    id: accountId("account-Camille Martin"),
    name: "Camille Martin",
    className: "2 MHR",
    email: "camille.martin@lycee.example",
  },
  {
    id: accountId("account-Camille Roux"),
    name: "Camille Roux",
    className: null,
    email: "c.roux@lycee.example",
  },
];

/** An item of a takeaway day as `services.forStaff` lists it. */
export function staffItem(
  name: string,
  {
    price = 450,
    stock = 10,
    ordered = 0,
    optionGroups = [],
  }: Partial<Omit<StaffItem, "id" | "name">> = {},
): StaffItem {
  return { id: `item-${name}` as StaffItem["id"], name, price, stock, ordered, optionGroups };
}

type OrderLine = StaffOrder["lines"][number];

/** A line of an order: `quantity` of the item `name` at 4,50 €, with the filling `fries` or `salad` if given. */
function orderLine(
  name: string,
  quantity: number,
  filling?: "fries" | "salad",
  unitPrice = 450,
): OrderLine {
  return {
    itemId: `item-${name}` as StaffItem["id"],
    name,
    quantity,
    unitPrice,
    choices: filling === undefined ? [] : [filling === "fries" ? "Frites" : "Salade"],
    selections: filling === undefined ? [] : [{ groupId: "filling", choiceIds: [filling] }],
  };
}

interface OrderOptions {
  accountId?: string | null;
  className?: string | null;
  observation?: string;
  status?: StaffOrder["status"];
}

/** An order as `services.forStaff` lists it, its total from its lines. */
function staffOrder(
  name: string | null,
  lines: OrderLine[],
  {
    accountId: account = null,
    className = null,
    observation = "",
    status = "active",
  }: OrderOptions = {},
): StaffOrder {
  return {
    id: bookingId(`order-${name ?? "removed"}-${status}`),
    status,
    accountId: account === null ? null : accountId(account),
    name,
    className,
    observation,
    total: lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
    lines,
  };
}

/** The orders of `itemsStaffService`: 7 lasagne (5 with fries, 2 with salad) and 6 bowls, and one cancelled. */
export const SAMPLE_ORDERS: StaffOrder[] = [
  staffOrder(
    "Ana Petit",
    [orderLine("Lasagnes", 1, "salad"), orderLine("Bowl végétarien", 3, undefined, 550)],
    {
      accountId: "account-Ana Petit",
      className: "2 MHR",
    },
  ),
  staffOrder("Bo Roux", [orderLine("Bowl végétarien", 3, undefined, 550)], {
    accountId: "account-Bo Roux",
  }),
  staffOrder("Léo Martin", [orderLine("Lasagnes", 3, "fries")], {
    accountId: "account-Léo Martin",
  }),
  staffOrder("Zoé Petit", [orderLine("Lasagnes", 2, "fries"), orderLine("Lasagnes", 1, "salad")], {
    className: "1 CAP",
    observation: "Sans gluten",
  }),
  staffOrder("Tom Blanc", [orderLine("Cookie", 2, undefined, 150)], { status: "cancelled" }),
];

/**
 * What `services.forStaff` answers for a takeaway day (`itemsService` of `@/test/services`): its items with what is
 * ordered, and the orders that make it (`SAMPLE_ORDERS` by default).
 */
export function itemsStaffService(
  service: ItemsService,
  items: StaffItem[] = [
    staffItem("Lasagnes", { stock: 10, ordered: 7, optionGroups: [FILLING] }),
    staffItem("Bowl végétarien", { price: 550, stock: 6, ordered: 6 }),
    staffItem("Cookie", { price: 150, stock: 20 }),
  ],
  orders: StaffOrder[] = SAMPLE_ORDERS,
): ItemsStaffService {
  const active = orders.filter((order) => order.status === "active");
  return {
    id: service.id,
    restaurant: service.restaurant,
    date: service.date,
    theme: service.theme,
    note: service.note,
    closesAt: service.closesAt,
    status: service.status,
    missing: [],
    ...NOBODY_FOLLOWS,
    detail: { mode: "items", items },
    totals: {
      bookings: active.length,
      observations: active.filter((order) => order.observation !== "").length,
    },
    bookings: orders,
  };
}

/**
 * A draft of the Restaurant Pédagogique on Thursday 8 October 2026 as `services.forStaff` answers it: an empty menu
 * and no seat unless `offer` fills them, and what it lacks for that.
 */
export function menuDraft(offer: { menu?: string; capacity?: number } = {}): MenuStaffService {
  const base = staffService(menuService(0, "2026-10-08"), []);
  const menu = offer.menu ?? "";
  const capacity = offer.capacity ?? 0;
  const missing: MissingPart[] = [];
  if (menu === "") missing.push("menu");
  if (capacity < 1) missing.push("capacity");
  return {
    ...base,
    theme: "",
    status: "draft",
    missing,
    detail: { ...base.detail, menu, capacity },
  };
}

/** A takeaway draft of Aristide on Friday 9 October 2026, with `items` (none by default) and no order. */
export function itemsDraft(items: StaffItem[] = []): ItemsStaffService {
  return {
    ...itemsStaffService(itemsService("2026-10-09", []), items, []),
    status: "draft",
    missing: items.length === 0 ? ["items"] : [],
  };
}

/** A service as the staff list of days shows it, from what `services.forStaff` answers. */
export function listed(service: StaffService): StaffListDay {
  const { id, restaurant, date, theme, note, closesAt, status, openerName, following } = service;
  const common = { id, restaurant, date, theme, note, closesAt, status, openerName, following };
  if (service.detail.mode === "menu") {
    return { ...common, detail: { ...service.detail, seatsBooked: 0 } };
  }
  return {
    ...common,
    detail: {
      mode: "items",
      items: service.detail.items.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        left: item.stock - item.ordered,
        optionGroups: item.optionGroups,
      })),
      orders: service.totals.bookings,
    },
  };
}

/**
 * A public service (`@/test/services`) as the staff list of days shows it: nobody opened it through the site, and a
 * takeaway day has `orders` active orders.
 */
export function staffDay(
  service: Service,
  {
    following = false,
    openerName = null,
    orders = 0,
  }: Partial<Pick<StaffListDay, "following" | "openerName"> & { orders: number }> = {},
): StaffListDay {
  const { detail } = service;
  return detail.mode === "menu"
    ? { ...service, detail, following, openerName }
    : { ...service, detail: { ...detail, orders }, following, openerName };
}

const staffAccountId = (text: string) => text as StaffAccount["id"];

/**
 * Staff accounts as `services.staffAccounts` lists them, by name: the one `account("staff")` of `@/test/accounts`
 * signs in with, and colleagues, two of them namesakes.
 */
export const STAFF_ACCOUNTS: StaffAccount[] = [
  { id: staffAccountId("staff-id"), name: "Camille Martin", email: "staff@example.test" },
  {
    id: staffAccountId("account-florian"),
    name: "Florian Durand",
    email: "florian.durand@lycee.example",
  },
  { id: staffAccountId("account-zoe"), name: "Zoé Petit", email: "zoe.petit@lycee.example" },
  { id: staffAccountId("account-zoe-2"), name: "Zoé Petit", email: "z.petit@lycee.example" },
];

/** The id of the staff account signed in, `account("staff")`. */
export const STAFF_ME = staffAccountId("staff-id");

/**
 * `service` opened by `openerName` and followed by the `STAFF_ACCOUNTS` whose addresses are `followers`, in name order;
 * `following` says whether `STAFF_ME` is one of them.
 */
export function followedBy<Day extends StaffService>(
  service: Day,
  followers: string[],
  openerName: string | null,
): Day {
  const chosen = STAFF_ACCOUNTS.filter((candidate) => followers.includes(candidate.email));
  return {
    ...service,
    openerName,
    followers: chosen.map(({ id, name }) => ({ id, name })),
    following: chosen.some((candidate) => candidate.id === STAFF_ME),
  };
}

/**
 * The staff list of days around `TODAY` (Monday 5 October 2026), in date order as `services.staffList` answers it: a
 * past day, today cancelled, both restaurants on Tuesday 6 (the Restaurant Pédagogique followed, Aristide takeaway with three orders),
 * Aristide on Wednesday 7, a takeaway draft of Aristide on Friday 9, a full day the week after.
 */
export function planningDays(): StaffListDay[] {
  return [
    staffDay(menuService(26, "2026-10-01"), { openerName: "Florian Durand" }),
    { ...staffDay(menuService(3, "2026-10-05")), status: "cancelled" },
    staffDay(itemsService("2026-10-06"), { orders: 3 }),
    staffDay(menuService(22, "2026-10-06"), { following: true, openerName: "Florian Durand" }),
    staffDay(aristideService()),
    { ...staffDay(itemsService("2026-10-09", [])), status: "draft" },
    staffDay(menuService(30, "2026-10-14")),
  ];
}

/** An earlier takeaway day of Aristide as `items.copySources` lists it: its date and the names of its dishes. */
export function copySource(
  date: string,
  items: string[],
  { status = "open", theme = "" }: Partial<Pick<CopySource, "status" | "theme">> = {},
): CopySource {
  return { id: `service-items-${date}` as CopySource["id"], date, theme, status, items };
}
