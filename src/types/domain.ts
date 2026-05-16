export interface Repository {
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

export interface Issue {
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
  assignees: number
  locked: boolean
  isPullRequest: boolean
}

export interface IssueFilters {
  language: string
  label: string
  repo: string
  activity: 'all' | 'week' | 'month'
  text: string
}

export type IssueSortMode = 'radar' | 'recent' | 'comments'

export interface LocalAppState {
  schemaVersion: number
  repositories: Repository[]
  savedIssueIds: number[]
  hiddenIssueIds: number[]
  filters: IssueFilters
  sort: IssueSortMode
}

export interface RankedIssue extends Issue {
  score: number
  scoreReasons: string[]
}
