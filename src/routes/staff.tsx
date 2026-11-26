import { createFileRoute, Outlet, retainSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import { hasRole } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { StaffNav } from "@/features/staff/StaffNav";

// The filters of the list of days, for every page of the staff area: `days=mine` keeps the days the account
// follows, `at` the days of one restaurant. Every link inside the area keeps them unless it sets them. A damaged
// value falls back to no filter.
const StaffFilters = v.object({
  days: v.fallback(v.optional(v.picklist(["mine"])), undefined),
  at: v.fallback(v.optional(v.string()), undefined),
});

// Parent of the staff area: no child renders for an account that is not staff.
export const Route = createFileRoute("/staff")({
  validateSearch: StaffFilters,
  search: { middlewares: [retainSearchParams(["days", "at"])] },
  component: StaffArea,
});

function StaffArea() {
  return (
    <RequireRole atLeast="staff">
      {(me) => (
        <>
          <StaffNav admin={hasRole(me.role, "admin")} />
          <Outlet />
        </>
      )}
    </RequireRole>
  );
}
