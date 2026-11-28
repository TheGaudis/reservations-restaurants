import { ConvexError, v, type Infer } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { staffMutation, staffMutationTwins, staffQuery } from "./functions.ts";
import { optionGroup, serviceStatus } from "./schema.ts";
import { activeBookings, itemsOf, orderDetail, portionsOrdered } from "./seats.ts";
import { PRICE_MAX } from "./services.ts";

// The items of a takeaway day, managed by staff. The portions ordered are never stored: each change that depends
// on them reads the active order lines in the same transaction.

const NAME_MAX_LENGTH = 80;
const LABEL_MAX_LENGTH = 60;
/** Portions of one item on a day: a typo of a few zeros is refused. */
export const STOCK_MAX = 500;
const GROUPS_MAX = 10;
const CHOICES_MAX = 20;
const ID_MAX_LENGTH = 64;

/** Data of the `ConvexError` a refused change of an item throws; the form shows a sentence per `code`. */
export type ItemError = {
  code:
    | "serviceNotFound"
    | "serviceCancelled"
    | "wrongMode"
    | "itemNotFound"
    | "nameRequired"
    | "nameTooLong"
    | "invalidPrice"
    | "invalidStock"
    | "stockBelowOrdered"
    | "invalidOptions"
    | "itemOrdered"
    | "choiceOrdered"
    /** Copying from a day that does not exist (any more). */
    | "sourceNotFound"
    /** Copying from a day that serves a menu. */
    | "sourceWrongMode"
    /** Copying from a day of the other restaurant. */
    | "sourceOtherRestaurant"
    /** Copying from a day without items, or from the day itself. */
    | "sourceEmpty";
};

function refuse(code: ItemError["code"]): never {
  throw new ConvexError<ItemError>({ code });
}

type OptionGroup = Infer<typeof optionGroup>;

const isId = (id: string) => id !== "" && id.length <= ID_MAX_LENGTH;

/** The trimmed label of a group or a choice; `null` when empty or too long. */
function labelOf(text: string): string | null {
  const label = text.trim();
  return label === "" || label.length > LABEL_MAX_LENGTH ? null : label;
}

/**
 * The option groups as given, labels trimmed, or refused: each group has a label, one to twenty choices with a
 * label, and `0 ≤ min ≤ max ≤` its number of choices with `max ≥ 1`. Ids are unique within the item.
 */
export function checkedOptionGroups(groups: readonly OptionGroup[]): OptionGroup[] {
  if (groups.length > GROUPS_MAX) refuse("invalidOptions");
  const groupIds = new Set<string>();
  return groups.map((group) => {
    const label = labelOf(group.label);
    const { min, max } = group;
    if (label === null || !isId(group.id) || groupIds.has(group.id)) refuse("invalidOptions");
    groupIds.add(group.id);
    if (group.choices.length === 0 || group.choices.length > CHOICES_MAX) refuse("invalidOptions");
    if (!Number.isInteger(min) || !Number.isInteger(max)) refuse("invalidOptions");
    if (min < 0 || max < 1 || min > max || max > group.choices.length) refuse("invalidOptions");
    const choiceIds = new Set<string>();
    const choices = group.choices.map((choice) => {
      const choiceLabel = labelOf(choice.label);
      if (choiceLabel === null || !isId(choice.id) || choiceIds.has(choice.id)) {
        refuse("invalidOptions");
      }
      choiceIds.add(choice.id);
      return { id: choice.id, label: choiceLabel };
    });
    return { id: group.id, label, min, max, choices };
  });
}

const itemFields = {
  name: v.string(),
  /** Price of one portion, in cents. */
  price: v.number(),
  stock: v.number(),
  optionGroups: v.array(optionGroup),
};

function checkedFields(args: {
  name: string;
  price: number;
  stock: number;
  optionGroups: OptionGroup[];
}) {
  const name = args.name.trim();
  if (name === "") refuse("nameRequired");
  if (name.length > NAME_MAX_LENGTH) refuse("nameTooLong");
  if (!Number.isInteger(args.price) || args.price < 0 || args.price > PRICE_MAX) {
    refuse("invalidPrice");
  }
  if (!Number.isInteger(args.stock) || args.stock < 0 || args.stock > STOCK_MAX) {
    refuse("invalidStock");
  }
  return {
    name,
    price: args.price,
    stock: args.stock,
    optionGroups: checkedOptionGroups(args.optionGroups),
  };
}

/** A takeaway day whose items can change: it exists, is not cancelled, and sells items. */
async function itemsService(ctx: MutationCtx, serviceId: Id<"services">) {
  const service = await ctx.db.get("services", serviceId);
  if (service === null) refuse("serviceNotFound");
  if (service.status === "cancelled") refuse("serviceCancelled");
  if (service.detail.mode !== "items") refuse("wrongMode");
  return service;
}

/** An item and its day, which must still accept changes. */
async function changeableItem(ctx: MutationCtx, itemId: Id<"items">) {
  const item = await ctx.db.get("items", itemId);
  if (item === null) refuse("itemNotFound");
  const service = await itemsService(ctx, item.serviceId);
  return { item, service };
}

/** The choices of `item` that active orders hold, as `groupId choiceId`. */
async function orderedChoices(ctx: MutationCtx, item: Doc<"items">): Promise<Set<string>> {
  const held = new Set<string>();
  for (const booking of await activeBookings(ctx, item.serviceId)) {
    for (const line of orderDetail(booking).lines) {
      if (line.itemId !== item._id) continue;
      for (const selection of line.selections) {
        for (const choiceId of selection.choiceIds) held.add(`${selection.groupId} ${choiceId}`);
      }
    }
  }
  return held;
}

