import type { MenuService } from "@/features/services/services-query";
import { DayFollowers } from "@/features/staff/DayFollowers";
import { StaffDay } from "@/features/staff/StaffDay";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { menuService } from "@/test/services";
import {
  menuDraft,
  staffService,
  followedBy,
  STAFF_ACCOUNTS,
  STAFF_ME,
} from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const [, pedagogique] = RESTAURANTS;
if (pedagogique === undefined) throw new Error("missing restaurant");

const cancelled: MenuService = { ...menuService(), status: "cancelled" };

const meta = preview.meta({
  component: StaffDay,
  args: {
    restaurant: pedagogique,
    service: staffService(menuService()),
    kicker: "Prochain service · Restaurant Pédagogique",
    today: TODAY,
    followers: (
      <DayFollowers
        service={followedBy(
          staffService(menuService()),
          ["florian.durand@lycee.example"],
          "Florian Durand",
        )}
        me={STAFF_ME}
        accounts={STAFF_ACCOUNTS}
      />
    ),
  },
});

/** A service with its bookings: totals, the list, then what it serves. */
export const WithBookings = meta.story();

/** A cancelled service. */
export const Cancelled = meta.story({ args: { service: staffService(cancelled, []) } });

/** A draft just created: no menu, no seat, what it lacks above « Publier », and no booking list. */
export const Draft = meta.story({ args: { service: menuDraft() } });

/** A filled-in draft, ready to publish. */
export const DraftReady = meta.story({
  args: { service: menuDraft({ menu: "Velouté, suprême de volaille, tarte fine", capacity: 24 }) },
});

/** A published day nobody booked: it can go back to draft. */
export const NobodyBooked = meta.story({ args: { service: staffService(menuService(0), []) } });
