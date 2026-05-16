# i-wanna-pr-to-oss MVP Plan

## Decision

Build v0.1 as a lightweight Vite + React + TypeScript SPA, not Next.js.

Next.js is not wrong, but it is overkill for the first version because the MVP is read-only, public-data-only, local-first, and does not need SSR, server actions, API routes, auth, protected tokens, or scheduled backend jobs yet.

Reconsider Next.js or a small backend when the product needs OAuth, private repositories, server-side GitHub token protection, shared persistence, scheduled refresh, or backend caching.

## Product Shape

`i-wanna-pr-to-oss` is an OSS contribution radar.

The app should help users quickly answer:

```txt
What issue can I realistically open a PR for right now?
```

It is not a GitHub clone, issue tracker, analytics dashboard, or AI PR generator.

## v0.1 Scope

Include:

- Register public GitHub repositories by `owner/repo` or GitHub URL.
- Validate repositories through the GitHub API.
- Fetch open public issues from registered repositories.
- Filter out pull requests returned by GitHub issue endpoints.
- Prioritize contribution-friendly labels such as `good first issue`, `help wanted`, `beginner`, `first-timers-only`, `bug`, and `docs`.
- Show issue cards with repo, title, labels, updated date, comments, language, and GitHub link.
- Filter by language, label, repo, and recent activity.
- Save interesting issues locally.
- Hide irrelevant issues locally.
- Rank issues with transparent rule-based scoring.
- Run without login.

Exclude:

- GitHub write actions.
- AI issue solving.
- Automatic PR generation.
- Team collaboration.
- Private repositories.
- Multi-device sync.
- Analytics dashboard.

## Recommended Stack

| Area | Choice |
| --- | --- |
| Framework | Vite React SPA |
| Language | TypeScript |
| Styling | TailwindCSS |
| UI primitives | shadcn/ui, used lightly |
| Server-state/cache | TanStack Query |
| Validation | zod |
| Unit tests | Vitest |
| Component tests | React Testing Library |
| API mocks | MSW |
| E2E smoke tests | Playwright |
| Hosting | Vercel static, Netlify, or GitHub Pages |

Avoid a global state library in v0.1. TanStack Query should own fetched GitHub data. Small local hooks should own registered repos, saved issues, hidden issues, and filters.

## Repository Structure

```txt
i-wanna-pr-to-oss/
├─ src/
│  ├─ app/
│  │  ├─ App.tsx
│  │  └─ providers.tsx
│  ├─ features/
│  │  ├─ repositories/
│  │  ├─ issues/
│  │  ├─ filters/
│  │  └─ saved/
│  ├─ lib/
│  │  ├─ github/
│  │  ├─ ranking/
│  │  ├─ storage/
│  │  └─ schemas/
│  ├─ types/
│  ├─ test/
│  └─ main.tsx
├─ public/
├─ .sisyphus/plans/
└─ README.md
```

## Core User Flow

1. User opens the app.
2. Empty state explains the contribution radar idea.
3. User adds a repo as `owner/repo` or GitHub URL.
4. App validates the repo and stores it locally.
5. App fetches open issues from all registered repos.
6. App filters and ranks contribution opportunities.
7. User saves, hides, filters, or opens an issue on GitHub.

## GitHub API Plan

Use GitHub REST directly from the browser for v0.1.

| Need | Endpoint |
| --- | --- |
| Validate repo | `GET /repos/{owner}/{repo}` |
| Fetch issues | `GET /repos/{owner}/{repo}/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100` |

Rules:

- Filter out items with `pull_request` because GitHub can return PRs from issue endpoints.
- Use zod to validate GitHub responses before mapping into app models.
- Show explicit 404, 403/rate-limit, network error, and empty states.
- Keep the GitHub client thin so it can move behind an API proxy later.
- Do not use GitHub search API as the primary v0.1 path because per-repo issue fetching is simpler and more predictable.

## Data Models

### Repository

```ts
interface Repository {
  id: number
  owner: string
  name: string
  fullName: string
  htmlUrl: string
  description: string | null
  language: string | null
  stars: number
  archived: boolean
  registeredAt: string
}
```

