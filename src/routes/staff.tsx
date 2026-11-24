import { createFileRoute, Outlet } from "@tanstack/react-router";

import { RequireRole } from "@/features/session/RequireRole";

// Parent of the staff area: no child renders for an account that is not staff.
export const Route = createFileRoute("/staff")({
  component: StaffArea,
});

function StaffArea() {
  return (
    <RequireRole atLeast="staff">
      <Outlet />
    </RequireRole>
  );
}
