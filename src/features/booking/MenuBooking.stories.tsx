import { userEvent } from "storybook/test";

import type { BookingBlockState } from "@/features/booking/booking-state";
import { MenuBooking } from "@/features/booking/MenuBooking";
import { account } from "@/test/accounts";
import { menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

// One story per state of `bookingBlockState` that draws something under the card of a menu service. Once booked,
// the ticket above the card is the booking (`ServiceTicket.stories.tsx`). Mutations are refused.

const user = account("user");
const book: BookingBlockState = "book";

const meta = preview.meta({
  component: MenuBooking,
  args: {
    service: menuService(5),
    me: user,
    state: book,
    onBook: () => Promise.resolve(null),
  },
});

/** `signIn`: a visitor on a service that takes bookings. */
export const SignIn = meta.story({ args: { me: null, state: "signIn" } });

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

/** `cancelled` by the staff. */
export const Cancelled = meta.story({ args: { state: "cancelled" } });

/** `past`: its day is over. */
export const Past = meta.story({ args: { state: "past" } });

/** `closed`: past its closing time, without a booking. */
export const Closed = meta.story({ args: { state: "closed" } });

/** `full`: no seat left, without a booking. */
export const Full = meta.story({ args: { service: menuService(30), state: "full" } });
