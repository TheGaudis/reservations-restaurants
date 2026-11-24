import { NoServiceCard, ServiceCard } from "@/features/services/ServiceCard";
import { itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

// The card of the day selected in a calendar. The `list` variant links to a route: the route tests cover it.

const meta = preview.meta({ component: ServiceCard });

/** A menu eaten on site: seats left, theme, menu. */
export const Menu = meta.story({
  render: () => <ServiceCard service={menuService(3)} variant="detail" />,
  globals: { accent: "r1" },
});

export const MenuAlmostFull = meta.story({
  render: () => <ServiceCard service={menuService(22)} variant="detail" />,
  globals: { accent: "r1" },
});

/** Takeaway items, each with its price and its portions left. */
export const Items = meta.story({
  render: () => <ServiceCard service={itemsService()} variant="detail" />,
  globals: { accent: "r2" },
});

/** A day before today: muted texts, gauges without their colour. */
export const Past = meta.story({
  render: () => <ServiceCard service={itemsService()} variant="detail" past />,
  globals: { accent: "r2" },
});

export const NoService = meta.story({
  render: () => <NoServiceCard date="2026-10-07" past={false} />,
  globals: { accent: "r1" },
});
