import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { parisDate } from "@/domain/paris";
import { loadMyBookings } from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import { PastBookings } from "@/features/booking/PastBookings";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { AgentConnections } from "@/features/connect/AgentConnections";
import {
  connectionsQuery,
  endpointQuery,
  loadConnections,
  type Connection,
} from "@/features/connect/connect-query";
import type { Me } from "@/features/session/me";
import { ProfileForm } from "@/features/session/ProfileForm";
import { RequireRole } from "@/features/session/RequireRole";
import { useSession } from "@/features/session/session-context";
import { record } from "@/telemetry";
import { Button } from "@/ui/button/Button";
import { Note } from "@/ui/feedback/Alert";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { showToast } from "@/ui/feedback/toast";
import { Actions } from "@/ui/layout/Actions";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-me.module.css";

// The loader fixes « today »: which bookings are past. Those to come are on the home page. `past`: how many past
// bookings the list shows, so that « Voir les plus anciennes » is a link.
export const Route = createFileRoute("/me")({
  validateSearch: v.object({
    past: v.fallback(v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))), undefined),
  }),
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await Promise.all([loadMyBookings(context.queryClient), loadConnections(context.queryClient)]);
    return { today };
  },
  component: AccountPage,
});

const revokedText = defineMessage<{ name: string }>({
  id: "me.agents.revoked",
  defaultMessage: "{name} n'a plus accès à votre compte.",
  description: "confirmation après la déconnexion d'un agent IA ; {name} : son nom",
});
const revokeFailedText = defineMessage({
  id: "me.agents.revoke.failed",
  defaultMessage: "L'agent n'a pas pu être déconnecté. Réessayez.",
  description: "page du compte : quand la déconnexion d'un agent IA échoue",
});

function AccountPage() {
  return <RequireRole atLeast="user">{(me) => <Account me={me} />}</RequireRole>;
}

function Account({ me }: { me: Me }) {
  const session = useSession();
  const { today } = Route.useLoaderData();
  const { past } = Route.useSearch();
  const { bookings, failed, retry } = useMyBookings();
  const intl = useIntl();
  const { data: connections } = useSuspenseQuery(connectionsQuery);
  const { data: endpoint } = useSuspenseQuery(endpointQuery);
  const revokeConnection = useConvexMutation(api.mcp.revokeConnection);
  // The connection, not its id, is the variable: the live list drops it before the answer arrives.
  const revoke = useMutation({
    mutationFn: (connection: Connection) => revokeConnection({ id: connection.id }),
    onSuccess: (_, connection) => {
      record("agent_disconnected", { kind: connection.kind, scopes: connection.scopes.join(" ") });
      showToast(intl.formatMessage(revokedText, { name: connection.name }));
    },
    onError: () => {
      showToast(intl.formatMessage(revokeFailedText), "error");
    },
  });
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  const navigate = Route.useNavigate();
  // To the home page: left on this page, the guard would send the visitor to sign in again.
  const signOut = useMutation({
    mutationFn: session.signOut,
    onSuccess: () => navigate({ to: "/" }),
  });
  return (
    <Page
      title={
        <FormattedMessage
          id="me.title"
          defaultMessage="Mon compte"
          description="titre de la page du profil et des réservations passées du compte"
        />
      }
    >
      <section className={styles["section"]} aria-labelledby="profile-title">
        <h2 id="profile-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.profile.title"
            defaultMessage="Profil"
            description="titre de la partie profil de la page du compte"
          />
        </h2>
        {me.name === "" || me.tier === null ? (
          <Note tone="warning">
            <FormattedMessage
              id="me.profile.incomplete"
              defaultMessage="Indiquez vos nom et prénom, et si vous êtes élève ou personnel : votre nom figurera sur vos réservations, et votre place sera comptée à votre tarif."
              description="invitation à compléter le profil d'un compte qui n'a pas encore de nom ou de tarif"
            />
          </Note>
        ) : null}
        <ProfileForm me={me} onSubmit={(profile) => updateProfile.mutateAsync(profile)} />
      </section>
      <section className={styles["section"]} aria-labelledby="past-title">
        <h2 id="past-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.past.title"
            defaultMessage="Réservations passées"
            description="titre de la partie de la page du compte qui liste ses réservations passées ou annulées"
          />
        </h2>
        <p className={styles["text"]}>
          <Link to="/" search={{ bookings: "all" }} className={styles["link"]}>
            <FormattedMessage
              id="me.bookings.upcoming.link"
              defaultMessage="Vos réservations à venir sont sur la page d'accueil"
              description="lien de la page du compte vers l'accueil, qui liste les réservations à venir"
            />
          </Link>
        </p>
        {bookings === undefined ? (
          failed ? (
            <BookingsError onRetry={retry} />
          ) : (
            <Skeleton width="60%" />
          )
        ) : (
          <PastBookings bookings={bookings} today={today} asked={past} />
        )}
      </section>
      <section id="agents" className={styles["section"]} aria-labelledby="agents-title">
        <h2 id="agents-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.agents.title"
            defaultMessage="Agents IA connectés"
            description="titre de la partie de la page du compte qui liste les agents IA (assistants) autorisés à agir pour le compte"
          />
        </h2>
        <AgentConnections
          connections={connections}
          endpoint={endpoint}
          revoking={revoke.isPending ? revoke.variables.id : null}
          onRevoke={(connection) => {
            revoke.mutate(connection);
          }}
        />
      </section>
      <section className={styles["section"]} aria-labelledby="session-title">
        <h2 id="session-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.session.title"
            defaultMessage="Connexion"
            description="titre de la partie connexion de la page du compte"
          />
        </h2>
        <p className={styles["text"]}>
          <FormattedMessage
            id="me.session.email"
            defaultMessage="Connecté avec {email}."
            description="adresse du compte connecté, sur la page du compte"
            values={{ email: me.email }}
          />
        </p>
        <Actions>
          <Button
            variant="ghost"
            busy={signOut.isPending}
            onClick={() => {
              signOut.mutate();
            }}
          >
            <FormattedMessage
              id="me.session.signOut"
              defaultMessage="Se déconnecter"
              description="bouton de déconnexion de la page du compte"
            />
          </Button>
        </Actions>
      </section>
    </Page>
  );
}