### Issue

```ts
interface Issue {
  id: number
  repoFullName: string
  number: number
  title: string
  htmlUrl: string
  labels: string[]
  authorLogin: string
  comments: number
  createdAt: string
  updatedAt: string
  bodyPreview: string | null
  language: string | null
  isPullRequest: boolean
}
```

### Local State

```ts
interface LocalAppState {
  schemaVersion: number
  repositories: Repository[]
  savedIssueIds: number[]
  hiddenIssueIds: number[]
  filters: IssueFilters
  sort: IssueSortMode
}
```

Use GitHub issue `id` for saved/hidden keys. Display `repoFullName#number` for humans.

## Ranking Strategy

Use simple transparent scoring.

Positive signals:

- `good first issue`
- `help wanted`
- `first-timers-only`
- `beginner`
- `easy`
- `documentation`
- `bug`
- no assignee
- recently updated
- low comment count

Negative signals:

- stale update date
- many comments
- locked issue
- hidden locally

Saved issues should appear in a saved view, but should not automatically receive a higher radar score. Saving means user interest, not global opportunity quality.

## Storage Plan

Use `localStorage` for v0.1.

Reasons:

- The data is small.
- There is no login or sync.
- The app should stay low-friction.
- It is easy to debug and test.

Use zod to parse persisted state. If local data is invalid, show a safe reset path instead of crashing.

Move to IndexedDB only if v0.2 stores large issue caches or offline history.

## UX Plan

Core screens:

| Screen | Purpose |
| --- | --- |
| Empty state | Explain the product and prompt repo registration |
| Repo manager | Add, validate, remove, and list repositories |
| Radar | Ranked issue cards across registered repos |
| Saved | Show locally saved issues |
| Hidden reset | Let users recover hidden issues |

Issue card content:

- Repo name.
- Issue title.
- Labels.
- Updated time.
- Comment count.
- Language.
- Body preview.
- Save action.
- Hide action.
- Open on GitHub action.

Tone:

- Slightly chaotic.
- Slightly desperate.
- Very relatable.
- Still useful and fast.

Example copy:

```txt
Stop wandering GitHub. Find something you can actually PR to.
```

## Validation Plan

Input validation:

- Accept `owner/repo`.
- Accept GitHub repo URLs.
- Normalize casing and trailing slashes.
- Reject invalid repo names.
- De-duplicate registered repos.
- Warn on archived repositories.

Runtime validation:

- zod schema for GitHub repo response.
- zod schema for GitHub issue response.
- zod schema for local persisted state.

## Test Plan

Write tests around behavior, not implementation details.

| Area | Coverage |
| --- | --- |
| Repo parsing | `owner/repo`, GitHub URLs, invalid input, duplicates |
| Storage | register repo, save issue, hide issue, invalid local data |
| GitHub adapter | maps repo response, maps issue response, filters PRs, handles 404/403/network errors |
| Ranking | label boosts, recency boost, comment penalty, hidden exclusion |
| UI | add repo, render issues, filter issues, save/hide issue |
| E2E | mock GitHub API, add repo, see ranked issues, save/hide, open GitHub link |

Verification commands after implementation:

```sh
npm test
npm run lint
npm run build
npm run e2e
```

## Execution Slices

