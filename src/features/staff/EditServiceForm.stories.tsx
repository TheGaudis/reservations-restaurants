import type { MenuService } from "@/features/services/services-query";
import { EditServiceForm } from "@/features/staff/EditServiceForm";
import { TEST_NOW, TODAY } from "@/test/clock";
import { menuService } from "@/test/services";
import { menuDraft, staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const PAST: MenuService[] = [
  { ...menuService(20, "2026-10-01"), theme: "Bretagne" },
  menuService(18, "2026-09-29"),
];

const meta = preview.meta({
  component: EditServiceForm,
  args: {
    service: staffService(menuService(0), []),
    pastServices: PAST,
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

/** A draft: the menu and the seats may stay empty, and the menus of past days can be taken again. */
export const Draft = meta.story({ args: { service: menuDraft({ capacity: 24 }) } });
