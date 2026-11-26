import { StaffBookingForm } from "@/features/staff/StaffBookingForm";
import { menuService } from "@/test/services";
import { staffBooking, staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: StaffBookingForm,
  args: {
    service: staffService(menuService()),
    booking: null,
    submitLabel: "Ajouter la réservation",
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r1" },
});

/** A new booking: a name, which also looks for accounts, then the people. */
export const New = meta.story();

/** A booking typed by staff: its name and class can be corrected. */
export const TypedBooking = meta.story({
  args: {
    booking: staffBooking("Zoé Petit", {
      typed: true,
      className: "1 CAP",
      guests: { students: 1, staff: 0, externals: 2 },
      observation: "Sans gluten",
    }),
    submitLabel: "Enregistrer",
  },
});

/** A booking of an account: its name comes from the account. */
export const AccountBooking = meta.story({
  args: { booking: staffBooking("Camille Martin"), submitLabel: "Enregistrer" },
});
