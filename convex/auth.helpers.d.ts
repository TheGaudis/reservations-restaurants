import type { TestConvex } from "convex-test";
import type { GenericSchema, SchemaDefinition } from "convex/server";

type Backend = TestConvex<SchemaDefinition<GenericSchema, boolean>>;

/** Each registers one component of Convex Auth, under the name `convex.config.ts` mounts it with. */
export function registerCore(t: Backend): void;
export function registerPassword(t: Backend): void;
export function registerEmail(t: Backend): void;
/** A Resend component that records the emails instead of sending them. */
export function registerResendStub(t: Backend): void;

export interface SentEmail {
  from: string;
  to: string[];
  subject?: string | undefined;
  html?: string | undefined;
  text?: string | undefined;
}

/** The emails recorded by the Resend stub, oldest first. `t` is a backend or a view of one (`withIdentity`…). */
export function sentEmails(t: object): Promise<SentEmail[]>;

/** The identity Convex derives from the tokens of a sign-in, for `t.withIdentity`. */
export function sessionIdentity(tokens: { accessToken: string }): { subject: string };
