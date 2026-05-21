import { expect, test, type Page } from '@playwright/test'

const repoPayload = {
  id: 1,
  name: 'radar',
  full_name: 'acme/radar',
  html_url: 'https://github.com/acme/radar',
  description: 'Test repository',
  language: 'TypeScript',
  stargazers_count: 42,
  archived: false,
}

const issuePayloadsPageOne = [
  {
    id: 10,
    number: 7,
    title: 'Make onboarding less cursed',
    html_url: 'https://github.com/acme/radar/issues/7',
    labels: [{ name: 'good first issue' }, { name: 'help wanted' }],
    user: { login: 'octocat' },
    comments: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: new Date().toISOString(),
    body: 'A friendly issue for new contributors.',
    assignees: [],
    locked: false,
  },
  {
    id: 11,
    number: 8,
    title: 'Rust docs cleanup',
    html_url: 'https://github.com/acme/radar/issues/8',
    labels: [{ name: 'docs' }],
    user: { login: 'octocat' },
    comments: 3,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: new Date().toISOString(),
    body: 'Documentation cleanup.',
    assignees: [],
    locked: false,
  },
]

const issuePayloadsPageTwo = [
  {
    id: 12,
    number: 9,
    title: 'Page two regression fix',
    html_url: 'https://github.com/acme/radar/issues/9',
    labels: [{ name: 'bug' }],
    user: { login: 'octocat' },
    comments: 1,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: new Date().toISOString(),
    body: 'Follow-up issue from page 2.',
    assignees: [],
    locked: false,
  },
  {
    id: 13,
    number: 10,
    title: 'PR disguised as issue',
    html_url: 'https://github.com/acme/radar/issues/10',
    labels: [{ name: 'help wanted' }],
    user: { login: 'octocat' },
    comments: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: new Date().toISOString(),
    body: 'Should be filtered out by client-side PR filter.',
    assignees: [],
    locked: false,
    pull_request: {},
  },
]

test('MVP radar flow works with mocked GitHub API', async ({ page, context }) => {
  await mockGithubRoutes(page)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Stop wandering GitHub/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Sign in with GitHub/i })).toHaveAttribute('href', '/api/auth/github/start')

  await page.getByLabel(/add a repo/i).fill('acme/radar')
  await page.getByRole('button', { name: /track repo/i }).click()

  await expect(page.getByText('Make onboarding less cursed')).toBeVisible()
  await expect(page.getByText('Rust docs cleanup')).toBeVisible()
  await expect(page.getByText('Page two regression fix')).toBeVisible()
  await expect(page.getByLabel('Registered repositories').getByText('3 issue candidates')).toBeVisible()

  await page.getByLabel(/label filter/i).selectOption('docs')
  await expect(page.getByText('Rust docs cleanup')).toBeVisible()
  await expect(page.getByText('Make onboarding less cursed')).toBeHidden()

  await page.getByLabel(/label filter/i).selectOption('all')
  await page.getByLabel('Issue acme/radar#7').getByRole('button', { name: /^Save$/ }).click()
  await expect(page.getByRole('link', { name: 'acme/radar#7' })).toBeVisible()

  await page.getByLabel('Issue acme/radar#7').getByRole('button', { name: /^Hide$/ }).click()
  await expect(page.getByLabel('Issue radar results').getByText('Make onboarding less cursed')).toBeHidden()

  const link = page.getByRole('link', { name: /Open on GitHub/i }).first()
  await expect(link).toHaveAttribute('href', /https:\/\/github\.com\/acme\/radar\/issues\/(8|9)/)

  const mobilePage = await context.newPage()
  await mobilePage.setViewportSize({ width: 390, height: 844 })
  await mockGithubRoutes(mobilePage)
  await mobilePage.goto('/')
  await expect(mobilePage.getByRole('heading', { name: /Stop wandering GitHub/i })).toBeVisible()
})

async function mockGithubRoutes(page: Page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }))
  await page.route('**/api/github/repos/acme/radar', (route) => route.fulfill({ json: repoPayload }))
  await page.route('**/api/github/repos/acme/radar/issues?*', (route) => {
    const url = new URL(route.request().url())
    if (url.searchParams.get('page') === '2') {
      return route.fulfill({ json: issuePayloadsPageTwo })
    }

    return route.fulfill({
      json: issuePayloadsPageOne,
      headers: {
        Link: '<https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=2>; rel="next", <https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=2>; rel="last"',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'Link',
      },
    })
  })
}
