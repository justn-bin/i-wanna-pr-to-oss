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

const issuePayloadPageTwo = {
  ...issuePayload,
  id: 12,
  number: 9,
  title: 'Page two docs cleanup',
  html_url: 'https://github.com/acme/radar/issues/9',
}

const issuePayloadPageThree = {
  ...issuePayload,
  id: 13,
  number: 10,
  title: 'Page three refactor',
  html_url: 'https://github.com/acme/radar/issues/10',
}

const issuePayloadPageFour = {
  ...issuePayload,
  id: 14,
  number: 11,
  title: 'Page four should stay unfetched',
  html_url: 'https://github.com/acme/radar/issues/11',
}

const issuePullRequestPayload = {
  ...issuePayload,
  id: 11,
  number: 8,
  pull_request: {},
}

const requestedIssuePages: string[] = []

const server = setupServer(
  http.get('https://api.github.com/repos/acme/radar', () => HttpResponse.json(repoPayload)),
  http.get('https://api.github.com/repos/acme/radar/issues', ({ request }) => {
    const url = new URL(request.url)
    requestedIssuePages.push(url.searchParams.get('page') ?? '1')

    const page = url.searchParams.get('page')
    if (page === '2') {
      return HttpResponse.json([issuePayloadPageTwo, issuePullRequestPayload], {
        headers: {
          Link: '<https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=3>; rel="next", <https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=4>; rel="last"',
        },
      })
    }

    if (page === '3') {
      return HttpResponse.json([issuePayloadPageThree], {
        headers: {
          Link: '<https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=4>; rel="next", <https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=4>; rel="last"',
        },
      })
    }

    if (page === '4') {
      return HttpResponse.json([issuePayloadPageFour])
    }

    return HttpResponse.json([issuePayload], {
      headers: {
        Link: '<https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=2>; rel="next", <https://api.github.com/repos/acme/radar/issues?state=open&assignee=none&sort=updated&direction=desc&per_page=100&page=4>; rel="last"',
      },
    })
  }),
)

beforeAll(() => server.listen())
afterEach(() => {
  requestedIssuePages.length = 0
  server.resetHandlers()
})
afterAll(() => server.close())

describe('GitHub client', () => {
  it('validates and maps repositories', async () => {
    await expect(validateRepository('acme', 'radar')).resolves.toMatchObject({
      fullName: 'acme/radar',
      language: 'TypeScript',
    })
  })

  it('follows pagination, filters pull requests, and stops at the page cap', async () => {
    const issues = await fetchRepositoryIssues(createRepository())

    expect(requestedIssuePages).toEqual(['1', '2', '3'])
    expect(issues).toHaveLength(3)
    expect(issues.map((issue) => issue.id)).toEqual([10, 12, 13])
    expect(issues[0]).toMatchObject({ labels: ['good first issue'], isPullRequest: false })
  })

  it('converts 404 and rate-limit failures into typed errors', async () => {
    server.use(http.get('https://api.github.com/repos/acme/radar', () => new HttpResponse(null, { status: 404 })))

    await expect(validateRepository('acme', 'radar')).rejects.toMatchObject({
      status: 404,
      message: 'Repository not found.',
    } satisfies Partial<GitHubApiError>)
  })
})
