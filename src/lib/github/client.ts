import type { Issue, Repository } from '../../types/domain'
import { githubIssuesSchema, githubRepoSchema, mapIssue, mapRepository } from '../schemas/github'

const githubApiBasePath = '/api/github'
const githubIssuePageLimit = 3

export class GitHubApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
  }
}

export async function validateRepository(owner: string, name: string): Promise<Repository> {
  const response = await request(apiUrl(`/repos/${owner}/${name}`).toString())
  const parsed = githubRepoSchema.parse(response)
  return mapRepository(parsed)
}

export async function fetchRepositoryIssues(repository: Repository): Promise<Issue[]> {
  const initialUrl = apiUrl(`/repos/${repository.owner}/${repository.name}/issues`)
  initialUrl.searchParams.set('state', 'open')
  initialUrl.searchParams.set('assignee', 'none')
  initialUrl.searchParams.set('sort', 'updated')
  initialUrl.searchParams.set('direction', 'desc')
  initialUrl.searchParams.set('per_page', '100')

  const issues: Issue[] = []
  let nextPageUrl: string | null = initialUrl.toString()
  let fetchedPages = 0

  while (nextPageUrl && fetchedPages < githubIssuePageLimit) {
    const response = await requestResponse(nextPageUrl)
    const pageIssues = githubIssuesSchema.parse(await response.json())

    issues.push(
      ...pageIssues.map((issue) => mapIssue(issue, repository)).filter((issue) => !issue.isPullRequest),
    )

    fetchedPages += 1
    nextPageUrl = parseNextPageUrl(response.headers.get('link'))
  }

  return issues
}

async function request(url: string): Promise<unknown> {
  const response = await requestResponse(url)
  return response.json()
}

async function requestResponse(url: string): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
  } catch {
    throw new GitHubApiError('GitHub is unreachable right now.', 0)
  }

  if (!response.ok) {
    throw new GitHubApiError(messageForStatus(response.status), response.status)
  }

  return response
}

function apiUrl(path: string) {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  return new URL(`${githubApiBasePath}${path}`, origin)
}

function parseNextPageUrl(linkHeader: string | null): string | null {
  if (!linkHeader) {
    return null
  }

  const links = linkHeader.split(',')

  for (const link of links) {
    const match = link.trim().match(/<([^>]+)>\s*;\s*rel="([^"]+)"/)
    if (!match) {
      continue
    }

    const [, url, rel] = match
    if (rel === 'next') {
      return proxiedGitHubUrl(url)
    }
  }

  return null
}

function proxiedGitHubUrl(gitHubUrl: string) {
  const url = new URL(gitHubUrl)
  return apiUrl(url.pathname + url.search).toString()
}

function messageForStatus(status: number) {
  if (status === 403) {
    return 'GitHub rate limit hit. Wait a bit, then try again.'
  }

  if (status === 404) {
    return 'Repository not found.'
  }

  if (status === 422) {
    return 'GitHub rejected that request.'
  }

  return 'GitHub returned an unexpected error.'
}
