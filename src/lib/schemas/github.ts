import { z } from 'zod'
import type { Issue, Repository } from '../../types/domain'

const githubLabelSchema = z.union([
  z.string(),
  z.object({ name: z.string().nullable() }).passthrough(),
])

export const githubRepoSchema = z.object({
  id: z.number(),
  name: z.string(),
  full_name: z.string(),
  html_url: z.string(),
  description: z.string().nullable(),
  language: z.string().nullable(),
  stargazers_count: z.number(),
  archived: z.boolean(),
})

export const githubIssueSchema = z.object({
  id: z.number(),
  number: z.number(),
  title: z.string(),
  html_url: z.string(),
  labels: z.array(githubLabelSchema),
  user: z.object({ login: z.string() }).nullable(),
  comments: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  body: z.string().nullable(),
  assignees: z.array(z.unknown()).default([]),
  locked: z.boolean().default(false),
  pull_request: z.unknown().optional(),
})

export const githubIssuesSchema = z.array(githubIssueSchema)

export type GithubRepoResponse = z.infer<typeof githubRepoSchema>
export type GithubIssueResponse = z.infer<typeof githubIssueSchema>

export function mapRepository(response: GithubRepoResponse, registeredAt = new Date().toISOString()): Repository {
  const [owner, name] = response.full_name.split('/')
  return {
    id: response.id,
    owner,
    name,
    fullName: response.full_name.toLowerCase(),
    htmlUrl: response.html_url,
    description: response.description,
    language: response.language,
    stars: response.stargazers_count,
    archived: response.archived,
    registeredAt,
  }
}

export function mapIssue(response: GithubIssueResponse, repo: Repository): Issue {
  const labels = response.labels.flatMap((label) => {
    if (typeof label === 'string') {
      return [label]
    }

    return label.name ? [label.name] : []
  })

  return {
    id: response.id,
    repoFullName: repo.fullName,
    number: response.number,
    title: response.title,
    htmlUrl: response.html_url,
    labels,
    authorLogin: response.user?.login ?? 'ghost',
    comments: response.comments,
    createdAt: response.created_at,
    updatedAt: response.updated_at,
    bodyPreview: response.body ? response.body.replace(/\s+/g, ' ').slice(0, 220) : null,
    language: repo.language,
    assignees: response.assignees.length,
    locked: response.locked,
    isPullRequest: response.pull_request !== undefined,
  }
}
