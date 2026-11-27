import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { accentOf } from "@/features/restaurants/accent";
import { loadRestaurant, restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { itemRefusal, itemRefusalMessage } from "@/features/staff/item-errors";
import { itemValues } from "@/features/staff/item-rules";
import { ItemForm } from "@/features/staff/ItemForm";
import { changeableItemsDay } from "@/features/staff/items-page";
import { dayKicker } from "@/features/staff/staff-messages";
import { loadStaffService, staffServiceQuery } from "@/features/staff/staff-service-query";
import { DayBackLink } from "@/features/staff/StaffBackLink";
import { cancelAction } from "@/intl/common-messages";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

// Changes an item of a takeaway day, or removes it while no order holds it. Reached by « Modifier » on its row.
export const Route = createFileRoute("/staff/$restaurant/$date/items/$itemId")({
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
  component: EditItemPage,
});

const title = defineMessage({
  id: "staff.item.edit.title",
  defaultMessage: "Modifier un plat",
  description: "titre de la page où l'équipe modifie un plat d'un jour de plats à emporter",
});
const submit = defineMessage({
  id: "staff.item.edit.submit",
  defaultMessage: "Enregistrer",
  description: "bouton d'envoi de la modification d'un plat",
});
const saved = defineMessage({
  id: "staff.item.edit.success",
  defaultMessage: "Plat modifié.",
  description: "confirmation après la modification d'un plat",
});
const gone = defineMessage({
  id: "staff.item.edit.gone",
  defaultMessage: "Ce plat n'existe plus : il a peut-être été retiré.",
  description: "page d'un plat qui n'est plus dans la liste du jour",
});
const removeDetail = defineMessage<{ name: string }>({
  id: "staff.item.remove.confirm",
  defaultMessage: "Retirer {name} de la liste ?",
  description: "nom du bouton de retrait d'un plat une fois armé",
});
const removed = defineMessage<{ name: string }>({
  id: "staff.item.remove.success",
  defaultMessage: "{name} retiré.",
  description: "confirmation après le retrait d'un plat ; {name} : son nom",
});
const removeHelp = defineMessage({
  id: "staff.item.remove.help",
  defaultMessage:
    "Un plat déjà commandé reste dans la liste : baissez sa quantité au nombre commandé pour arrêter les commandes.",
  description: "page d'un plat commandé : pourquoi il ne peut pas être retiré",
});

function EditItemPage() {
  const intl = useIntl();
  const { restaurant: slug, date, itemId } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const update = useMutation({ mutationFn: useConvexMutation(api.items.update) });
  const remove = useMutation({
    mutationFn: useConvexMutation(api.items.remove),
    onError: (error) => {
      showToast(itemRefusalMessage(intl, error), "error");
    },
  });
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const found = changeableItemsDay(service);
  const item =
    "day" in found
      ? found.day.detail.items.find((candidate) => candidate.id === itemId)
      : undefined;
  const toDay = () =>
    navigate({ to: "/staff/$restaurant/$date", params: { restaurant: slug, date } });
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
      {"problem" in found || item === undefined ? (
        <Note tone="warning">
          {"problem" in found ? intl.formatMessage(found.problem) : intl.formatMessage(gone)}
        </Note>
      ) : (
        <>
          <ItemForm
            key={item.id}
            initial={itemValues(item)}
            ordered={item.ordered}
            submitLabel={intl.formatMessage(submit)}
            onSubmit={async (change) => {
              try {
                await update.mutateAsync({ itemId: item.id, ...change });
              } catch (error) {
                return itemRefusal(error);
              }
              showToast(intl.formatMessage(saved));
              void toDay();
              return null;
            }}
          />
          {item.ordered === 0 ? (
            <div className={styles["actions"]}>
              <ConfirmButton
                detail={intl.formatMessage(removeDetail, { name: item.name })}
                showDetail
                busy={remove.isPending}
                onConfirm={() => {
                  remove.mutate(
                    { itemId: item.id },
                    {
                      onSuccess: () => {
                        showToast(intl.formatMessage(removed, { name: item.name }));
                        void toDay();
                      },
                    },
                  );
                }}
              >
                <FormattedMessage
                  id="staff.item.remove"
                  defaultMessage="Retirer ce plat"
                  description="page d'un plat : bouton qui le retire de la liste du jour, tant que personne ne l'a commandé"
                />
              </ConfirmButton>
            </div>
          ) : (
            <p className={styles["empty"]}>{intl.formatMessage(removeHelp)}</p>
          )}
        </>
      )}
      <div className={styles["actions"]}>
        <ButtonLink to="/staff/$restaurant/$date" params={{ restaurant: slug, date }}>
          {intl.formatMessage(cancelAction)}
        </ButtonLink>
      </div>
    </Page>
  );
}
