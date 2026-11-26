import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { adminRefusal } from "@/features/admin/admin-errors";
import { RestaurantForm } from "@/features/admin/RestaurantForm";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { RequireRole } from "@/features/session/RequireRole";
import { PagePending } from "@/features/shell/PagePending";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

export const Route = createFileRoute("/staff/restaurants")({
  // Public data: anyone pointing at the link may preload it.
  loader: ({ context }) => context.queryClient.ensureQueryData(restaurantsQuery),
  pendingComponent: PagePending,
  component: RestaurantsAdminPage,
});

const saved = defineMessage<{ name: string }>({
  id: "staff.restaurants.success",
  defaultMessage: "{name} : enregistré.",
  description: "confirmation après l'enregistrement d'un restaurant ; {name} : son nom",
});

function RestaurantsAdminPage() {
  return (
    <RequireRole atLeast="admin">
      <Restaurants />
    </RequireRole>
  );
}

function Restaurants() {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const update = useMutation({ mutationFn: useConvexMutation(api.admin.updateRestaurant) });
  return (
    <Page
      title={
        <FormattedMessage
          id="staff.restaurants.title"
          defaultMessage="Restaurants"
          description="titre de la page où un administrateur modifie les textes et les tarifs des restaurants"
        />
      }
      description={
        <FormattedMessage
          id="staff.restaurants.description"
          defaultMessage="Le nom et la description s'affichent sur l'accueil et sur chaque service. Les tarifs par défaut sont repris par chaque nouveau jour."
          description="sous le titre de la page des restaurants : où servent ces réglages"
        />
      }
    >
      {restaurants.map((restaurant) => (
        <section
          key={restaurant.slug}
          className={styles["section"]}
          aria-labelledby={`restaurant-${restaurant.slug}`}
        >
          <h2 id={`restaurant-${restaurant.slug}`} className={styles["heading"]}>
            {restaurant.name}
          </h2>
          <RestaurantForm
            restaurant={restaurant}
            onSubmit={async (input) => {
              try {
                await update.mutateAsync({ slug: restaurant.slug, ...input });
              } catch (error) {
                return adminRefusal(error);
              }
              showToast(intl.formatMessage(saved, { name: input.name }));
              return null;
            }}
          />
        </section>
      ))}
    </Page>
  );
}