/** Adds an item at the end of the list of a takeaway day. */
export const [add, agentAdd] = staffMutationTwins({
  args: { serviceId: v.id("services"), ...itemFields },
  returns: v.id("items"),
  handler: async (ctx, args) => {
    const service = await itemsService(ctx, args.serviceId);
    const fields = checkedFields(args);
    const items = await itemsOf(ctx, service._id);
    const last = items.at(-1);
    return await ctx.db.insert("items", {
      serviceId: service._id,
      ...fields,
      position: last === undefined ? 0 : last.position + 1,
    });
  },
});

/**
 * Changes an item. Its stock cannot go below the portions its active order lines hold, read in the same
 * transaction, and an option choice that an active order holds cannot go away. Its price may change: each line
 * keeps the price it was ordered at.
 */
export const [update, agentUpdate] = staffMutationTwins({
  args: { itemId: v.id("items"), ...itemFields },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { item } = await changeableItem(ctx, args.itemId);
    const fields = checkedFields(args);
    const ordered = (await portionsOrdered(ctx, item.serviceId)).get(item._id) ?? 0;
    if (fields.stock < ordered) refuse("stockBelowOrdered");
    const kept = new Set(
      fields.optionGroups.flatMap((group) =>
        group.choices.map((choice) => `${group.id} ${choice.id}`),
      ),
    );
    for (const held of await orderedChoices(ctx, item)) {
      if (!kept.has(held)) refuse("choiceOrdered");
    }
    await ctx.db.patch("items", item._id, fields);
    return null;
  },
});

/** Swaps an item with the one before or after it in the list; nothing at either end. */
export const move = staffMutation({
  args: { itemId: v.id("items"), direction: v.union(v.literal("up"), v.literal("down")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { item, service } = await changeableItem(ctx, args.itemId);
    const items = await itemsOf(ctx, service._id);
    const index = items.findIndex((candidate) => candidate._id === item._id);
    const other = items[args.direction === "up" ? index - 1 : index + 1];
    if (other === undefined) return null;
    await ctx.db.patch("items", item._id, { position: other.position });
    await ctx.db.patch("items", other._id, { position: item.position });
    return null;
  },
});

/**
 * Removes an item that no active order holds. One that does stays: its stock can go down to what is ordered,
 * which leaves nothing to order. A cancelled order of a removed item reads « Plat retiré ».
 */
export const [remove, agentRemove] = staffMutationTwins({
  args: { itemId: v.id("items") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { item } = await changeableItem(ctx, args.itemId);
    for (const booking of await activeBookings(ctx, item.serviceId)) {
      if (orderDetail(booking).lines.some((line) => line.itemId === item._id))
        refuse("itemOrdered");
    }
    await ctx.db.delete("items", item._id);
    return null;
  },
});

/** How many earlier takeaway days `copySources` offers, and how many days of the restaurant it reads at most. */
const COPY_SOURCES_SHOWN = 20;
const COPY_SOURCES_READ = 366;

/**
 * The takeaway days of a restaurant before `date` that have items, the latest first, each with the names of its
 * items in list order: what « Reprendre les plats d'un jour précédent » offers. Drafts and cancelled days count:
 * their dishes are still worth taking again.
 */
export const copySources = staffQuery({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.array(
    v.object({
      id: v.id("services"),
      date: v.string(),
      theme: v.string(),
      status: serviceStatus,
      items: v.array(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.restaurant))
      .unique();
    if (restaurant === null) return [];
    const earlier = await ctx.db
      .query("services")
      .withIndex("by_restaurant_date", (q) =>
        q.eq("restaurantId", restaurant._id).lt("date", args.date),
      )
      .order("desc")
      .take(COPY_SOURCES_READ);
    const sources = [];
    for (const service of earlier) {
      if (service.detail.mode !== "items") continue;
      const items = await itemsOf(ctx, service._id);
      if (items.length === 0) continue;
      sources.push({
        id: service._id,
        date: service.date,
        theme: service.theme,
        status: service.status,
        items: items.map((item) => item.name),
      });
      if (sources.length === COPY_SOURCES_SHOWN) break;
    }
    return sources;
  },
});

/**
 * Copies every item of another takeaway day of the same restaurant, of any status, at the end of the list of
 * `serviceId`: name, price, stock and option groups, in their order. Option ids are unique within an item, so they
 * are kept. Allowed wherever `add` is. Returns how many items it added.
 */
export const copyFrom = staffMutation({
  args: { serviceId: v.id("services"), fromServiceId: v.id("services") },
  returns: v.number(),
  handler: async (ctx, args) => {
    const service = await itemsService(ctx, args.serviceId);
    const source = await ctx.db.get("services", args.fromServiceId);
    if (source === null) refuse("sourceNotFound");
    if (source.detail.mode !== "items") refuse("sourceWrongMode");
    if (source.restaurantId !== service.restaurantId) refuse("sourceOtherRestaurant");
    const copied = source._id === service._id ? [] : await itemsOf(ctx, source._id);
    if (copied.length === 0) refuse("sourceEmpty");
    const last = (await itemsOf(ctx, service._id)).at(-1);
    const start = last === undefined ? 0 : last.position + 1;
    for (const [index, item] of copied.entries()) {
      await ctx.db.insert("items", {
        serviceId: service._id,
        name: item.name,
        price: item.price,
        stock: item.stock,
        position: start + index,
        optionGroups: item.optionGroups,
      });
    }
    return copied.length;
  },
});
