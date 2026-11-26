import { v, type Infer } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import { selection, type menuServiceDetail } from "./schema.ts";

/** The bookings of a service that hold seats or portions: every count shown or checked is a sum over these. */
export async function activeBookings(
  ctx: QueryCtx,
  serviceId: Id<"services">,
): Promise<Doc<"bookings">[]> {
  const bookings = await ctx.db
    .query("bookings")
    .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
    .collect();
  return bookings.filter((booking) => booking.status === "active");
}

type MenuBookingDetail = Extract<Doc<"bookings">["detail"], { mode: "menu" }>;
type ItemsBookingDetail = Extract<Doc<"bookings">["detail"], { mode: "items" }>;

/**
 * The people of a booking of a `menu` service. The mutations write a booking in the mode of its service, so an
 * order here is a broken invariant, not a refusal to show.
 */
export function menuBookingDetail(booking: Doc<"bookings">): MenuBookingDetail {
  if (booking.detail.mode !== "menu") {
    throw new Error(`Booking ${booking._id} is an order, on a service that counts seats`);
  }
  return booking.detail;
}

/** The lines of an order of an `items` service; the counterpart of `menuBookingDetail`. */
export function orderDetail(booking: Doc<"bookings">): ItemsBookingDetail {
  if (booking.detail.mode !== "items") {
    throw new Error(`Booking ${booking._id} counts seats, on a service that sells items`);
  }
  return booking.detail;
}

/** What a `menu` service offers; `null` for a takeaway day. */
export function menuOf(service: Doc<"services">): Infer<typeof menuServiceDetail> | null {
  return service.detail.mode === "menu" ? service.detail : null;
}

/**
 * Seats taken on a service: the sum of its active bookings. Nothing stores it, so it cannot drift from them.
 * A mutation that calls it before writing a booking is retried when another booking of the service lands first,
 * which is what keeps two simultaneous bookings within the capacity.
 */
export async function seatsBooked(ctx: QueryCtx, serviceId: Id<"services">): Promise<number> {
  const bookings = await activeBookings(ctx, serviceId);
  return bookings.reduce((seats, booking) => seats + menuBookingDetail(booking).seats, 0);
}

/**
 * Portions taken of each item of a takeaway day: the sum of the active order lines, by item. Like the seats, it is
 * never stored, and a mutation that reads it before writing an order is retried when another order lands first.
 * An item nobody ordered is absent.
 */
export async function portionsOrdered(
  ctx: QueryCtx,
  serviceId: Id<"services">,
): Promise<Map<Id<"items">, number>> {
  const ordered = new Map<Id<"items">, number>();
  for (const booking of await activeBookings(ctx, serviceId)) {
    for (const line of orderDetail(booking).lines) {
      ordered.set(line.itemId, (ordered.get(line.itemId) ?? 0) + line.quantity);
    }
  }
  return ordered;
}

/** The items of a takeaway day, in the order of its list. */
export async function itemsOf(ctx: QueryCtx, serviceId: Id<"services">): Promise<Doc<"items">[]> {
  const items = await ctx.db
    .query("items")
    .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
    .collect();
  return items.toSorted((a, b) => a.position - b.position);
}

/** An order line as screens and emails show it: the item's name and the labels of the chosen options. */
export const orderLineView = v.object({
  itemId: v.id("items"),
  /** `null` when the item was removed since (only possible once no active order holds it). */
  name: v.union(v.string(), v.null()),
  quantity: v.number(),
  unitPrice: v.number(),
  /** Labels of the chosen options, in the item's order of groups and choices. */
  choices: v.array(v.string()),
  /** The same choices by id, as an order form takes them back. */
  selections: v.array(selection),
});

/** The labels of the choices `selections` took on `item`, in the item's order; unknown ids are left out. */
export function choiceLabels(
  item: Doc<"items">,
  selections: readonly Infer<typeof selection>[],
): string[] {
  const labels: string[] = [];
  for (const group of item.optionGroups) {
    const chosen = selections.find((candidate) => candidate.groupId === group.id);
    if (chosen === undefined) continue;
    for (const choice of group.choices) {
      if (chosen.choiceIds.includes(choice.id)) labels.push(choice.label);
    }
  }
  return labels;
}

/** The lines of an order with the names and labels read from their items. */
export async function orderLinesView(
  ctx: QueryCtx,
  lines: ItemsBookingDetail["lines"],
): Promise<Infer<typeof orderLineView>[]> {
  return await Promise.all(
    lines.map(async (line) => {
      const item = await ctx.db.get("items", line.itemId);
      return {
        itemId: line.itemId,
        name: item === null ? null : item.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        choices: item === null ? [] : choiceLabels(item, line.selections),
        selections: line.selections,
      };
    }),
  );
}
