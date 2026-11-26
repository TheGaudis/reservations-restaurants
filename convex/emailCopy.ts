// Convex Auth writes its emails in English and does not let an app change them yet. Every email goes through
// `email.deliver`, which rewrites the ones it knows here. An email this file does not recognise is sent as it came.

/** The last line of every email of the site. */
export const SIGNATURE = "Les restaurants pédagogiques du lycée Aristide Briand";

interface Email {
  subject: string;
  text: string;
}

const LINK = /^https?:\/\/\S+$/mu;
const LIFETIME = /after (\d+) (minute|hour)s?/u;

/** « 10 minutes », « 1 heure », from the English sentence of the library. */
function lifetime(text: string): string | null {
  const match = LIFETIME.exec(text);
  if (match === null) return null;
  const [, count = "", unit] = match;
  const word = unit === "hour" ? "heure" : "minute";
  return `${count} ${word}${count === "1" ? "" : "s"}`;
}

function linkEmail(subject: string, intro: string, original: Email): Email {
  const link = LINK.exec(original.text)?.[0];
  const validFor = lifetime(original.text);
  if (link === undefined || validFor === null) return original;
  return {
    subject,
    text: [
      "Bonjour,",
      intro,
      link,
      `Ce lien est valable ${validFor}. Il ne fonctionne que dans le navigateur où vous avez fait la demande.`,
      "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
      SIGNATURE,
    ].join("\n\n"),
  };
}

/** The French version of an email of Convex Auth, or the email itself when it is not one this file knows. */
export function frenchEmail(email: Email): Email {
  switch (email.subject) {
    case "Validate your email address":
      return linkEmail(
        "Confirmez votre adresse e-mail",
        "Pour terminer la création de votre compte sur le site de réservation des restaurants pédagogiques, ouvrez ce lien :",
        email,
      );
    case "Reset your password":
      return linkEmail(
        "Choisissez un nouveau mot de passe",
        "Pour choisir un nouveau mot de passe sur le site de réservation des restaurants pédagogiques, ouvrez ce lien :",
        email,
      );
    case "Your password was changed":
      return {
        subject: "Votre mot de passe a été modifié",
        text: [
          "Bonjour,",
          "Le mot de passe de votre compte sur le site de réservation des restaurants pédagogiques vient d'être modifié.",
          "Si vous êtes à l'origine de ce changement, vous n'avez rien à faire. Sinon, choisissez tout de suite un nouveau mot de passe depuis la page de connexion, avec « Mot de passe oublié ».",
          SIGNATURE,
        ].join("\n\n"),
      };
    default:
      return email;
  }
}
