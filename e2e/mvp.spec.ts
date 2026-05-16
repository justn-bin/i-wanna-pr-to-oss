import { expect, test } from '@playwright/test'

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

const issuePayloads = [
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

test('MVP radar flow works with mocked GitHub API', async ({ page, context }) => {
  await page.route('https://api.github.com/repos/acme/radar', (route) => route.fulfill({ json: repoPayload }))
  await page.route('https://api.github.com/repos/acme/radar/issues?*', (route) => route.fulfill({ json: issuePayloads }))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Stop wandering GitHub/i })).toBeVisible()

  await page.getByLabel(/add a repo/i).fill('acme/radar')
  await page.getByRole('button', { name: /track repo/i }).click()

  await expect(page.getByText('Make onboarding less cursed')).toBeVisible()
  await expect(page.getByText('Rust docs cleanup')).toBeVisible()

  await page.getByLabel(/label filter/i).selectOption('docs')
  await expect(page.getByText('Rust docs cleanup')).toBeVisible()
  await expect(page.getByText('Make onboarding less cursed')).toBeHidden()

  await page.getByLabel(/label filter/i).selectOption('all')
  await page.getByLabel('Issue acme/radar#7').getByRole('button', { name: /^Save$/ }).click()
  await expect(page.getByRole('link', { name: 'acme/radar#7' })).toBeVisible()

  await page.getByLabel('Issue acme/radar#7').getByRole('button', { name: /^Hide$/ }).click()
  await expect(page.getByLabel('Issue radar results').getByText('Make onboarding less cursed')).toBeHidden()

  const link = page.getByRole('link', { name: /Open on GitHub/i }).first()
  await expect(link).toHaveAttribute('href', /https:\/\/github\.com\/acme\/radar\/issues\/8/)

  const mobilePage = await context.newPage()
  await mobilePage.setViewportSize({ width: 390, height: 844 })
  await mobilePage.route('https://api.github.com/repos/acme/radar', (route) => route.fulfill({ json: repoPayload }))
  await mobilePage.route('https://api.github.com/repos/acme/radar/issues?*', (route) => route.fulfill({ json: issuePayloads }))
  await mobilePage.goto('/')
  await expect(mobilePage.getByRole('heading', { name: /Stop wandering GitHub/i })).toBeVisible()
})