| Slice | Goal | Acceptance | QA Scenario |
| --- | --- | --- | --- |
| 1 | Scaffold Vite app | App runs, TypeScript works, test runner works | Tool: `npm`. Steps: run `npm test`, `npm run lint`, and `npm run build`. Expected: all exit 0 on the scaffold. |
| 2 | Add styling and UI base | Tailwind works, basic layout exists | Tool: Playwright. Steps: run the app, open `/`, inspect desktop and mobile widths. Expected: page renders with no console errors and responsive layout is usable. |
| 3 | Add repo parser and schemas | Parser and zod tests pass | Tool: Vitest. Steps: test `owner/repo`, GitHub repo URLs, invalid names, duplicate normalization, and representative API payloads. Expected: valid inputs normalize, invalid inputs fail with user-safe messages. |
| 4 | Add local storage | Repo/save/hide persistence tests pass | Tool: Vitest with jsdom. Steps: persist repos, saved issue ids, hidden issue ids, and corrupted schema data. Expected: valid data reloads and invalid data triggers safe reset behavior. |
| 5 | Add GitHub client | MSW-backed API tests pass | Tool: Vitest + MSW. Steps: mock repo validation, issue fetch, 404, 403/rate-limit, network error, and PR-looking issue payloads. Expected: mapped data is valid, PRs are filtered, errors become typed app states. |
| 6 | Add repo registration UI | User can add/remove validated repos | Tool: React Testing Library. Steps: type `owner/repo`, submit, wait for validation, remove repo. Expected: valid repo appears once, duplicate is blocked, remove updates local state. |
| 7 | Add issue radar | Registered repos show issue cards | Tool: React Testing Library + MSW. Steps: seed one registered repo and mocked issues. Expected: issue cards show repo, title, labels, updated date, comments, language, and GitHub link. |
| 8 | Add filters and ranking | Radar list responds to filters and sorting | Tool: Vitest + React Testing Library. Steps: apply language, label, repo, and recent filters to a mixed issue set. Expected: hidden issues are excluded and ranked order matches scoring rules. |
| 9 | Add save/hide flows | Saved and hidden behavior persists locally | Tool: Playwright. Steps: click save on one issue, hide another, reload. Expected: saved issue remains in saved view and hidden issue stays out of radar after reload. |
| 10 | Polish states | Empty, loading, error, rate-limit, and mobile states are usable | Tool: Playwright + MSW. Steps: test no repos, empty issue list, loading delay, 404, 403/rate-limit, and mobile viewport. Expected: each state has clear copy and no broken layout. |
| 11 | Add E2E smoke test | Main MVP flow passes with mocked API | Tool: Playwright. Steps: open app, add mocked repo, view ranked issues, filter, save, hide, reload, click GitHub link. Expected: core user journey passes deterministically. |
| 12 | Add README | Usage, limits, and roadmap are documented | Tool: manual review + `npm run build`. Steps: follow README setup commands from a clean checkout and build. Expected: documented commands work and known GitHub API limits are stated. |

## Suggested Commits

| Commit | Content |
| --- | --- |
| `chore: scaffold vite react app` | Tooling, TypeScript, Tailwind, tests |
| `feat: add repo parsing and schemas` | Domain schemas and parser |
| `feat: persist local radar state` | localStorage persistence |
| `feat: fetch public github issues` | GitHub REST adapter |
| `feat: add repository registration` | Add/remove repo UI |
| `feat: render issue radar` | Issue list and cards |
| `feat: add filters and ranking` | Contribution-first discovery logic |
| `feat: add save and hide actions` | Local issue actions |
| `test: add mvp smoke coverage` | Playwright flow |
| `docs: document mvp usage and limits` | README |

## Risks

| Risk | Mitigation |
| --- | --- |
| GitHub API rate limits | Cache with TanStack Query, show rate-limit state, keep fetch scope small |
| Weak differentiation | Rank contribution opportunities, do not just list issues |
| Stale issues | Weight recent updates and expose updated date clearly |
| Label inconsistency | Use a configurable label matcher and show why an issue was ranked |
| Local storage corruption | zod parse and safe reset |
| Scope creep | Keep v0.1 read-only, login-free, and local-only |
| Framework complexity | Start with Vite SPA, add backend only when product needs it |

## External References To Borrow From

- IssueVista: closest product shape with unassigned issue discovery, filtering, difficulty scoring, and GitHub API usage.
- debba/gh-dashboard: example of cross-repo GitHub dashboard and server-side token/cache direction if v0.2 needs it.
- GitHub Issues dashboard: official UX baseline for saved views, filters, and recent activity.
- Good-first-issue directories: useful for tone and discovery framing, but this app should focus more on ranking actionable issues than directory browsing.

## Final Recommendation

Start with Vite + React + TypeScript.

Build the smallest useful contribution radar first. If people actually use it and hit GitHub API limits, auth needs, shared persistence, or scheduled refresh needs, then introduce a backend or migrate to Next.js.
