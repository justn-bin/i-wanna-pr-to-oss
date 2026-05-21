import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { App } from './App'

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

const server = setupServer(
  http.get('*/api/auth/me', () => HttpResponse.json({ authenticated: false })),
  http.get('*/api/github/repos/acme/radar', () => HttpResponse.json(repoPayload)),
  http.get('*/api/github/repos/acme/radar/issues', () => HttpResponse.json(issuePayloads)),
)

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  window.localStorage.clear()
})
afterAll(() => server.close())

describe('App', () => {
  it('adds a repo, displays issues, filters, saves, and hides', async () => {
    renderApp()
    const user = userEvent.setup()

    expect(await screen.findByRole('link', { name: /sign in with github/i })).toHaveAttribute('href', '/api/auth/github/start')

    await user.type(screen.getByLabelText(/add a repo/i), 'acme/radar')
    await user.click(screen.getByRole('button', { name: /track repo/i }))

    expect(await screen.findByText('Make onboarding less cursed')).toBeInTheDocument()
    expect(screen.getAllByText('acme/radar').length).toBeGreaterThan(0)
    expect(await within(screen.getByLabelText('Registered repositories')).findByText('2 issue candidates')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/label filter/i), 'docs')
    expect(screen.getByText('Rust docs cleanup')).toBeInTheDocument()
    expect(screen.queryByText('Make onboarding less cursed')).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/label filter/i), 'all')
    const firstIssueCard = screen.getByLabelText('Issue acme/radar#7')
    await user.click(within(firstIssueCard).getByRole('button', { name: /save/i }))
    expect(screen.getByText('Stuff you might actually touch')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'acme/radar#7' })).toBeInTheDocument()

    await user.click(within(firstIssueCard).getByRole('button', { name: /hide/i }))
    await waitFor(() => {
      expect(within(screen.getByLabelText('Issue radar results')).queryByText('Make onboarding less cursed')).not.toBeInTheDocument()
    })
  })
})

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  )
}
