import { ConsentRequest } from "@/features/connect/ConsentRequest";
import { account } from "@/test/accounts";
import { authRequest } from "@/test/connect";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ConsentRequest,
  args: {
    request: authRequest(),
    me: account("user"),
    deciding: null,
    failed: false,
    onDecide: () => {
      // The answer of a story goes nowhere.
    },
  },
});

/** A user asked for every scope: the staff and admin ones are shown as not available. */
export const User = meta.story();

/** Staff: only the admin scopes are not available. */
export const Staff = meta.story({ args: { me: account("staff") } });

/** An admin is asked only to read, by an agent that gives no name. */
export const ReadOnly = meta.story({
  args: {
    me: account("admin"),
    request: authRequest({
      clientName: undefined,
      scopes: [{ name: "bookings:read", description: "bookings:read" }],
    }),
  },
});

/** « Autoriser » sent. */
export const Approving = meta.story({ args: { deciding: true } });

/** The server refused the answer. */
export const Failed = meta.story({ args: { failed: true } });
