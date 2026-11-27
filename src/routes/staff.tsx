import { createFileRoute, Outlet, retainSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import { hasRole } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { StaffNav } from "@/features/staff/StaffNav";

// What every page of the staff area keeps in its URL: the filters of the planning (`days=mine` keeps the days the
// account follows, `at` the days of one restaurant) and its view (`month`; absent, the list), so that coming back
// from a day returns to the planning as one left it. Only the planning applies them; every link inside the area keeps
// them unless it sets them. A damaged value falls back to none.
const StaffSearch = v.object({
  days: v.fallback(v.optional(v.picklist(["mine"])), undefined),
  at: v.fallback(v.optional(v.string()), undefined),
  view: v.fallback(v.optional(v.picklist(["list", "month"])), undefined),
});

// Parent of the staff area: no child renders for an account that is not staff. The tabs are for admins: a staff
// member has one destination, the planning, and goes down from it.
export const Route = createFileRoute("/staff")({
  validateSearch: StaffSearch,
  search: { middlewares: [retainSearchParams(["days", "at", "view"])] },
  component: StaffArea,
});

function StaffArea() {
  return (
    <RequireRole atLeast="staff">
      {(me) => (
        <>
          {hasRole(me.role, "admin") ? <StaffNav /> : null}
          <Outlet />
        </>
      )}
    </RequireRole>
  );
}
