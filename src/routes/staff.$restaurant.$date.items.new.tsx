import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { itemRefusal } from "@/features/staff/item-errors";
import { itemValues } from "@/features/staff/item-rules";
import { ItemForm } from "@/features/staff/ItemForm";
import { changeableItemsDay } from "@/features/staff/items-page";
import { dayKicker } from "@/features/staff/staff-messages";
import { loadStaffService, staffServiceQuery } from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { cancelAction } from "@/intl/common-messages";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// A new item of a takeaway day; it goes at the end of the list. The staff page of the day is the way here and back.
export const Route = createFileRoute("/staff/$restaurant/$date/items/new")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffService(context.queryClient, params.restaurant, params.date),
    ]);
  },
  pendingComponent: PagePending,
  component: NewItemPage,
});

const title = defineMessage({
  id: "staff.item.new.title",
  defaultMessage: "Ajouter un plat",
  description: "titre de la page où l'équipe ajoute un plat à un jour de plats à emporter",
});
const submit = defineMessage({
  id: "staff.item.new.submit",
  defaultMessage: "Ajouter le plat",
  description: "bouton d'envoi d'un nouveau plat",
});
const added = defineMessage<{ name: string }>({
  id: "staff.item.new.success",
  defaultMessage: "{name} ajouté.",
  description: "confirmation après l'ajout d'un plat ; {name} : son nom",
});

function NewItemPage() {
  const intl = useIntl();
  const { restaurant: slug, date } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const add = useMutation({ mutationFn: useConvexMutation(api.items.add) });
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const found = changeableItemsDay(service);
  return (
    <Page
      back={<DayBackLink restaurant={slug} date={date} />}
      accent={accentOf(slug)}
      kicker={intl.formatMessage(dayKicker, {
        restaurant: restaurant === undefined ? slug : restaurant.name,
        date: formatLongDate(date),
      })}
      title={intl.formatMessage(title)}
    >
      {"problem" in found ? (
        <Note tone="warning">{intl.formatMessage(found.problem)}</Note>
      ) : (
        <ItemForm
          initial={itemValues(null)}
          ordered={0}
          submitLabel={intl.formatMessage(submit)}
          onSubmit={async (item) => {
            try {
              await add.mutateAsync({ serviceId: found.day.id, ...item });
            } catch (error) {
              return itemRefusal(error);
            }
            showToast(intl.formatMessage(added, { name: item.name }));
            void navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
            return null;
          }}
        />
      )}
      <div className={styles["actions"]}>
        <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant: slug, date }}>
          {intl.formatMessage(cancelAction)}
        </ButtonLink>
      </div>
    </Page>
  );
}
