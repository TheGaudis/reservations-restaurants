import { defineMessage, type MessageDescriptor } from "react-intl";

import { noService } from "@/features/staff/staff-messages";
import type { ItemsStaffService, StaffService } from "@/features/staff/staff-service-query";

const cancelledService = defineMessage({
  id: "staff.item.cancelled",
  defaultMessage: "Ce service est annulé : ses plats ne changent plus.",
  description: "page d'un plat côté équipe : le jour a été annulé",
});
const menuService = defineMessage({
  id: "staff.item.menuService",
  defaultMessage: "Ce jour sert un menu sur place : il n'a pas de plats à emporter.",
  description: "page d'un plat côté équipe ouverte sur un jour en menu",
});

/** The takeaway day whose items a page changes, or why it cannot. */
export function changeableItemsDay(
  service: StaffService | null,
): { day: ItemsStaffService } | { problem: MessageDescriptor } {
  if (service === null) return { problem: noService };
  if (service.status === "cancelled") return { problem: cancelledService };
  return isItemsDay(service) ? { day: service } : { problem: menuService };
}

function isItemsDay(service: StaffService): service is ItemsStaffService {
  return service.detail.mode === "items";
}
