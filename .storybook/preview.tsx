import addonA11y from "@storybook/addon-a11y";
import { definePreview } from "@storybook/react-vite";
import { QueryClient } from "@tanstack/react-query";

import { TestProviders } from "@/test/providers";
import type { Accent } from "@/test/providers";

import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/print.css";

function accentOf(value: unknown): Accent | undefined {
  return value === "r1" || value === "r2" ? value : undefined;
}

function queryClientOf(value: unknown): QueryClient {
  if (value instanceof QueryClient) return value;
  throw new TypeError("The loader of .storybook/preview.tsx created no QueryClient.");
}

export default definePreview({
  addons: [addonA11y()],
  // Every story is a test of the `storybook` Vitest project: an axe violation fails it.
  parameters: { a11y: { test: "error" } },
  globalTypes: {
    accent: {
      description: "Accent du restaurant",
      toolbar: {
        title: "Accent",
        dynamicTitle: true,
        items: [
          { value: "none", title: "Bleu" },
          { value: "r1", title: "R1 (vert)" },
          { value: "r2", title: "R2 (magenta)" },
        ],
      },
    },
  },
  // A story sets its accent with `globals: { accent: "r1" }`.
  initialGlobals: { accent: "none" },
  // A new QueryClient per story; a play function reads it as `loaded.queryClient`.
  loaders: [() => ({ queryClient: new QueryClient() })],
  decorators: [
    (Story, { globals, loaded }) => (
      <TestProviders
        queryClient={queryClientOf(loaded["queryClient"])}
        accent={accentOf(globals["accent"])}
      >
        <Story />
      </TestProviders>
    ),
  ],
});
