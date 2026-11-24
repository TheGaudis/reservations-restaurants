import { createFileRoute, Outlet } from "@tanstack/react-router";

import { hasRole } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { StaffNav } from "@/features/staff/StaffNav";

// Parent of the staff area: no child renders for an account that is not staff.
export const Route = createFileRoute("/staff")({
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
