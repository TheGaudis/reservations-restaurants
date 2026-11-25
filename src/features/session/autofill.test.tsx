import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import { NewPasswordForm } from "@/features/session/NewPasswordForm";
import { ProfileForm } from "@/features/session/ProfileForm";
import { ResetRequestForm } from "@/features/session/ResetRequestForm";
import { SignInForm } from "@/features/session/SignInForm";
import { SignUpForm } from "@/features/session/SignUpForm";
import { account } from "@/test/accounts";
import { renderWithProviders } from "@/test/render";
import { StoryRouter, storyRouter } from "@/test/story-router";

const answer = vi.fn().mockResolvedValue(null);

// What password managers and phone keyboards read: the kind of value, and the key that sends the form.
const FORMS: Array<[string, () => ReactNode, string, Record<string, string | null>]> = [
  [
    "sign-in",
    () => <SignInForm redirect={undefined} onSubmit={answer} />,
    "Adresse e-mail",
    { type: "email", autocomplete: "username", inputmode: "email", enterkeyhint: "next" },
  ],
  [
    "sign-in",
    () => <SignInForm redirect={undefined} onSubmit={answer} />,
    "Mot de passe",
    { type: "password", autocomplete: "current-password", inputmode: null, enterkeyhint: "go" },
  ],
  [
    "sign-up",
    () => <SignUpForm redirect={undefined} domains={[]} onSubmit={answer} />,
    "Adresse e-mail",
    { type: "email", autocomplete: "username", inputmode: "email", enterkeyhint: "next" },
  ],
  [
    "sign-up",
    () => <SignUpForm redirect={undefined} domains={[]} onSubmit={answer} />,
    "Mot de passe",
    { type: "password", autocomplete: "new-password", inputmode: null, enterkeyhint: "go" },
  ],
  [
    "password reset request",
    () => <ResetRequestForm redirect={undefined} onSubmit={answer} />,
    "Adresse e-mail",
    { type: "email", autocomplete: "username", inputmode: "email", enterkeyhint: "send" },
  ],
  [
    "new password",
    () => <NewPasswordForm onSubmit={answer} />,
    "Nouveau mot de passe",
    { type: "password", autocomplete: "new-password", inputmode: null, enterkeyhint: "go" },
  ],
  [
    "profile",
    () => <ProfileForm me={account("user")} onSubmit={answer} />,
    "Nom et prénom",
    { type: null, autocomplete: "name", inputmode: null, enterkeyhint: "done" },
  ],
];

describe("fields of the account forms", () => {
  it.each(FORMS)("%s: « %s » tells what it holds", async (_form, ui, label, expected) => {
    await renderWithProviders(<StoryRouter router={await storyRouter()}>{ui()}</StoryRouter>);
    const input = page.getByLabelText(label, { exact: true }).element();
    const attributes = Object.fromEntries(
      Object.keys(expected).map((name) => [name, input.getAttribute(name)]),
    );
    expect(attributes).toStrictEqual(expected);
  });
});
