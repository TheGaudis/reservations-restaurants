import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { defineMessage, useIntl } from "react-intl";

import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { serviceQuery } from "@/features/services/services-query";
import {
  purposeOf,
  returnPlace,
  type Purpose,
  type ReturnPlace,
} from "@/features/session/sign-in-purpose";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/session/AuthForm.module.css";

const dayText = defineMessage<{
  action: "signIn" | "signUp";
  kind: Exclude<Purpose["kind"], "account" | "staff">;
  date: string;
  restaurant: string;
}>({
  id: "session.purpose.day",
  defaultMessage:
    "{action, select, signUp {Créez votre compte} other {Connectez-vous}} {kind, select, order {pour commander} bookOrOrder {pour réserver ou commander} other {pour réserver}} le {date} ({restaurant}).",
  description:
    "ligne sous le titre de la connexion ou de la création de compte, quand on vient d'un jour ; {date} : « jeudi 3 décembre 2026 », {restaurant} : son nom",
});
const accountText = defineMessage({
  id: "session.purpose.account",
  defaultMessage: "Connectez-vous pour voir votre compte.",
  description: "ligne sous le titre de la connexion, quand on vient de « Mon compte »",
});
const staffText = defineMessage({
  id: "session.purpose.staff",
  defaultMessage: "Connectez-vous pour accéder à l'espace de l'équipe.",
  description: "ligne sous le titre de la connexion, quand on vient d'une page de l'équipe",
});
const connectText = defineMessage({
  id: "session.purpose.connect",
  defaultMessage: "Connectez-vous pour répondre à l'agent IA qui demande l'accès à votre compte.",
  description:
    "ligne sous le titre de la connexion, quand on vient de la page d'autorisation d'un agent IA",
});
const PLACE_TEXTS = { account: accountText, staff: staffText, connect: connectText };

/** Loader step of the sign-in and sign-up pages: what the line above the form needs of a day. */
export async function loadPurpose(queryClient: QueryClient, target: string | undefined) {
  const place = returnPlace(target);
  if (place === null || place.kind !== "day") return;
  await Promise.all([
    queryClient.ensureQueryData(restaurantsQuery),
    queryClient.ensureQueryData(serviceQuery(place.restaurant, place.date)),
  ]);
}

interface SignInPurposeProps {
  /** The page the sign-in comes back to. */
  target: string | undefined;
  action: "signIn" | "signUp";
}

/**
 * Why one signs in, from the page one comes back to: « Connectez-vous pour réserver le … ». A sign-up says it only
 * for a day: an account, the staff area or an agent is no reason to create one. Nothing for any other page.
 */
export function SignInPurpose({ target, action }: SignInPurposeProps) {
  const intl = useIntl();
  const place = returnPlace(target);
  if (place === null) return null;
  if (place.kind === "day") return <DayPurpose place={place} action={action} />;
  if (action === "signUp") return null;
  return <p className={styles["purpose"]}>{intl.formatMessage(PLACE_TEXTS[place.kind])}</p>;
}

interface DayPurposeProps {
  place: Extract<ReturnPlace, { kind: "day" }>;
  action: SignInPurposeProps["action"];
}

function DayPurpose({ place, action }: DayPurposeProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(serviceQuery(place.restaurant, place.date));
  const purpose = purposeOf({
    place,
    restaurants,
    mode: service === null ? null : service.detail.mode,
  });
  if (purpose === null || !("restaurantName" in purpose)) return null;
  return (
    <p className={styles["purpose"]}>
      {intl.formatMessage(dayText, {
        action,
        kind: purpose.kind,
        date: formatLongDate(purpose.date),
        restaurant: purpose.restaurantName,
      })}
    </p>
  );
}
