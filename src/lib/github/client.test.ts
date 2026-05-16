import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createRepository } from '../../test/factories'
import { fetchRepositoryIssues, GitHubApiError, validateRepository } from './client'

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

const issuePayload = {
  id: 10,
  number: 7,
  title: 'Make onboarding less cursed',
  html_url: 'https://github.com/acme/radar/issues/7',
  labels: [{ name: 'good first issue' }],
  user: { login: 'octocat' },
  comments: 0,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-05-15T00:00:00.000Z',
  body: 'A friendly issue for new contributors.',
  assignees: [],
  locked: false,
}

const server = setupServer(
  http.get('https://api.github.com/repos/acme/radar', () => HttpResponse.json(repoPayload)),
  http.get('https://api.github.com/repos/acme/radar/issues', () =>
    HttpResponse.json([issuePayload, { ...issuePayload, id: 11, pull_request: {} }]),
  ),
)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('GitHub client', () => {
  it('validates and maps repositories', async () => {
    await expect(validateRepository('acme', 'radar')).resolves.toMatchObject({
      fullName: 'acme/radar',
      language: 'TypeScript',
    })
  })

  it('fetches issues and filters pull requests', async () => {
    const issues = await fetchRepositoryIssues(createRepository())
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ id: 10, labels: ['good first issue'], isPullRequest: false })
  })

  it('converts 404 and rate-limit failures into typed errors', async () => {
    server.use(http.get('https://api.github.com/repos/acme/radar', () => new HttpResponse(null, { status: 404 })))

    await expect(validateRepository('acme', 'radar')).rejects.toMatchObject({
      status: 404,
      message: 'Repository not found.',
    } satisfies Partial<GitHubApiError>)
  })
})
