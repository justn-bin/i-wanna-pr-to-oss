# i-wanna-pr-to-oss

A lightweight OSS contribution radar for people who want to stop wandering GitHub and find issues they can actually open a PR to.

## What It Does

- Registers public GitHub repositories by `owner/repo` or GitHub URL.
- Supports GitHub OAuth sign-in through a small Bun API server that keeps access tokens out of the browser.
- Fetches up to three pages of open public issues per registered repo through the API proxy, following GitHub REST pagination (`Link` header) while staying gentle on rate limits.
- Filters out pull requests returned by GitHub issue endpoints.
- Ranks issues with contribution-friendly signals like `good first issue`, `help wanted`, recent activity, no assignee, and low comments.
- Filters by language, label, repo, recent activity, and search text.
- Saves and hides issues locally with `localStorage`.
- Shows repo-level fetch feedback in the registered repo list (loading, fetched issue candidate count, or repo-specific fetch error).
- Opens the original issue on GitHub.

## Stack

- Vite
- React
- TypeScript
- TailwindCSS
- TanStack Query
- zod
- Vitest
- React Testing Library
- MSW
- Playwright

## Getting Started

```sh
bun install
bun run dev:api
bun run dev
```

Open the local Vite URL, add a repo like `microsoft/typescript`, then use the radar list to save, hide, filter, or open issues. GitHub sign-in is optional for local development unless you configure OAuth credentials.

For GitHub OAuth, create an OAuth App and set these environment variables before running `bun run dev:api`:

```sh
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_OAUTH_REDIRECT_URI=http://127.0.0.1:8787/api/auth/github/callback
APP_URL=http://127.0.0.1:5173
```

## Verification

```sh
bun run test
bun run lint
bun run build
bun run e2e
```

## GitHub API Limits

v0.1 routes only public GitHub repository metadata and issue reads through the local Bun API server. Signed-in users use an httpOnly session cookie, and the proxy never forwards OAuth bearer tokens to GitHub. Issue fetching is capped at three pages per repo so the app stays lightweight and avoids burning rate limits too aggressively.

## Scope

This MVP is read-only and local-first. It does not create PRs, write to GitHub, solve issues with AI, sync saved state across accounts, or support private repositories.
