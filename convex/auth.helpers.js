// Test helpers of Convex Auth, re-exported with the types of `auth.helpers.d.ts`. The library ships them as
// TypeScript sources that do not pass this project's compiler options; going through a JavaScript file keeps `tsc`
// out of them.
export {
  registerEmail,
  registerResendStub,
  sentEmails,
} from "@convex-dev/auth/components/email/test";
export { registerPassword } from "@convex-dev/auth/components/password/test";
export { registerCore, sessionIdentity } from "@convex-dev/auth/test";
