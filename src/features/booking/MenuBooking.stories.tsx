import { userEvent } from "storybook/test";

import { MenuBooking } from "@/features/booking/MenuBooking";
import type { MenuService } from "@/features/services/services-query";
import { account } from "@/test/accounts";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

// One story per state of `bookingBlockState`, and the steps of `book` and `booked`. Mutations are refused: the
// stories show states, not what follows a click.

const service = menuService(5);
const user = account("user");
/** Today's service, past its closing time. */
const closed: MenuService = { ...menuService(5, TODAY), closesAt: TEST_NOW - 1 };

const meta = preview.meta({
  component: MenuBooking,
  args: {
    service,
    me: user,
    booking: undefined,
    cancelledWith: undefined,
    today: TODAY,
    now: TEST_NOW,
  },
});

/** `signIn`: a visitor on a service that takes bookings. */
export const SignIn = meta.story({ args: { me: null } });

/** `book`: one seat at the account's tier, in one tap. */
export const Book = meta.story();

/** `book`, guests and a remark opened. */
export const BookWithGuests = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Ajouter des invités ou une remarque" }),
    );
  },
});

/** `book`, for an account without a name or a tier: they come first, with their own button. */
export const BookProfileMissing = meta.story({
  args: { me: { ...user, name: "", tier: null } },
});

/** `booked`: the booking, with edit and cancel until the closing time. */
export const Booked = meta.story({ args: { booking: myBooking(service) } });

/** `booked`, past the closing time for a `user`: it can no longer change online. */
export const BookedAfterCutoff = meta.story({
  args: { service: closed, booking: myBooking(closed) },
});

/** `cancelled` by the staff. */
export const Cancelled = meta.story({ args: { service: { ...service, status: "cancelled" } } });

/** `cancelled` by the staff while the account held a booking on it. */
export const CancelledWithBooking = meta.story({
  args: {
    service: { ...service, status: "cancelled" },
    cancelledWith: myBooking({ ...service, status: "cancelled" }, { status: "cancelled" }),
  },
});

/** `past`: its day is over. */
export const Past = meta.story({ args: { service: menuService(5, "2026-09-29") } });

/** `closed`: past its closing time, without a booking. */
export const Closed = meta.story({ args: { service: closed } });

/** `full`: no seat left, without a booking. */
export const Full = meta.story({ args: { service: menuService(30) } });
