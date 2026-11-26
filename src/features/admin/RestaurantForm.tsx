import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import {
  adminRefusalMessage,
  restaurantRefusalField,
  type AdminRefusal,
} from "@/features/admin/admin-errors";
import {
  restaurantInput,
  restaurantProblems,
  restaurantValues,
  type RestaurantInput,
} from "@/features/admin/restaurant-rules";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/admin/RestaurantForm.module.css";

const studentPrice = defineMessage({
  id: "staff.restaurants.price.student",
  defaultMessage: "Élève",
  description: "restaurant : libellé du tarif par défaut d'un couvert pour un élève",
});
const staffPrice = defineMessage({
  id: "staff.restaurants.price.staff",
  defaultMessage: "Personnel",
  description: "restaurant : libellé du tarif par défaut d'un couvert pour un personnel du lycée",
});
const externalPrice = defineMessage({
  id: "staff.restaurants.price.external",
  defaultMessage: "Extérieur",
  description: "restaurant : libellé du tarif par défaut d'un couvert pour une personne extérieure",
});

const PRICES = [
  { name: "prices.student", label: studentPrice },
  { name: "prices.staff", label: staffPrice },
  { name: "prices.external", label: externalPrice },
] as const;

interface RestaurantFormProps {
  restaurant: Restaurant;
  /** Saves the restaurant; resolves to the refusal, or to `null` once it is saved. */
  onSubmit: (restaurant: RestaurantInput) => Promise<AdminRefusal | null>;
}

/** Name, description and default prices of a restaurant. The prices are typed in euros and sent in cents. */
export function RestaurantForm({ restaurant, onSubmit }: RestaurantFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: restaurantValues(restaurant),
    validators: {
      onDynamic: ({ value }) => {
        const fields = restaurantProblems(intl, value);
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const input = restaurantInput(value);
      if (input === null) return;
      const refusal = await onSubmit(input);
      if (refusal === null) {
        // Not dirty any more: the form follows the server again.
        formApi.reset(restaurantValues({ ...restaurant, ...input }));
        return;
      }
      const message = adminRefusalMessage(intl, refusal);
      const field = restaurantRefusalField(refusal);
      if (field === null) setFormError(formApi, message);
      else setServerErrors(formApi, { [field]: message });
    },
  });
  return (
    <Form form={form} className={styles["form"]} aria-label={restaurant.name}>
      <form.AppField name="name">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="next"
            label={
              <FormattedMessage
                id="staff.restaurants.name.label"
                defaultMessage="Nom"
                description="restaurant : libellé du nom affiché sur le site"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="description">
        {(field) => (
          <field.TextAreaField
            rows={3}
            autoComplete="off"
            label={
              <FormattedMessage
                id="staff.restaurants.description.label"
                defaultMessage="Description"
                description="restaurant : libellé de la description affichée sur l'accueil"
              />
            }
            description={
              <FormattedMessage
                id="staff.restaurants.description.help"
                defaultMessage="Une ou deux phrases, affichées sous l'agenda de l'accueil."
                description="restaurant : aide sous le champ description"
              />
            }
          />
        )}
      </form.AppField>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="staff.restaurants.prices.legend"
            defaultMessage="Tarifs par défaut d'un couvert"
            description="restaurant : titre du groupe des trois tarifs par défaut"
          />
        </legend>
        <div className={styles["prices"]}>
          {PRICES.map((price) => (
            <form.AppField key={price.name} name={price.name}>
              {(field) => (
                <field.PriceField enterKeyHint="done" label={intl.formatMessage(price.label)} />
              )}
            </form.AppField>
          ))}
        </div>
        <p className={styles["hint"]}>
          <FormattedMessage
            id="staff.restaurants.prices.help"
            defaultMessage="Ils s'appliquent aux jours ouverts après l'enregistrement. Les jours déjà ouverts gardent leurs tarifs."
            description="restaurant : note sous les tarifs par défaut"
          />
        </p>
      </fieldset>
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.restaurants.pending"
            defaultMessage="Enregistrement…"
            description="restaurant : bouton pendant l'envoi"
          />
        }
      >
        <FormattedMessage
          id="staff.restaurants.submit"
          defaultMessage="Enregistrer"
          description="restaurant : bouton d'envoi"
        />
      </form.SubmitButton>
    </Form>
  );
}
