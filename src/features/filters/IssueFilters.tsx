import type { IssueFilters as Filters, IssueSortMode, Repository, RankedIssue } from '../../types/domain'

interface IssueFiltersProps {
  filters: Filters
  sort: IssueSortMode
  repositories: Repository[]
  issues: RankedIssue[]
  onFilterChange: (filters: Partial<Filters>) => void
  onSortChange: (sort: IssueSortMode) => void
}

export function IssueFilters({ filters, sort, repositories, issues, onFilterChange, onSortChange }: IssueFiltersProps) {
  const languages = unique(issues.map((issue) => issue.language).filter((language): language is string => Boolean(language)))
  const labels = unique(issues.flatMap((issue) => issue.labels.map((label) => label.toLowerCase())))

  return (
    <section className="filter-panel" aria-label="Issue filters">
      <input
        value={filters.text}
        onChange={(event) => onFilterChange({ text: event.target.value })}
        placeholder="Search title, repo, labels"
        aria-label="Search issues"
      />
      <select value={filters.language} onChange={(event) => onFilterChange({ language: event.target.value })} aria-label="Language filter">
        <option value="all">All languages</option>
        {languages.map((language) => (
          <option value={language} key={language}>
            {language}
          </option>
        ))}
      </select>
      <select value={filters.label} onChange={(event) => onFilterChange({ label: event.target.value })} aria-label="Label filter">
        <option value="all">All labels</option>
        {labels.map((label) => (
          <option value={label} key={label}>
            {label}
          </option>
        ))}
      </select>
      <select value={filters.repo} onChange={(event) => onFilterChange({ repo: event.target.value })} aria-label="Repository filter">
        <option value="all">All repos</option>
        {repositories.map((repo) => (
          <option value={repo.fullName} key={repo.fullName}>
            {repo.fullName}
          </option>
        ))}
      </select>
      <select value={filters.activity} onChange={(event) => onFilterChange({ activity: event.target.value as Filters['activity'] })} aria-label="Recent activity filter">
        <option value="all">Any activity</option>
        <option value="week">Active this week</option>
        <option value="month">Active this month</option>
      </select>
      <select value={sort} onChange={(event) => onSortChange(event.target.value as IssueSortMode)} aria-label="Sort issues">
        <option value="radar">Radar score</option>
        <option value="recent">Recently updated</option>
        <option value="comments">Low comments</option>
      </select>
    </section>
  )
}

function unique(values: string[]) {
  return Array.from(new Set(values)).sort((left, right) => left.localeCompare(right))
}
