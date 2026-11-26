import { EditItemsDayForm } from "@/features/staff/EditItemsDayForm";
import { TEST_NOW, TODAY } from "@/test/clock";
import { itemsService } from "@/test/services";
import { itemsStaffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: EditItemsDayForm,
  args: {
    service: itemsStaffService(itemsService()),
    today: TODAY,
    now: TEST_NOW,
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r2" },
});

/** The texts and the cutoff of a takeaway day; its items change on their own pages. */
export const Default = meta.story();
