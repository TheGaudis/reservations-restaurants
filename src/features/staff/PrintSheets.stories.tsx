import { PrintSheets } from "@/features/staff/PrintSheets";
import { TEST_NOW } from "@/test/clock";
import { menuService } from "@/test/services";
import { staffBooking, staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: PrintSheets,
  args: {
    restaurantName: "Restaurant Pédagogique",
    accent: "r1" as const,
    service: staffService(menuService()),
    printedAt: TEST_NOW,
  },
});

/** The dining room's list, then the kitchen's numbers and observations, as previewed on screen. */
export const Sheets = meta.story();

/** The dining room's sheet alone. */
export const DiningRoom = meta.story({ args: { only: "list" as const } });

/** The kitchen's sheet alone. */
export const Kitchen = meta.story({ args: { only: "kitchen" as const } });

/** Nobody booked yet. */
export const NoBooking = meta.story({ args: { service: staffService(menuService(0), []) } });

const NAMES = ["Martin", "Bernard", "Thomas", "Petit", "Robert", "Richard", "Durand", "Dubois"];

/** More bookings than a page holds: the head of the table repeats, the total stays with the last rows. */
export const LongList = meta.story({
  args: {
    only: "list" as const,
    service: staffService(
      menuService(),
      NAMES.flatMap((name) =>
        ["Alice", "Bruno", "Chloé"].map((first, index) =>
          staffBooking(`${first} ${name}`, {
            guests: { students: 1 + index, staff: index % 2, externals: 0 },
            observation: index === 2 ? "Végétarien" : "",
          }),
        ),
      ),
    ),
  },
});
