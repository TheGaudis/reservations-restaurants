import { setupEmailPassword } from "@convex-dev/auth/methods/email-password/server";
import { setupConvexAuth } from "@convex-dev/auth/server";

import { components, internal } from "./_generated/api.js";
import { env } from "./_generated/server.js";

// Sign-in with a school address and a password (Convex Auth). An account is created at sign-up and can sign in
// once its owner has opened the link sent to the address. `users.onSignIn` refuses an address outside the school
// domains.

// Address of the site, where the emailed links land. Unset, `email.deliver` refuses to send any email. Convex Auth
// wants absolute links as soon as this module loads, so a relative one would fail the first push of a new backend,
// before the variable can be set: the stand-in is absolute, on a host that cannot exist.
const SITE_URL =
  env.SITE_URL === undefined || env.SITE_URL === ""
    ? "https://site-url-unset.invalid"
    : env.SITE_URL;

const SENDER = `${env.SENDER_NAME ?? "Réservations"} <${env.SENDER_EMAIL ?? "reservations@localhost"}>`;

// `email.deliver` stands in for the Resend component's `sendEmail`: same arguments, same result. The cast is
// needed because Convex Auth types the sender as a function of that component, by its mount path; it only ever
// calls it. The annotation is needed too: without it, the type of this module's exports would be inferred through
// `internal`, which is built from those exports.
type SendEmail = typeof components.resend.lib.sendEmail;
const deliver: SendEmail = internal.email.deliver as unknown as SendEmail;

const auth = setupConvexAuth({ component: components.auth });

export const { signOut, refreshSession, isAuthenticated } = auth;

// Changing the address of an account is not offered: `startChangeEmail` and `completeChangeEmail` stay unexported.
export const {
  signUpWithEmailPassword,
  completeSignUpWithEmailPassword,
  signInWithEmailPassword,
  changePassword,
  startPasswordRecovery,
  checkPasswordRecovery,
  completePasswordRecovery,
} = setupEmailPassword(auth, {
  component: components.authEmail,
  passwordComponent: components.authPassword,
  emailSender: {
    kind: "resend",
    sendEmail: deliver,
    // Empty on a development backend: `email.deliver` then keeps the emails instead of sending them.
    apiKey: env.RESEND_API_KEY ?? "",
    from: SENDER,
  },
  urls: {
    signUp: `${SITE_URL}/sign-up/confirm`,
    recovery: `${SITE_URL}/reset-password/confirm`,
    changeEmail: `${SITE_URL}/me/email/confirm`,
  },
}).attachUserCallbacks({
  createUser: internal.users.createUser,
  onSignIn: internal.users.onSignIn,
});
