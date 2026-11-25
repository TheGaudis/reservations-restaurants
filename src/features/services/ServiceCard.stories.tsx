import { NoServiceCard, ServiceCard } from "@/features/services/ServiceCard";
import { menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: ServiceCard });

/** A menu eaten on site: seats left, theme, menu. */
export const Menu = meta.story({
  render: () => <ServiceCard service={menuService(3)} />,
  globals: { accent: "r1" },
});

export const MenuAlmostFull = meta.story({
  render: () => <ServiceCard service={menuService(22)} />,
  globals: { accent: "r1" },
});

/** A day before today: muted texts, gauges without their colour. */
export const Past = meta.story({
  render: () => <ServiceCard service={menuService(3)} past />,
  globals: { accent: "r1" },
});

export const NoService = meta.story({
  render: () => <NoServiceCard date="2026-10-07" past={false} />,
  globals: { accent: "r1" },
});
