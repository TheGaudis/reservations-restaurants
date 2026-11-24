<p align="center"><img src="logo.png" alt="Logo du lycée professionnel Aristide Briand" height="96"></p>

# Réservations: school restaurant bookings

Booking site for the two teaching restaurants of lycée professionnel Aristide Briand. React 19 and TanStack Router,
built by Vite and published as static files on GitHub Pages.

## Version 2 in progress

The `v2` branch replaces the Google Apps Script and Google Sheets backend with Convex, adds user accounts, and puts
both restaurants on one data model.

- [`docs/v2/design.md`](docs/v2/design.md): what is being built.
- [`docs/v2/plan.md`](docs/v2/plan.md): the steps and where the work stands.

`main` deploys version 1, tagged `v1-react`. Its README documents the Apps Script setup and the deployment:
`git show v1-react:README.md`. The site before React is tagged `v1-final`.

## Commands

Needs pnpm 12. `pnpm install` also downloads the Node version that `devEngines.runtime` in `package.json` declares.

| Command           | What it does                                                            |
| ----------------- | ----------------------------------------------------------------------- |
| `pnpm install`    | Dependencies and git hooks.                                             |
| `pnpm dev`        | Dev server.                                                             |
| `pnpm build`      | Production build into `dist/`.                                          |
| `pnpm serve`      | Serves `dist/` as GitHub Pages does, on port 4311.                      |
| `pnpm check:fast` | Message extraction, format, lint, types, `node` tests. Before a commit. |
| `pnpm check`      | The same plus every Vitest project and knip. Before a pull request.     |
| `pnpm test:e2e`   | Playwright flows.                                                       |
| `pnpm storybook`  | Component stories.                                                      |

Project rules for coding agents are in [`CLAUDE.md`](CLAUDE.md).
