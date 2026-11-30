import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import {
  activeBookingOf,
  notifyWritten,
  observationOf,
  requireRoom,
  seatsOf,
  totalOf,
  writableMenuService,
  type BookingError,
  type Ctx,
  writableService,
} from "./bookings.ts";
import { staffMutationTwins, staffQueryTwins } from "./functions.ts";
import { guests } from "./schema.ts";
import { menuBookingDetail, menuOf } from "./seats.ts";
import { telemetrySession, track } from "./telemetry.ts";
import { CLASS_MAX_LENGTH, NAME_MAX_LENGTH } from "./users.ts";

// Bookings staff write for other people: someone without an account under a typed name, or an account, which then
// sees and changes the booking as its own. The cutoff does not apply to staff; the capacity does, read in the same
// transaction as the write, and an account keeps one active booking per service.

/** Data of the `ConvexError` a refused staff booking throws: those of any booking, and those of the person. */
export type StaffBookingError =
  | BookingError
  | {
      code:
        | "nameRequired"
        | "nameTooLong"
        | "classTooLong"
        | "accountNotFound"
        | "accountAlreadyBooked"
        | "identityFromAccount";
    };

export function refuseStaff(error: StaffBookingError): never {
  throw new ConvexError<StaffBookingError>(error);
}

/** Who a booking is for when it has no account: what staff typed. */
export const typedPerson = v.object({ name: v.string(), className: v.string() });

/** The trimmed name and class staff typed; an empty class is left out. */
export function typedIdentity(person: { name: string; className: string }): {
  name: string;
  className?: string;
} {
  const name = person.name.trim();
  const className = person.className.trim();
  if (name === "") refuseStaff({ code: "nameRequired" });
  if (name.length > NAME_MAX_LENGTH) refuseStaff({ code: "nameTooLong" });
  if (className.length > CLASS_MAX_LENGTH) refuseStaff({ code: "classTooLong" });
  return className === "" ? { name } : { name, className };
}

/** An account a booking can be attached to: one that signed in once and has a name, so staff can read it. */
export async function bookableAccount(ctx: Ctx, userId: Id<"users">): Promise<Doc<"users">> {
  const account = await ctx.db.get("users", userId);
  if (account === null || account.email === "" || account.name === "") {
    refuseStaff({ code: "accountNotFound" });
  }
  return account;
}

/**
 * Adds a booking for someone else, after the cutoff too: `for` is either an account or a typed name, and the
 * validator refuses both at once. The total is computed at the service's prices, as for one's own booking.
 */
export const [add, agentAdd] = staffMutationTwins({
  args: {
    serviceId: v.id("services"),
    for: v.union(v.object({ account: v.id("users") }), typedPerson),
    guests,
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.id("bookings"),
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    const { service, menu } = await writableMenuService(ctx, args.serviceId);
    let person: { userId: Id<"users"> } | { name: string; className?: string };
    if ("account" in args.for) {
      const account = await bookableAccount(ctx, args.for.account);
      if ((await activeBookingOf(ctx, service._id, account._id)) !== null) {
        refuseStaff({ code: "accountAlreadyBooked" });
      }
      person = { userId: account._id };
    } else {
      person = typedIdentity(args.for);
    }
    await requireRoom(ctx, service, menu.capacity, seats);
    const bookingId = await ctx.db.insert("bookings", {
      serviceId: service._id,
      ...person,
      observation,
      status: "active",
      detail: { mode: "menu", seats, guests: args.guests },
      total: totalOf(args.guests, menu.prices),
    });
    if ("userId" in person && byOther(ctx, person)) {
      await notifyWritten(ctx, bookingId, service, "addedByStaff");
    }
    await track(
      ctx,
      "staff_booking_added",
      {
        date: service.date,
        seats,
        forAccount: "userId" in person,
      },
      args.session,
    );
    return bookingId;
  },
});

