import type { Issue, Repository } from '../types/domain'

export function createRepository(overrides: Partial<Repository> = {}): Repository {
  return {
    id: 1,
    owner: 'acme',
    name: 'radar',
    fullName: 'acme/radar',
    htmlUrl: 'https://github.com/acme/radar',
    description: 'Test repository',
    language: 'TypeScript',
    stars: 42,
    archived: false,
    registeredAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

export function createIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 10,
    repoFullName: 'acme/radar',
    number: 7,
    title: 'Make onboarding less cursed',
    htmlUrl: 'https://github.com/acme/radar/issues/7',
    labels: ['good first issue', 'help wanted'],
    authorLogin: 'octocat',
    comments: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-05-15T00:00:00.000Z',
    bodyPreview: 'A friendly issue for new contributors.',
    language: 'TypeScript',
    assignees: 0,
    locked: false,
    isPullRequest: false,
    ...overrides,
  }
}
