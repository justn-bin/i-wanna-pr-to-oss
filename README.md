# i-wanna-pr-to-oss

A lightweight OSS contribution radar for people who want to stop wandering GitHub and find issues they can actually open a PR to.

## What It Does

- Registers public GitHub repositories by `owner/repo` or GitHub URL.
- Fetches up to three pages of open public issues per registered repo, following GitHub REST pagination (`Link` header) while staying gentle on unauthenticated rate limits.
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
bun run dev
```

Open the local Vite URL, add a repo like `microsoft/typescript`, then use the radar list to save, hide, filter, or open issues.

## Verification

```sh
bun run test
bun run lint
bun run build
bun run e2e
```

## GitHub API Limits

v0.1 calls the public GitHub REST API directly from the browser without login, including paginated issue reads via response `Link` headers. It caps issue fetching at three pages per repo so the app stays lightweight and avoids burning unauthenticated rate limits too aggressively. If API limits become a real product constraint, the next step is a small backend or Next.js migration for protected tokens and server-side caching.

## Scope

This MVP is read-only and local-first. It does not create PRs, write to GitHub, solve issues with AI, sync accounts, or support private repositories.
