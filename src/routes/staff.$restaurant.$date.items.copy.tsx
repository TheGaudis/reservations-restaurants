import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { CopyItemsList } from "@/features/staff/CopyItemsList";
import { itemRefusalMessage } from "@/features/staff/item-errors";
import { changeableItemsDay } from "@/features/staff/items-page";
import {
  copySourcesQuery,
  loadCopySources,
  loadStaffService,
  staffServiceQuery,
} from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { formatLongDate } from "@/intl/dates";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// The dishes of an earlier takeaway day of the restaurant, added at the end of this day's list. The staff page of the
// day is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/items/copy")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
      loadCopySources(context.queryClient, params.restaurant, params.date),
    ]);
  },
  pendingComponent: PagePending,
  component: CopyItemsPage,
});

const title = defineMessage({
  id: "staff.items.copy.title",
  defaultMessage: "Reprendre les plats d'un jour précédent",
  description:
    "titre de la page où l'équipe ajoute à un jour de plats à emporter les plats d'un jour précédent",
});
const copied = defineMessage<{ count: number; date: string }>({
  id: "staff.items.copy.success",
  defaultMessage: "{count, plural, one {# plat repris} other {# plats repris}} du {date}.",
  description:
    "confirmation après la reprise des plats d'un jour précédent ; {date} : « mardi 6 octobre 2026 »",
});

function CopyItemsPage() {
  const intl = useIntl();
  const { restaurant: slug, date } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const { data: sources } = useSuspenseQuery(copySourcesQuery(slug, date));
  const copy = useMutation({ mutationFn: useConvexMutation(api.items.copyFrom) });
  const found = changeableItemsDay(service);
  return (
    <Page
      back={<DayBackLink restaurant={slug} date={date} />}
      accent={accentOf(slug)}
      title={intl.formatMessage(title)}
    >
      {"problem" in found ? (
        <Note tone="warning">{intl.formatMessage(found.problem)}</Note>
      ) : (
        <>
          <p className={styles["empty"]}>
            <FormattedMessage
              id="staff.items.copy.help"
              defaultMessage="Les plats du jour choisi s'ajoutent à la fin de la liste, avec leur prix, leur quantité et leurs options. Vous pourrez ensuite les modifier ou les retirer."
              description="page qui reprend les plats d'un jour précédent : aide au-dessus de la liste des jours"
            />
          </p>
          <CopyItemsList
            sources={sources}
            copying={copy.isPending ? copy.variables.fromServiceId : null}
            onCopy={(source) => {
              copy.mutate(
                { serviceId: found.day.id, fromServiceId: source.id },
                {
                  onSuccess: (count) => {
                    showToast(
                      intl.formatMessage(copied, { count, date: formatLongDate(source.date) }),
                    );
                    void navigate({
                      to: "/staff/$restaurant/$date",
                      params: { restaurant: slug, date },
                    });
                  },
                  onError: (error) => {
                    showToast(itemRefusalMessage(intl, error), "error");
                  },
                },
              );
            }}
          />
        </>
      )}
    </Page>
  );
}
