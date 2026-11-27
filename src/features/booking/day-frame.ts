import type { ReactNode } from "react";

import type { PanelAccent } from "@/ui/layout/Panel";

/** What the route of a service page gives the page of its day to draw around it: the way back, the restaurant, the day. */
export interface DayFrame {
  back: ReactNode;
  kicker: ReactNode;
  title: ReactNode;
  accent: PanelAccent | undefined;
}
