import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { servicesFromQuery } from "@/features/services/services-query";
import { ColumnsPending } from "@/features/shell/PagePending";
import { StaffDashboard } from "@/features/staff/StaffDashboard";

export const Route = createFileRoute("/staff/")({
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
    ]);
    return { today };
  },
  pendingComponent: ColumnsPending,
  component: StaffDashboardPage,
});

function StaffDashboardPage() {
  const { today } = Route.useLoaderData();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  return <StaffDashboard restaurants={restaurants} services={services} />;
}
