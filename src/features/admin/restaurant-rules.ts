import { defineMessage, type IntlShape } from "react-intl";

import { parsePrice, type MenuPrices } from "@/domain/pricing";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { PRICE_MAX, priceInputs, type PriceInputs } from "@/features/staff/open-day-rules";
import { formatCents } from "@/intl/amounts";

// The limits of `admin.updateRestaurant`: a value the form lets through is one the server accepts.
const NAME_MAX_LENGTH = 60;
const DESCRIPTION_MAX_LENGTH = 300;

/** What the form of a restaurant holds: the prices as typed, in euros. */
export interface RestaurantValues {
  name: string;
  description: string;
  prices: PriceInputs;
}

type RestaurantField =
  | "name"
  | "description"
  | "prices.student"
  | "prices.staff"
  | "prices.external";

/** What `admin.updateRestaurant` receives, the slug aside. */
export interface RestaurantInput {
  name: string;
  description: string;
  defaultPrices: MenuPrices;
}

export const nameRequired = defineMessage({
  id: "staff.restaurants.name.required",
  defaultMessage: "Indiquez le nom du restaurant.",
  description: "restaurant : nom laissé vide",
});
const tooLong = defineMessage<{ max: number }>({
  id: "staff.restaurants.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "restaurant : nom ou description trop long",
});
const priceInvalid = defineMessage({
  id: "staff.restaurants.price.invalid",
  defaultMessage: "Indiquez un prix en euros (ex. 4,95).",
  description: "restaurant : tarif vide ou illisible",
});
const priceTooHigh = defineMessage<{ max: string }>({
  id: "staff.restaurants.price.tooHigh",
  defaultMessage: "Indiquez un prix de {max} au plus.",
  description: "restaurant : tarif au-dessus du maximum ; {max} : « 1 000,00 € »",
});

/** The values the form of `restaurant` starts with. */
export function restaurantValues(restaurant: Restaurant): RestaurantValues {
  return {
    name: restaurant.name,
    description: restaurant.description,
    prices: priceInputs(restaurant.defaultPrices),
  };
}

function lengthMessage(intl: IntlShape, text: string, max: number): string | undefined {
  return text.trim().length > max ? intl.formatMessage(tooLong, { max }) : undefined;
}

function priceMessage(intl: IntlShape, text: string): string | undefined {
  const cents = parsePrice(text);
  if (cents === null) return intl.formatMessage(priceInvalid);
  if (cents > PRICE_MAX) return intl.formatMessage(priceTooHigh, { max: formatCents(PRICE_MAX) });
  return undefined;
}

/** The message of each field the server would refuse, or `undefined` when the restaurant can be sent. */
export function restaurantProblems(
  intl: IntlShape,
  value: RestaurantValues,
): Partial<Record<RestaurantField, string | undefined>> | undefined {
  const fields: Partial<Record<RestaurantField, string | undefined>> = {
    name:
      value.name.trim() === ""
        ? intl.formatMessage(nameRequired)
        : lengthMessage(intl, value.name, NAME_MAX_LENGTH),
    description: lengthMessage(intl, value.description, DESCRIPTION_MAX_LENGTH),
    "prices.student": priceMessage(intl, value.prices.student),
    "prices.staff": priceMessage(intl, value.prices.staff),
    "prices.external": priceMessage(intl, value.prices.external),
  };
  return Object.values(fields).every((message) => message === undefined) ? undefined : fields;
}

/** The restaurant to send, texts trimmed and prices in cents; `null` while a price cannot be read. */
export function restaurantInput(value: RestaurantValues): RestaurantInput | null {
  const student = parsePrice(value.prices.student);
  const staff = parsePrice(value.prices.staff);
  const external = parsePrice(value.prices.external);
  if (student === null || staff === null || external === null) return null;
  return {
    name: value.name.trim(),
    description: value.description.trim(),
    defaultPrices: { student, staff, external },
  };
}
