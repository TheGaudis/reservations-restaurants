import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { SummaryLines, type SummaryLine } from "@/features/booking/SummaryLines";
import type { Me } from "@/features/session/me";

/** Who a booking is for: the name, class and address of the account, which the booking copies. */
export function BookingIdentity({ me }: { me: Me }) {
  const lines: SummaryLine[] = [
    {
      key: "name",
      label: (
        <FormattedMessage
          id="booking.identity.name"
          defaultMessage="Nom"
          description="page de réservation : libellé du nom du compte"
        />
      ),
      value: me.name,
    },
  ];
  if (me.className !== null) {
    lines.push({
      key: "class",
      label: (
        <FormattedMessage
          id="booking.identity.class"
          defaultMessage="Classe / service"
          description="page de réservation : libellé de la classe ou du service du compte"
        />
      ),
      value: me.className,
    });
  }
  lines.push({
    key: "email",
    label: (
      <FormattedMessage
        id="booking.identity.email"
        defaultMessage="Adresse e-mail"
        description="page de réservation : libellé de l'adresse du compte"
      />
    ),
    value: me.email,
  });
  return (
    <SummaryLines
      title={
        <FormattedMessage
          id="booking.identity.title"
          defaultMessage="Réservation au nom de"
          description="page de réservation : titre du bloc qui rappelle le nom, la classe et l'adresse du compte"
        />
      }
      lines={lines}
      foot={
        <Link to="/me">
          <FormattedMessage
            id="booking.identity.edit"
            defaultMessage="Modifier mon profil"
            description="page de réservation : lien vers le profil du compte"
          />
        </Link>
      }
    />
  );
}
