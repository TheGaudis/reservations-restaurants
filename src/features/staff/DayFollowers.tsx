import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { defineMessage, useIntl } from "react-intl";

import type { Me } from "@/features/session/me";
import { followRefusalMessage } from "@/features/staff/follow-errors";
import type { StaffAccount, StaffService } from "@/features/staff/staff-service-query";
import { formatList } from "@/intl/lists";
import { Button } from "@/ui/button/Button";
import { showToast } from "@/ui/feedback/toast";

import styles from "@/features/staff/DayFollowers.module.css";

const openedBy = defineMessage<{ name: string }>({
  id: "staff.follow.openedBy",
  defaultMessage: "Ouvert par {name}",
  description: "page d'un jour côté équipe : qui a créé le jour (« Ouvert par Florian Durand »)",
});
const followedBy = defineMessage<{ names: string }>({
  id: "staff.follow.followedBy",
  defaultMessage: "Suivi par {names}",
  description:
    "page d'un jour côté équipe : les membres de l'équipe qui suivent le jour (« Suivi par Florian Durand et Zoé Petit »)",
});
const nobody = defineMessage({
  id: "staff.follow.nobody",
  defaultMessage: "Personne ne suit ce jour.",
  description: "page d'un jour côté équipe : aucun membre de l'équipe ne suit le jour",
});
const follow = defineMessage({
  id: "staff.follow.follow",
  defaultMessage: "Suivre ce jour",
  description: "page d'un jour côté équipe : bouton qui ajoute le jour à « Mes jours »",
});
const unfollow = defineMessage({
  id: "staff.follow.unfollow",
  defaultMessage: "Ne plus suivre",
  description: "page d'un jour côté équipe : bouton qui retire le jour de « Mes jours »",
});
const colleagues = defineMessage({
  id: "staff.follow.colleagues",
  defaultMessage: "Ajouter ou retirer un collègue",
  description:
    "page d'un jour côté équipe : bouton qui déplie la liste de l'équipe, pour faire suivre le jour à un collègue",
});
const noColleague = defineMessage({
  id: "staff.follow.colleagues.none",
  defaultMessage: "Aucun autre compte de l'équipe.",
  description: "liste des collègues qui peuvent suivre un jour, vide",
});
const add = defineMessage({
  id: "staff.follow.add",
  defaultMessage: "Ajouter",
  description:
    "liste des collègues d'un jour côté équipe : bouton qui fait suivre le jour au collègue",
});
const addLabel = defineMessage<{ name: string }>({
  id: "staff.follow.add.label",
  defaultMessage: "Ajouter {name} au suivi du jour",
  description:
    "nom accessible du bouton « Ajouter » d'un collègue dans la liste de suivi d'un jour",
});
const remove = defineMessage({
  id: "staff.follow.remove",
  defaultMessage: "Retirer",
  description:
    "liste des collègues d'un jour côté équipe : bouton qui retire le collègue du suivi du jour",
});
const removeLabel = defineMessage<{ name: string }>({
  id: "staff.follow.remove.label",
  defaultMessage: "Retirer {name} du suivi du jour",
  description:
    "nom accessible du bouton « Retirer » d'un collègue dans la liste de suivi d'un jour",
});

interface DayFollowersProps {
  service: Pick<StaffService, "id" | "openerName" | "followers" | "following">;
  /** The caller's account: « Suivre ce jour » adds it. */
  me: Me["id"];
  /** The staff accounts a day can be followed by, the caller's included. */
  accounts: readonly StaffAccount[];
}

/**
 * Who opened a day and who follows it, with a way to follow it oneself and to add or remove a colleague. Following
 * only says which days are « mine »: it gives no right.
 */
export function DayFollowers({ service, me, accounts }: DayFollowersProps) {
  const intl = useIntl();
  const onError = (error: Error) => {
    showToast(followRefusalMessage(intl, error), "error");
  };
  const adding = useMutation({ mutationFn: useConvexMutation(api.services.follow), onError });
  const removing = useMutation({ mutationFn: useConvexMutation(api.services.unfollow), onError });
  const busyFor = (accountId: StaffAccount["id"]) =>
    (adding.isPending && adding.variables.accountId === accountId) ||
    (removing.isPending && removing.variables.accountId === accountId);
  const toggle = (accountId: StaffAccount["id"], following: boolean) => {
    (following ? removing : adding).mutate({ serviceId: service.id, accountId });
  };
  const following = new Set(service.followers.map((follower) => follower.id));
  const others = accounts.filter((account) => account.id !== me);
  return (
    <div className={styles["followers"]}>
      {service.openerName === null ? null : (
        <p className={styles["line"]}>
          {intl.formatMessage(openedBy, { name: service.openerName })}
        </p>
      )}
      <p className={styles["line"]}>
        {service.followers.length === 0
          ? intl.formatMessage(nobody)
          : intl.formatMessage(followedBy, {
              names: formatList(service.followers.map((follower) => follower.name)),
            })}
      </p>
      <div className={styles["actions"]}>
        <Button
          size="small"
          busy={busyFor(me)}
          onClick={() => {
            toggle(me, service.following);
          }}
        >
          {intl.formatMessage(service.following ? unfollow : follow)}
        </Button>
      </div>
      <details className={styles["colleagues"]}>
        <summary className={styles["summary"]}>{intl.formatMessage(colleagues)}</summary>
        {others.length === 0 ? (
          <p className={styles["line"]}>{intl.formatMessage(noColleague)}</p>
        ) : (
          <ul className={styles["list"]}>
            {others.map((account) => {
              const follows = following.has(account.id);
              return (
                <li key={account.id} className={styles["row"]}>
                  <span className={styles["who"]}>
                    <span>{account.name}</span>
                    <span className={styles["email"]}>{account.email}</span>
                  </span>
                  <Button
                    size="small"
                    variant={follows ? "ghost" : "neutral"}
                    busy={busyFor(account.id)}
                    aria-label={intl.formatMessage(follows ? removeLabel : addLabel, {
                      name: account.name,
                    })}
                    onClick={() => {
                      toggle(account.id, follows);
                    }}
                  >
                    {intl.formatMessage(follows ? remove : add)}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </details>
    </div>
  );
}
