import type { Issue, IssueFilters, IssueSortMode, RankedIssue } from '../../types/domain'

const friendlyLabels = new Map([
  ['good first issue', 35],
  ['help wanted', 25],
  ['first-timers-only', 35],
  ['beginner', 25],
  ['beginner-friendly', 25],
  ['easy', 18],
  ['documentation', 16],
  ['docs', 16],
  ['bug', 10],
])

export function rankIssue(issue: Issue, now = new Date()): RankedIssue {
  let score = 50
  const scoreReasons: string[] = []
  const lowerLabels = issue.labels.map((label) => label.toLowerCase())

  for (const [label, value] of friendlyLabels) {
    if (lowerLabels.includes(label)) {
      score += value
      scoreReasons.push(label)
    }
  }

  if (issue.assignees === 0) {
    score += 10
    scoreReasons.push('unassigned')
  }

  const ageDays = daysSince(issue.updatedAt, now)
  if (ageDays <= 7) {
    score += 18
    scoreReasons.push('active this week')
  } else if (ageDays <= 30) {
    score += 8
    scoreReasons.push('active this month')
  } else if (ageDays > 120) {
    score -= 25
    scoreReasons.push('stale')
  }

  if (issue.comments === 0) {
    score += 10
    scoreReasons.push('low discussion')
  } else if (issue.comments > 10) {
    score -= 12
    scoreReasons.push('busy thread')
  }

  if (issue.locked) {
    score -= 50
    scoreReasons.push('locked')
  }

  return { ...issue, score, scoreReasons }
}

export function filterAndRankIssues(
  issues: Issue[],
  filters: IssueFilters,
  sort: IssueSortMode,
  hiddenIssueIds: number[],
  now = new Date(),
): RankedIssue[] {
  const filtered = issues
    .filter((issue) => !issue.isPullRequest)
    .filter((issue) => !hiddenIssueIds.includes(issue.id))
    .filter((issue) => filters.language === 'all' || issue.language === filters.language)
    .filter((issue) => filters.repo === 'all' || issue.repoFullName === filters.repo)
    .filter((issue) => filters.label === 'all' || issue.labels.some((label) => label.toLowerCase() === filters.label))
    .filter((issue) => matchesActivity(issue, filters.activity, now))
    .filter((issue) => {
      const text = filters.text.trim().toLowerCase()
      if (!text) {
        return true
      }

      return `${issue.title} ${issue.repoFullName} ${issue.labels.join(' ')}`.toLowerCase().includes(text)
    })
    .map((issue) => rankIssue(issue, now))

  return filtered.sort((left, right) => {
    if (sort === 'recent') {
      return Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
    }

    if (sort === 'comments') {
      return left.comments - right.comments
    }

    return right.score - left.score || Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  })
}

function matchesActivity(issue: Issue, activity: IssueFilters['activity'], now: Date) {
  if (activity === 'all') {
    return true
  }

  const maxDays = activity === 'week' ? 7 : 30
  return daysSince(issue.updatedAt, now) <= maxDays
}

function daysSince(date: string, now: Date) {
  return Math.floor((now.getTime() - Date.parse(date)) / 86_400_000)
}
