import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { defineMessage, useIntl } from "react-intl";

import { editRefusalMessage, openDayRefusal } from "@/features/staff/open-day-errors";
import type { StaffService } from "@/features/staff/staff-service-query";
import { Button } from "@/ui/button/Button";
import { showToast } from "@/ui/feedback/toast";

const label = defineMessage({
  id: "staff.service.unpublish",
  defaultMessage: "Repasser en brouillon",
  description:
    "page d'un jour publié sans aucune réservation, côté équipe : bouton qui le cache de nouveau aux usagers",
});
const done = defineMessage({
  id: "staff.service.unpublish.done",
  defaultMessage: "Le jour est repassé en brouillon : les usagers ne le voient plus.",
  description: "confirmation après le retour d'un jour publié en brouillon",
});

/**
 * Turns a published day back into a draft. Offered only while nobody ever booked it; the server checks again, and
 * its refusal shows as a toast.
 */
export function UnpublishButton({ serviceId }: { serviceId: StaffService["id"] }) {
  const intl = useIntl();
  const unpublish = useMutation({
    mutationFn: useConvexMutation(api.services.unpublish),
    onSuccess: () => {
      showToast(intl.formatMessage(done));
    },
    onError: (error) => {
      showToast(editRefusalMessage(intl, openDayRefusal(error)), "error");
    },
  });
  return (
    <Button
      busy={unpublish.isPending}
      onClick={() => {
        unpublish.mutate({ serviceId });
      }}
    >
      {intl.formatMessage(label)}
    </Button>
  );
}
