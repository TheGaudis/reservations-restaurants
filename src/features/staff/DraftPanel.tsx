import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useId } from "react";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { planningTarget } from "@/features/staff/browse";
import { editRefusalMessage, openDayRefusal } from "@/features/staff/open-day-errors";
import type { MissingPart, StaffService } from "@/features/staff/staff-service-query";
import { Button } from "@/ui/button/Button";
import { ConfirmButton } from "@/ui/button/ConfirmButton";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";

import styles from "@/features/staff/DraftPanel.module.css";

const title = defineMessage({
  id: "staff.draft.title",
  defaultMessage: "Brouillon : invisible pour les usagers",
  description: "haut de la page d'un jour encore en brouillon, côté équipe",
});
const missingIntro = defineMessage({
  id: "staff.draft.missing",
  defaultMessage: "Avant de le publier :",
  description: "page d'un brouillon côté équipe : au-dessus de la liste de ce qui manque",
});
const readyText = defineMessage({
  id: "staff.draft.ready",
  defaultMessage: "Il est prêt : une fois publié, les usagers le voient et peuvent réserver.",
  description: "page d'un brouillon côté équipe : rien ne manque pour le publier",
});
const MISSING = {
  menu: defineMessage({
    id: "staff.draft.missing.menu",
    defaultMessage: "Ajoutez le menu",
    description: "page d'un brouillon côté équipe : le menu du jour manque",
  }),
  capacity: defineMessage({
    id: "staff.draft.missing.capacity",
    defaultMessage: "Indiquez le nombre de couverts",
    description: "page d'un brouillon côté équipe : le nombre de couverts manque",
  }),
  items: defineMessage({
    id: "staff.draft.missing.items",
    defaultMessage: "Ajoutez au moins un plat",
    description: "page d'un brouillon de plats à emporter côté équipe : aucun plat",
  }),
} satisfies Record<MissingPart, unknown>;
const publishLabel = defineMessage({
  id: "staff.draft.publish",
  defaultMessage: "Publier",
  description:
    "page d'un brouillon côté équipe : bouton qui rend le jour visible et ouvert aux réservations",
});
const publishing = defineMessage({
  id: "staff.draft.publish.pending",
  defaultMessage: "Publication…",
  description: "page d'un brouillon côté équipe : bouton « Publier » pendant l'envoi",
});
const published = defineMessage({
  id: "staff.draft.publish.done",
  defaultMessage: "Jour publié : les usagers le voient.",
  description: "confirmation après la publication d'un brouillon",
});
const discardLabel = defineMessage({
  id: "staff.draft.discard",
  defaultMessage: "Supprimer le brouillon",
  description:
    "page d'un brouillon côté équipe : bouton qui supprime le brouillon, à confirmer d'un second appui",
});
const discardDetail = defineMessage({
  id: "staff.draft.discard.confirm",
  defaultMessage: "Supprimer ce brouillon et tout ce qu'il contient ?",
  description:
    "page d'un brouillon côté équipe : ce que confirme le second appui sur « Supprimer le brouillon »",
});
const discarded = defineMessage({
  id: "staff.draft.discard.done",
  defaultMessage: "Brouillon supprimé.",
  description: "confirmation après la suppression d'un brouillon",
});

interface DraftPanelProps {
  service: Pick<StaffService, "id" | "missing" | "date">;
  /** Today in Paris: where the planning stands after a discard. */
  today: IsoDate;
}

/**
 * The top of a draft's staff page: that nobody else sees it, what it still lacks, « Publier », and « Supprimer le
 * brouillon », which leads back to the planning on the date of the draft. A refusal of the server shows under the
 * buttons.
 */
export function DraftPanel({ service, today }: DraftPanelProps) {
  const intl = useIntl();
  const titleId = useId();
  const navigate = useNavigate();
  const view = useSearch({ strict: false, select: (search) => search.view }) ?? "list";
  const publish = useMutation({
    mutationFn: useConvexMutation(api.services.publish),
    onSuccess: () => {
      showToast(intl.formatMessage(published));
    },
  });
  const discard = useMutation({
    mutationFn: useConvexMutation(api.services.discardDraft),
    onSuccess: () => {
      showToast(intl.formatMessage(discarded));
      const planning = planningTarget(view, service.date, today);
      void navigate({
        to: "/staff",
        search: (previous) => ({ ...previous, ...planning.search }),
        hash: planning.hash,
      });
    },
  });
  const error = publish.error ?? discard.error;
  const ready = service.missing.length === 0;
  return (
    <section className={styles["panel"]} aria-labelledby={titleId}>
      <p id={titleId} className={styles["title"]}>
        {intl.formatMessage(title)}
      </p>
      {ready ? (
        <p className={styles["text"]}>{intl.formatMessage(readyText)}</p>
      ) : (
        <>
          <p className={styles["text"]}>{intl.formatMessage(missingIntro)}</p>
          <ul className={styles["missing"]}>
            {service.missing.map((part) => (
              <li key={part}>{intl.formatMessage(MISSING[part])}</li>
            ))}
          </ul>
        </>
      )}
      {error === null ? null : (
        <Note live="alert">{editRefusalMessage(intl, openDayRefusal(error))}</Note>
      )}
      <div className={styles["actions"]}>
        <Button
          variant="primary"
          disabled={!ready || discard.isPending}
          busy={publish.isPending}
          busyLabel={intl.formatMessage(publishing)}
          onClick={() => {
            publish.mutate({ serviceId: service.id });
          }}
        >
          {intl.formatMessage(publishLabel)}
        </Button>
        <ConfirmButton
          detail={intl.formatMessage(discardDetail)}
          showDetail
          busy={discard.isPending}
          disabled={publish.isPending}
          onConfirm={() => {
            discard.mutate({ serviceId: service.id });
          }}
        >
          {intl.formatMessage(discardLabel)}
        </ConfirmButton>
      </div>
    </section>
  );
}
