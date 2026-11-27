import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { notify, siteUrl } from "./email.ts";
import {
  bookingAddedByStaff,
  bookingCancelledByStaff,
  bookingChangedByStaff,
  bookingConfirmed,
  reminder,
  serviceCancelled,
  type NoticeBooking,
  type NoticeService,
} from "./notificationCopy.ts";
import { orderLinesView } from "./seats.ts";

// Who is emailed about what. Only the account of a booking gets emails, at its confirmed address: a name typed by
// staff has no address. The mutations that change a booking call `notifyBooking` after their write; the email is
// scheduled, so it leaves once the mutation has committed, and never for a mutation that failed.

/** Why a booking is emailed about. */
export type Notice =
  | "confirmed"
  | "addedByStaff"
  | "changedByStaff"
  | "cancelledByStaff"
  | "serviceCancelled"
  | "reminder";

/** The service as an email names it; `null` when the site has no address to link to (`SITE_URL` unset). */
async function noticeService(
  ctx: MutationCtx,
  service: Doc<"services">,
): Promise<NoticeService | null> {
  const site = siteUrl();
  const restaurant = await ctx.db.get("restaurants", service.restaurantId);
  if (site === null || restaurant === null) return null;
  return {
    restaurantName: restaurant.name,
    date: service.date,
    closesAt: service.closesAt,
    note: service.note,
    url: `${site}/${restaurant.slug}/${service.date}`,
  };
}

/**
 * Emails the account of `booking`, as it stands after the write, about `notice`. Nothing for a booking without an
 * account, nor for an account without a confirmed address. A missing `SITE_URL` drops the email with a line in the
 * logs: the booking stands.
 */
export async function notifyBooking(
  ctx: MutationCtx,
  booking: Doc<"bookings">,
  service: Doc<"services">,
  notice: Notice,
): Promise<void> {
  if (booking.userId === undefined) return;
  const account = await ctx.db.get("users", booking.userId);
  if (account === null || account.email === "") return;
  const named = await noticeService(ctx, service);
  if (named === null) {
    console.warn(`SITE_URL is unset: no email about a booking (${notice}).`);
    return;
  }
  const held: NoticeBooking =
    booking.detail.mode === "menu"
      ? {
          mode: "menu",
          guests: booking.detail.guests,
          seats: booking.detail.seats,
          total: booking.total,
        }
      : {
          mode: "items",
          lines: await orderLinesView(ctx, booking.detail.lines),
          total: booking.total,
        };
  const now = Date.now();
  const email = {
    confirmed: () => bookingConfirmed(named, held, now),
    addedByStaff: () => bookingAddedByStaff(named, held, now),
    changedByStaff: () => bookingChangedByStaff(named, held, now),
    cancelledByStaff: () => bookingCancelledByStaff(named, held.mode),
    serviceCancelled: () => serviceCancelled(named, held.mode),
    reminder: () => reminder(named, held, now),
  }[notice]();
  await notify(ctx, { to: account.email, ...email });
}
