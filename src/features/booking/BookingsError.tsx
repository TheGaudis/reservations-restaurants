import { defineMessage, FormattedMessage } from "react-intl";

import { retryAction } from "@/intl/common-messages";
import { Button } from "@/ui/button/Button";
import { Alert } from "@/ui/feedback/Alert";

const lead = defineMessage({
  id: "booking.mine.error.lead",
  defaultMessage: "Vos réservations n'ont pas pu être chargées.",
  description:
    "message affiché quand les réservations du compte n'ont pas pu être lues (seul sur l'accueil, en gras ailleurs)",
});

/** What a page shows in place of the bookings of the account when the backend did not answer with them. */
export function BookingsError({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      live="alert"
      action={
        <Button variant="primary" onClick={onRetry}>
          <FormattedMessage {...retryAction} />
        </Button>
      }
    >
      <b>
        <FormattedMessage {...lead} />
      </b>
      <br />
      <FormattedMessage
        id="booking.mine.error.text"
        defaultMessage="Vérifiez votre connexion, puis réessayez. Si le problème continue, prévenez l'établissement."
        description="suite du message affiché quand les réservations du compte n'ont pas pu être lues"
      />
    </Alert>
  );
}

/** One line in place of the bookings on a page that does without them, such as the home page above its agenda. */
export function BookingsErrorLine({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      live="alert"
      action={
        <Button size="small" onClick={onRetry}>
          <FormattedMessage {...retryAction} />
        </Button>
      }
    >
      <FormattedMessage {...lead} />
    </Alert>
  );
}
