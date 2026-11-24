import { convexAuthProvider } from "@convex-dev/auth/server";
import type { AuthConfig } from "convex/server";

// The deployment signs the access tokens of Convex Auth with its own key: no secret to configure.
export default {
  providers: [convexAuthProvider()],
} satisfies AuthConfig;
