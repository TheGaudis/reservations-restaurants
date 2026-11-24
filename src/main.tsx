import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { connectClients } from "@/clients";
import { AuthSession } from "@/features/session/AuthSession";
import { createAppRouter } from "@/router";

const container = document.getElementById("root");
if (container === null) throw new Error("index.html has no #root");

// Written to .env.local by `pnpm dev:backend`; a repository variable in CI.
const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (convexUrl === undefined) throw new Error("VITE_CONVEX_URL is not set: run `pnpm dev:backend`");

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={createAppRouter(connectClients(convexUrl), AuthSession)} />
  </StrictMode>,
);
