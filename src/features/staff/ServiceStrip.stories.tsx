import { ServiceStrip } from "@/features/staff/ServiceStrip";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";
import { staffDay } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const cancelled: StaffListDay = { ...staffDay(menuService(3, "2026-10-05")), status: "cancelled" };
const draft: StaffListDay = { ...staffDay(itemsService("2026-10-09", [])), status: "draft" };
const services = [
  cancelled,
  staffDay(menuService(22, "2026-10-06")),
  staffDay(aristideService()),
  staffDay(menuService(30, "2026-10-08")),
  draft,
];

const meta = preview.meta({
  component: ServiceStrip,
  args: { services, restaurants: RESTAURANTS, current: menuService(22, "2026-10-06").id },
});

/** Days of both restaurants, the one shown marked; a cancelled day and a draft say so. */
export const Days = meta.story();

/** Only drafts are coming: they are what the strip shows. */
export const DraftsOnly = meta.story({ args: { services: [draft], current: undefined } });

const followedDraft: StaffListDay = { ...draft, following: true };

/** Days the account follows carry « Suivi », a draft among them. */
export const Followed = meta.story({
  args: {
    services: [
      cancelled,
      staffDay(menuService(22, "2026-10-06"), { following: true }),
      staffDay(aristideService()),
      staffDay(menuService(30, "2026-10-08")),
      followedDraft,
    ],
  },
});
