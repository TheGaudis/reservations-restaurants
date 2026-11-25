import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
  type AnyRouter,
} from "@tanstack/react-router";
import { ConvexReactClient } from "convex/react";
import { createContext, use, type ReactNode } from "react";

const StorySlot = createContext<ReactNode>(null);

function Slot() {
  return use(StorySlot);
}

/**
 * A router of one route, at `/`, that renders the story: enough for `<Link>` to build its `href` and for
 * `useLocation`. A link leads nowhere; Storybook has no page to show behind it.
 */
export async function storyRouter(): Promise<AnyRouter> {
  const router = createRouter({
    routeTree: createRootRoute({ component: Slot }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  return router;
}

/** Renders `children` inside `router`, made by `storyRouter`. */
export function StoryRouter({ router, children }: { router: AnyRouter; children: ReactNode }) {
  return (
    <StorySlot value={children}>
      <RouterProvider router={router} />
    </StorySlot>
  );
}

/**
 * The Convex client of a story: no backend behind it, every mutation is refused at once (the component shows its
 * failure), and nothing connects.
 */
export class StoryConvexClient extends ConvexReactClient {
  constructor() {
    super("https://backend.invalid");
  }

  override mutation(): Promise<never> {
    return Promise.reject(new Error("Storybook has no backend."));
  }
}