/**
 * Whether a booking belongs to an account other than the caller's: only then is its account emailed about what
 * staff did. Staff who book, change or cancel for themselves through these pages know it already.
 */
export function byOther(ctx: Ctx, booking: { userId?: Id<"users"> | undefined }): boolean {
  return booking.userId !== undefined && booking.userId !== ctx.user._id;
}

/** An active booking, and its service still open: what staff may change or cancel. */
export async function changeableBooking(ctx: Ctx, bookingId: Id<"bookings">) {
  const booking = await ctx.db.get("bookings", bookingId);
  if (booking === null || booking.status !== "active") refuseStaff({ code: "bookingNotFound" });
  const service = await writableService(ctx, booking.serviceId);
  return { booking, service };
}

/**
 * Changes anyone's booking: the people and the observation, and for a booking without an account the typed name
 * and class (`typed`). A booking of an account reads them from the account and refuses `typed`.
 */
export const [update, agentUpdate] = staffMutationTwins({
  args: {
    bookingId: v.id("bookings"),
    guests,
    observation: v.string(),
    typed: v.optional(typedPerson),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    const { booking, service } = await changeableBooking(ctx, args.bookingId);
    const menu = menuOf(service);
    if (menu === null) refuseStaff({ code: "wrongMode" });
    let identity: { name: string; className: string | undefined } | null = null;
    if (args.typed !== undefined) {
      if (booking.userId !== undefined) refuseStaff({ code: "identityFromAccount" });
      const typed = typedIdentity(args.typed);
      // An emptied class removes the field.
      identity = { name: typed.name, className: typed.className };
    }
    await requireRoom(ctx, service, menu.capacity, seats - menuBookingDetail(booking).seats);
    await ctx.db.patch("bookings", booking._id, {
      ...identity,
      observation,
      detail: { mode: "menu", seats, guests: args.guests },
      total: totalOf(args.guests, menu.prices),
    });
    if (byOther(ctx, booking)) await notifyWritten(ctx, booking._id, service, "changedByStaff");
    return null;
  },
});

/** Cancels anyone's booking, after the cutoff too, and frees its seats. The booking stays, marked cancelled. */
export const [cancel, agentCancel] = staffMutationTwins({
  args: { bookingId: v.id("bookings"), session: telemetrySession },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { booking, service } = await changeableBooking(ctx, args.bookingId);
    await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    if (byOther(ctx, booking)) await notifyWritten(ctx, booking._id, service, "cancelledByStaff");
    await track(
      ctx,
      "staff_booking_cancelled",
      {
        date: service.date,
        mode: booking.detail.mode,
      },
      args.session,
    );
    return null;
  },
});

const SEARCH_MIN_LENGTH = 2;
const SEARCH_MAX_RESULTS = 8;

/** Lowercase, without accents: « Zoé » is found by « zoe ». */
function folded(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * The accounts a booking can be attached to whose name or address contains `text`, by name: what the picker of
 * the form shows, and nothing else. Nothing under two characters.
 */
export const bookableAccountView = v.object({
  id: v.id("users"),
  name: v.string(),
  className: v.union(v.string(), v.null()),
  email: v.string(),
});

export const [searchAccounts, agentSearchAccounts] = staffQueryTwins({
  args: { text: v.string() },
  returns: v.array(bookableAccountView),
  handler: async (ctx, args) => {
    const needle = folded(args.text.trim());
    if (needle.length < SEARCH_MIN_LENGTH) return [];
    // A school's worth of accounts, and Convex has no substring index: a scan.
    const users = await ctx.db.query("users").collect();
    return users
      .filter(
        (user) =>
          user.email !== "" &&
          user.name !== "" &&
          (folded(user.name).includes(needle) || user.email.includes(needle)),
      )
      .toSorted((a, b) => a.name.localeCompare(b.name, "fr"))
      .slice(0, SEARCH_MAX_RESULTS)
      .map((user) => ({
        id: user._id,
        name: user.name,
        className: user.className ?? null,
        email: user.email,
      }));
  },
});
