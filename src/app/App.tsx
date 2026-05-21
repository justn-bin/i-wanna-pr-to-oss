import { useQuery, useQueryClient, useQueries } from '@tanstack/react-query'
import { RefreshCw, Trash2 } from 'lucide-react'
import { IssueFilters } from '../features/filters/IssueFilters'
import { IssueCard } from '../features/issues/IssueCard'
import { RepositoryForm } from '../features/repositories/RepositoryForm'
import { fetchAuthSession, logout } from '../lib/auth/client'
import { fetchRepositoryIssues } from '../lib/github/client'
import { filterAndRankIssues } from '../lib/ranking/rank-issues'
import { defaultFilters, removeRepository, resetLocalState, setFilters, setSort, toggleIssueId, upsertRepository } from '../lib/storage/local-state'
import type { Repository } from '../types/domain'
import { useLocalState } from './use-local-state'

export function App() {
  const [state, setState] = useLocalState()
  const queryClient = useQueryClient()
  const authQuery = useQuery({ queryKey: ['auth-session'], queryFn: fetchAuthSession })
  const issueQueries = useQueries({
    queries: state.repositories.map((repository) => ({
      queryKey: ['issues', repository.fullName],
      queryFn: () => fetchRepositoryIssues(repository),
    })),
  })

  const issues = issueQueries.flatMap((query) => query.data ?? [])
  const isLoadingIssues = issueQueries.some((query) => query.isLoading)
  const issueErrors = issueQueries.flatMap((query) => (query.error instanceof Error ? [query.error.message] : []))

  const statusForQuery = (query: (typeof issueQueries)[number] | undefined) => {
    if (!query || query.isLoading) {
      return { tone: 'loading', text: 'Loading issues…' }
    }

    if (query.error instanceof Error) {
      return { tone: 'error', text: query.error.message }
    }

    const issueCount = query.data?.length ?? 0
    const label = issueCount === 1 ? 'issue candidate' : 'issue candidates'
    return { tone: 'success', text: `${issueCount.toLocaleString()} ${label}` }
  }

  const repositoryIssueStatus = state.repositories.map((repository, index) => ({
    repository,
    status: statusForQuery(issueQueries[index]),
  }))
  const rankedIssues = filterAndRankIssues(issues, state.filters, state.sort, state.hiddenIssueIds)
  const savedIssues = issues.filter((issue) => state.savedIssueIds.includes(issue.id))
  const savedRankedIssues = filterAndRankIssues(savedIssues, { ...defaultFilters, text: '' }, 'radar', [])

  function addRepository(repository: Repository) {
    setState((current) => upsertRepository(current, repository))
  }

  function deleteRepository(fullName: string) {
    setState((current) => removeRepository(current, fullName))
  }

  function toggleSave(issueId: number) {
    setState((current) => ({ ...current, savedIssueIds: toggleIssueId(current.savedIssueIds, issueId) }))
  }

  function hideIssue(issueId: number) {
    setState((current) => ({
      ...current,
      hiddenIssueIds: current.hiddenIssueIds.includes(issueId) ? current.hiddenIssueIds : [...current.hiddenIssueIds, issueId],
    }))
  }

  function resetHiddenIssues() {
    setState((current) => ({ ...current, hiddenIssueIds: [] }))
  }

  async function signOut() {
    await logout()
    await queryClient.invalidateQueries({ queryKey: ['auth-session'] })
  }

  function resetAll() {
    resetLocalState()
    window.location.reload()
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="eyebrow">OSS contribution radar</div>
        <h1>Stop wandering GitHub. Find something you can actually PR to.</h1>
        <p>
          Register public repositories, surface beginner-friendly issues, hide the noise, and keep the promising leads on your local radar.
        </p>
        <div className="auth-strip" aria-label="GitHub authentication">
          {authQuery.data?.authenticated ? (
            <>
              <a href={authQuery.data.user.htmlUrl} target="_blank" rel="noreferrer">
                Signed in as {authQuery.data.user.login}
              </a>
              <button type="button" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <a className="auth-button" href="/api/auth/github/start">Sign in with GitHub</a>
          )}
        </div>
        <div className="hero-stats" aria-label="Radar summary">
          <Stat label="Repos" value={state.repositories.length.toString()} />
          <Stat label="Issues" value={issues.length.toString()} />
          <Stat label="Saved" value={state.savedIssueIds.length.toString()} />
          <Stat label="Hidden" value={state.hiddenIssueIds.length.toString()} />
        </div>
      </section>

      <section className="control-grid">
        <div className="panel repo-panel">
          <RepositoryForm repositories={state.repositories} onAdd={addRepository} />
          <div className="repo-list" aria-label="Registered repositories">
            {state.repositories.length === 0 ? (
              <p className="empty-copy">No repos yet. Add one like `microsoft/typescript` and let the radar start sweating.</p>
            ) : (
              repositoryIssueStatus.map(({ repository, status }) => (
                <div className="repo-pill" key={repository.fullName}>
                  <div>
                    <strong>{repository.fullName}</strong>
                    <span>{repository.language ?? 'Unknown'} · {repository.stars.toLocaleString()} stars</span>
                    <span className={`repo-status repo-status--${status.tone}`}>{status.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteRepository(repository.fullName)}
                    aria-label={`Remove ${repository.fullName}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel saved-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Saved</p>
              <h2>Stuff you might actually touch</h2>
            </div>
            <button type="button" onClick={resetHiddenIssues} disabled={state.hiddenIssueIds.length === 0}>
              Unhide all
            </button>
          </div>
          {savedRankedIssues.length === 0 ? (
            <p className="empty-copy">Saved issues will appear here. Future you wants fewer tabs.</p>
          ) : (
            <ul className="saved-list">
              {savedRankedIssues.map((issue) => (
                <li key={issue.id}>
                  <a href={issue.htmlUrl} target="_blank" rel="noreferrer">{issue.repoFullName}#{issue.number}</a>
                  <span>{issue.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="radar-section">
        <div className="radar-heading">
          <div>
            <p className="eyebrow">Contribution opportunities</p>
            <h2>Recommended issues</h2>
          </div>
          <button type="button" onClick={resetAll} className="ghost-button">
            <RefreshCw size={16} /> Reset local data
          </button>
        </div>

        <IssueFilters
          filters={state.filters}
          sort={state.sort}
          repositories={state.repositories}
          issues={filterAndRankIssues(issues, defaultFilters, 'radar', [])}
          onFilterChange={(filters) => setState((current) => setFilters(current, filters))}
          onSortChange={(sort) => setState((current) => setSort(current, sort))}
        />

        {issueErrors.length > 0 ? (
          <div className="error-stack" role="alert">
            {Array.from(new Set(issueErrors)).map((error) => <p key={error}>{error}</p>)}
          </div>
        ) : null}

        {state.repositories.length === 0 ? <EmptyRadar /> : null}
        {state.repositories.length > 0 && isLoadingIssues ? <p className="loading-copy">Fetching issue chaos from GitHub...</p> : null}
        {state.repositories.length > 0 && !isLoadingIssues && rankedIssues.length === 0 ? (
          <p className="empty-copy">No matching issues. Loosen a filter or add another repo.</p>
        ) : null}

        <div className="issue-grid" aria-label="Issue radar results">
          {rankedIssues.map((issue) => (
            <IssueCard
              key={issue.id}
              issue={issue}
              saved={state.savedIssueIds.includes(issue.id)}
              onToggleSave={toggleSave}
              onHide={hideIssue}
            />
          ))}
        </div>
      </section>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

function EmptyRadar() {
  return (
    <div className="empty-radar">
      <h2>Your contribution radar is blank.</h2>
      <p>Add a repository to scan for issues with beginner-friendly labels, recent activity, and low discussion noise.</p>
    </div>
  )
}
