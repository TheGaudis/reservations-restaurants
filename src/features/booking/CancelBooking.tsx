import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { defineMessage, useIntl } from "react-intl";

import { Button } from "@/ui/button/Button";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/CancelBooking.module.css";

const TEXTS = {
  booking: {
    intro: defineMessage({
      id: "booking.cancel.intro",
      defaultMessage:
        "Vous ne venez plus ? Annulez votre réservation : votre place est rendue aux autres.",
      description:
        "phrase au bas de sa réservation, au-dessus du bouton « Annuler ma réservation », séparée du reste",
    }),
    action: defineMessage({
      id: "booking.cancel.action",
      defaultMessage: "Annuler ma réservation",
      description: "bouton d'annulation de sa réservation, sur la page du service",
    }),
    question: defineMessage({
      id: "booking.cancel.question",
      defaultMessage:
        "Votre place sera rendue aux autres. Vous pourrez réserver de nouveau tant que les réservations sont ouvertes.",
      description:
        "confirmation de l'annulation de sa réservation, au-dessus de « Oui, annuler ma réservation »",
    }),
    yes: defineMessage({
      id: "booking.cancel.yes",
      defaultMessage: "Oui, annuler ma réservation",
      description: "bouton qui confirme l'annulation de sa réservation",
    }),
    keep: defineMessage({
      id: "booking.cancel.keep",
      defaultMessage: "Garder ma réservation",
      description: "bouton qui renonce à annuler sa réservation",
    }),
  },
  order: {
    intro: defineMessage({
      id: "order.cancel.intro",
      defaultMessage:
        "Vous ne passerez pas ? Annulez votre commande : ses plats sont rendus aux autres.",
      description:
        "phrase au bas de sa commande, au-dessus du bouton « Annuler ma commande », séparée du reste",
    }),
    action: defineMessage({
      id: "order.cancel.action",
      defaultMessage: "Annuler ma commande",
      description: "bouton d'annulation de sa commande, sur la page du jour",
    }),
    question: defineMessage({
      id: "order.cancel.question",
      defaultMessage:
        "Ses plats seront rendus aux autres. Vous pourrez commander de nouveau tant que les commandes sont ouvertes.",
      description:
        "confirmation de l'annulation de sa commande, au-dessus de « Oui, annuler ma commande »",
    }),
    yes: defineMessage({
      id: "order.cancel.yes",
      defaultMessage: "Oui, annuler ma commande",
      description: "bouton qui confirme l'annulation de sa commande",
    }),
    keep: defineMessage({
      id: "order.cancel.keep",
      defaultMessage: "Garder ma commande",
      description: "bouton qui renonce à annuler sa commande",
    }),
  },
} as const;

interface CancelBookingProps {
  what: keyof typeof TEXTS;
  busy: boolean;
  onConfirm: () => void;
}

/**
 * At the foot of the account's booking or order, under a rule: a sentence that says what cancelling does and the
 * button; then, without a timer, what happens and the choice to confirm or to keep it. Both steps share one grid
 * cell, the hidden one keeping its room, so that arming moves nothing on the page.
 */
export function CancelBooking({ what, busy, onConfirm }: CancelBookingProps) {
  const intl = useIntl();
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const texts = TEXTS[what];
  const confirming = asking || busy;
  return (
    <div className={styles["zone"]}>
      <div className={styles["step"]} data-hidden={confirming || undefined} inert={confirming}>
        <p className={styles["text"]}>{intl.formatMessage(texts.intro)}</p>
        <Actions>
          <Button
            ref={action}
            variant="danger"
            onClick={() => {
              flushSync(() => {
                setAsking(true);
              });
              question.current?.focus({ preventScroll: true });
            }}
          >
            {intl.formatMessage(texts.action)}
          </Button>
        </Actions>
      </div>
      <div className={styles["step"]} data-hidden={!confirming || undefined} inert={!confirming}>
        <p ref={question} tabIndex={-1} className={styles["question"]}>
          {intl.formatMessage(texts.question)}
        </p>
        <Actions>
          <Button variant="danger" busy={busy} onClick={onConfirm}>
            {intl.formatMessage(texts.yes)}
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              flushSync(() => {
                setAsking(false);
              });
              action.current?.focus({ preventScroll: true });
            }}
          >
            {intl.formatMessage(texts.keep)}
          </Button>
        </Actions>
      </div>
    </div>
  );
}
