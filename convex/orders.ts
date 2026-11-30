import { ConvexError, v, type Infer } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import {
  activeBookingOf,
  notifyWritten,
  observationOf,
  refuse,
  writableService,
  type BookingError,
  type Ctx,
} from "./bookings.ts";
import { userMutationTwins } from "./functions.ts";
import { selection } from "./schema.ts";
import { itemsOf, portionsOrdered } from "./seats.ts";
import { telemetrySession, track } from "./telemetry.ts";

// An order of a takeaway day: lines of items, each with its quantity and the choices made on the item's options.
// The mutation that writes one reads the portions the active orders hold, in the same transaction, so two
// simultaneous orders never exceed an item's stock. Each line copies its item's price; the total is computed here.
// Cancelling an order is `bookings.cancel`, the same as for a booking of seats.

/** Portions of one line, and lines of one order: typo guards, the stock being the real limit. */
const QUANTITY_MAX = 20;
const LINES_MAX = 20;

/** Data of the `ConvexError` a refused order throws: those of any booking, and those of its lines. */
export type OrderError =
  | BookingError
  | { code: "invalidLines" | "unknownItem" | "invalidSelections" }
  | { code: "soldOut"; itemId: Id<"items">; left: number };

function refuseOrder(error: OrderError): never {
  throw new ConvexError<OrderError>(error);
}

/** A line as the order form sends it. */
export const lineInput = v.object({
  itemId: v.id("items"),
  quantity: v.number(),
  selections: v.array(selection),
});

type LineInput = Infer<typeof lineInput>;
type Selection = Infer<typeof selection>;

/**
 * The choices of a line checked against its item's option groups, in the item's order, groups without a choice
 * left out: each group known once, each choice known once, and between the group's `min` and `max` choices, a
 * group not sent counting as none.
 */
export function checkedSelections(
  item: Doc<"items">,
  selections: readonly Selection[],
): Selection[] {
  const groupIds = new Set(selections.map((chosen) => chosen.groupId));
  if (groupIds.size !== selections.length) refuseOrder({ code: "invalidSelections" });
  if (
    selections.some((chosen) => !item.optionGroups.some((group) => group.id === chosen.groupId))
  ) {
    refuseOrder({ code: "invalidSelections" });
  }
  const checked: Selection[] = [];
  for (const group of item.optionGroups) {
    const chosen = selections.find((candidate) => candidate.groupId === group.id);
    const choiceIds = chosen === undefined ? [] : chosen.choiceIds;
    if (new Set(choiceIds).size !== choiceIds.length) refuseOrder({ code: "invalidSelections" });
    if (choiceIds.some((id) => !group.choices.some((choice) => choice.id === id))) {
      refuseOrder({ code: "invalidSelections" });
    }
    if (choiceIds.length < group.min || choiceIds.length > group.max) {
      refuseOrder({ code: "invalidSelections" });
    }
    if (choiceIds.length > 0) {
      // In the order of the item's choices, whatever order they came in.
      const ordered = group.choices.filter((choice) => choiceIds.includes(choice.id));
      checked.push({ groupId: group.id, choiceIds: ordered.map((choice) => choice.id) });
    }
  }
  return checked;
}

/** A takeaway day the caller may still order on: open, before its cutoff unless staff, and selling items. */
export async function writableItemsService(ctx: Ctx, serviceId: Id<"services">) {
  const service = await writableService(ctx, serviceId);
  if (service.detail.mode !== "items") refuse({ code: "wrongMode" });
  return service;
}

/**
 * The lines to store, each with its item's price, and their total; refused when a line is malformed, names an item
 * of another day, or takes more portions than its item has left. `own`: the order being changed, whose portions
 * come back to the stock.
 */
export async function writtenLines(
  ctx: Ctx,
  service: Doc<"services">,
  lines: readonly LineInput[],
  own: Doc<"bookings"> | null,
) {
  if (lines.length === 0 || lines.length > LINES_MAX) refuseOrder({ code: "invalidLines" });
  const items = new Map((await itemsOf(ctx, service._id)).map((item) => [item._id, item]));
  // An item the order already held keeps the price it was ordered at; one added takes its price of now.
  const priced = new Map<Id<"items">, number>();
  if (own !== null && own.detail.mode === "items") {
    for (const line of own.detail.lines) priced.set(line.itemId, line.unitPrice);
  }
  const written = lines.map((line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > QUANTITY_MAX) {
      refuseOrder({ code: "invalidLines" });
    }
    const item = items.get(line.itemId);
    if (item === undefined) refuseOrder({ code: "unknownItem" });
    return {
      itemId: item._id,
      quantity: line.quantity,
      unitPrice: priced.get(item._id) ?? item.price,
      selections: checkedSelections(item, line.selections),
    };
  });

  const ordered = await portionsOrdered(ctx, service._id);
  if (own !== null && own.detail.mode === "items") {
    for (const line of own.detail.lines) {
      ordered.set(line.itemId, (ordered.get(line.itemId) ?? 0) - line.quantity);
    }
  }
  const wanted = new Map<Id<"items">, number>();
  for (const line of written) {
    wanted.set(line.itemId, (wanted.get(line.itemId) ?? 0) + line.quantity);
  }
  for (const [itemId, quantity] of wanted) {
    const item = items.get(itemId);
    if (item === undefined) refuseOrder({ code: "unknownItem" });
    const left = item.stock - (ordered.get(itemId) ?? 0);
    if (quantity > left) refuseOrder({ code: "soldOut", itemId, left: Math.max(0, left) });
  }
  const total = written.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  return { lines: written, total };
}

/** Orders items of a takeaway day for the caller. The profile must have a name: staff read it on their lists. */
export const [order, agentOrder] = userMutationTwins({
  args: {
    serviceId: v.id("services"),
    lines: v.array(lineInput),
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.id("bookings"),
  handler: async (ctx, args) => {
    const observation = observationOf(args.observation);
    if (ctx.user.name === "") refuse({ code: "profileIncomplete" });
    const service = await writableItemsService(ctx, args.serviceId);
    if ((await activeBookingOf(ctx, service._id, ctx.user._id)) !== null) {
      refuse({ code: "alreadyBooked" });
    }
    const { lines, total } = await writtenLines(ctx, service, args.lines, null);
    const bookingId = await ctx.db.insert("bookings", {
      serviceId: service._id,
      userId: ctx.user._id,
      observation,
      status: "active",
      detail: { mode: "items", lines },
      total,
    });
    await notifyWritten(ctx, bookingId, service, "confirmed");
    await track(ctx, "order_placed", { date: service.date, total }, args.session);
    return bookingId;
  },
});

/**
 * Changes the lines and the remark of the caller's order on a takeaway day. An item the order held keeps its price;
 * an item added takes its price of now.
 */
export const [update, agentUpdate] = userMutationTwins({
  args: {
    serviceId: v.id("services"),
    lines: v.array(lineInput),
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const observation = observationOf(args.observation);
    const service = await writableItemsService(ctx, args.serviceId);
    const booking = await activeBookingOf(ctx, service._id, ctx.user._id);
    if (booking === null) refuse({ code: "bookingNotFound" });
    const { lines, total } = await writtenLines(ctx, service, args.lines, booking);
    await ctx.db.patch("bookings", booking._id, {
      observation,
      detail: { mode: "items", lines },
      total,
    });
    await track(ctx, "order_changed", { date: service.date, total }, args.session);
    return null;
  },
});
