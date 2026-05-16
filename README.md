# i-wanna-pr-to-oss

A lightweight OSS contribution radar for people who want to stop wandering GitHub and find issues they can actually open a PR to.

## What It Does

- Registers public GitHub repositories by `owner/repo` or GitHub URL.
- Fetches open public issues from registered repos.
- Filters out pull requests returned by GitHub issue endpoints.
- Ranks issues with contribution-friendly signals like `good first issue`, `help wanted`, recent activity, no assignee, and low comments.
- Filters by language, label, repo, recent activity, and search text.
- Saves and hides issues locally with `localStorage`.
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

v0.1 calls the public GitHub REST API directly from the browser without login. That keeps the app lightweight, but unauthenticated users can hit GitHub rate limits. If that becomes a real product constraint, the next step is a small backend or Next.js migration for protected tokens and server-side caching.

## Scope

This MVP is read-only and local-first. It does not create PRs, write to GitHub, solve issues with AI, sync accounts, or support private repositories.
