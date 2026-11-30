import { createFileRoute } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { defineMessage, useIntl } from "react-intl";

import {
  measurementRefused,
  refuseMeasurement,
  subscribeToConsent,
  telemetryStarted,
} from "@/telemetry";
import { Button } from "@/ui/button/Button";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-privacy.module.css";

export const Route = createFileRoute("/privacy")({ component: PrivacyPage });

const title = defineMessage({
  id: "privacy.title",
  defaultMessage: "Confidentialité",
  description: "titre de la page qui explique ce que le site mesure",
});

const intro = defineMessage({
  id: "privacy.intro",
  defaultMessage:
    "Pour repérer les pannes et améliorer le site, le lycée mesure son utilisation avec PostHog, un service hébergé dans l'Union européenne.",
  description: "première phrase de la page de confidentialité",
});

const measuredTitle = defineMessage({
  id: "privacy.measured.title",
  defaultMessage: "Ce qui est mesuré",
  description: "titre de la liste de ce que le site mesure, page de confidentialité",
});

const measuredPages = defineMessage({
  id: "privacy.measured.pages",
  defaultMessage: "Les pages ouvertes et les boutons utilisés, sans le texte qu'ils affichent.",
  description: "page de confidentialité : mesure d'audience",
});

const measuredErrors = defineMessage({
  id: "privacy.measured.errors",
  defaultMessage: "Les erreurs techniques, pour les corriger.",
  description: "page de confidentialité : rapports d'erreur",
});

const measuredRecording = defineMessage({
  id: "privacy.measured.recording",
  defaultMessage:
    "Un enregistrement de la visite : la mise en page et les gestes. Tous les textes et tout ce que vous saisissez sont remplacés par des astérisques avant de quitter votre appareil.",
  description: "page de confidentialité : enregistrement de session, textes masqués",
});

const measuredBookings = defineMessage({
  id: "privacy.measured.bookings",
  defaultMessage:
    "Qu'une réservation ou une commande a été faite, modifiée ou annulée, avec sa date et son nombre de places ou son montant.",
  description: "page de confidentialité : événements envoyés par le serveur",
});

const measuredAgents = defineMessage({
  id: "privacy.measured.agents",
  defaultMessage:
    "Si vous connectez un agent IA : les actions qu'il demande, sans leur contenu. Refuser sur cet appareil ne les arrête pas, déconnecter l'agent si.",
  description: "page de confidentialité : appels des agents IA connectés au compte",
});

const measuredAccount = defineMessage({
  id: "privacy.measured.account",
  defaultMessage:
    "Une fois connecté, un identifiant technique du compte et son rôle. Jamais votre nom, votre adresse ni votre classe.",
  description: "page de confidentialité : ce qui relie les mesures à un compte",
});

const supportTitle = defineMessage({
  id: "privacy.support.title",
  defaultMessage: "Signaler un problème",
  description: "titre de la partie sur le signalement d'un problème, page de confidentialité",
});

const supportText = defineMessage({
  id: "privacy.support.text",
  defaultMessage:
    "Le lien « Signaler un problème », au pied de chaque page, envoie votre message avec la page où vous étiez et l'enregistrement de la visite.",
  description: "page de confidentialité : ce que contient un signalement",
});

const refuseTitle = defineMessage({
  id: "privacy.refuse.title",
  defaultMessage: "Refuser",
  description: "titre de la partie qui permet de refuser la mesure, page de confidentialité",
});

const refuseText = defineMessage({
  id: "privacy.refuse.text",
  defaultMessage:
    "Vous pouvez refuser ces mesures sur cet appareil. Réserver et commander fonctionnent de la même façon.",
  description: "page de confidentialité : explication du refus",
});

const refusedText = defineMessage({
  id: "privacy.refuse.done",
  defaultMessage: "Plus rien n'est mesuré sur cet appareil.",
  description: "page de confidentialité : état une fois la mesure refusée",
});

const refuseAction = defineMessage({
  id: "privacy.refuse.action",
  defaultMessage: "Refuser les mesures",
  description: "bouton de la page de confidentialité",
});

const allowAction = defineMessage({
  id: "privacy.refuse.undo",
  defaultMessage: "Autoriser à nouveau",
  description: "bouton de la page de confidentialité, une fois la mesure refusée",
});

function PrivacyPage() {
  const intl = useIntl();
  return (
    <Page title={intl.formatMessage(title)}>
      <p className={styles["text"]}>{intl.formatMessage(intro)}</p>
      <section className={styles["section"]} aria-labelledby="measured-title">
        <h2 id="measured-title" className={styles["heading"]}>
          {intl.formatMessage(measuredTitle)}
        </h2>
        <ul className={styles["list"]}>
          <li>{intl.formatMessage(measuredPages)}</li>
          <li>{intl.formatMessage(measuredErrors)}</li>
          <li>{intl.formatMessage(measuredRecording)}</li>
          <li>{intl.formatMessage(measuredBookings)}</li>
          <li>{intl.formatMessage(measuredAccount)}</li>
          <li>{intl.formatMessage(measuredAgents)}</li>
        </ul>
      </section>
      <section className={styles["section"]} aria-labelledby="support-title">
        <h2 id="support-title" className={styles["heading"]}>
          {intl.formatMessage(supportTitle)}
        </h2>
        <p className={styles["text"]}>{intl.formatMessage(supportText)}</p>
      </section>
      {telemetryStarted() ? <Refusal /> : null}
    </Page>
  );
}

function Refusal() {
  const intl = useIntl();
  const refused = useSyncExternalStore(subscribeToConsent, measurementRefused);
  return (
    <section className={styles["section"]} aria-labelledby="refuse-title">
      <h2 id="refuse-title" className={styles["heading"]}>
        {intl.formatMessage(refuseTitle)}
      </h2>
      <p className={styles["text"]}>{intl.formatMessage(refused ? refusedText : refuseText)}</p>
      <div>
        <Button onClick={() => refuseMeasurement(!refused)}>
          {intl.formatMessage(refused ? allowAction : refuseAction)}
        </Button>
      </div>
    </section>
  );
}
