import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";

import { isIsoDate } from "@/domain/dates";

// Parent of the pages of one day: a segment that is not a calendar day is a 404.
export const Route = createFileRoute("/$restaurant/$date")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  component: Outlet,
});
