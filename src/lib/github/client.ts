import type { Issue, Repository } from '../../types/domain'
import { githubIssuesSchema, githubRepoSchema, mapIssue, mapRepository } from '../schemas/github'

const githubBaseUrl = 'https://api.github.com'

export class GitHubApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
  }
}

export async function validateRepository(owner: string, name: string): Promise<Repository> {
  const response = await request(`${githubBaseUrl}/repos/${owner}/${name}`)
  const parsed = githubRepoSchema.parse(response)
  return mapRepository(parsed)
}

export async function fetchRepositoryIssues(repository: Repository): Promise<Issue[]> {
  const url = new URL(`${githubBaseUrl}/repos/${repository.owner}/${repository.name}/issues`)
  url.searchParams.set('state', 'open')
  url.searchParams.set('assignee', 'none')
  url.searchParams.set('sort', 'updated')
  url.searchParams.set('direction', 'desc')
  url.searchParams.set('per_page', '100')

  const response = await request(url.toString())
  return githubIssuesSchema
    .parse(response)
    .map((issue) => mapIssue(issue, repository))
    .filter((issue) => !issue.isPullRequest)
}

async function request(url: string): Promise<unknown> {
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

  return response.json()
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
