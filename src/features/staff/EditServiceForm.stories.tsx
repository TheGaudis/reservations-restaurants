import { EditServiceForm } from "@/features/staff/EditServiceForm";
import { TEST_NOW, TODAY } from "@/test/clock";
import { menuService } from "@/test/services";
import { staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: EditServiceForm,
  args: {
    service: staffService(menuService(0), []),
    today: TODAY,
    now: TEST_NOW,
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r1" },
});

/** Nobody booked yet: every field can change, the prices included. */
export const NoBooking = meta.story();

/** Seats booked: the prices are shown without fields, the seats say how many are taken. */
export const Booked = meta.story({ args: { service: staffService(menuService()) } });
