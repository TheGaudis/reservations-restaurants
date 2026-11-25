import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { formatParisDayTime } from "@/intl/dates";

const changeableUntilText = defineMessage<{ cutoff: string }>({
  id: "booking.change.until",
  defaultMessage: "Modifiable jusqu'au {cutoff}",
  description:
    "jusqu'à quand une réservation peut être modifiée ou annulée ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

interface ChangeLineProps {
  /** The account can still edit or cancel the booking: \`isChangeable\`. */
  changeable: boolean;
  /** The closing time of the service is still ahead. Staff change a booking after it too. */
  beforeCutoff: boolean;
  closesAt: number;
}

/** Until when the account's booking can change, or that it no longer can. */
export function ChangeLine({ changeable, beforeCutoff, closesAt }: ChangeLineProps) {
  const intl = useIntl();
  if (!changeable) {
    return (
      <FormattedMessage
        id="booking.change.fixed"
        defaultMessage="Ne peut plus être modifiée en ligne"
        description="réservation dont l'heure limite est passée"
      />
    );
  }
  if (beforeCutoff) {
    return intl.formatMessage(changeableUntilText, { cutoff: formatParisDayTime(closesAt) });
  }
  return (
    <FormattedMessage
      id="booking.change.staff"
      defaultMessage="Encore modifiable"
      description="réservation qu'un compte de l'équipe peut encore modifier après l'heure limite"
    />
  );
}
