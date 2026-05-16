import { ExternalLink, EyeOff, Star } from 'lucide-react'
import type { RankedIssue } from '../../types/domain'

interface IssueCardProps {
  issue: RankedIssue
  saved: boolean
  onToggleSave: (issueId: number) => void
  onHide: (issueId: number) => void
}

export function IssueCard({ issue, saved, onToggleSave, onHide }: IssueCardProps) {
  return (
    <article className="issue-card" aria-label={`Issue ${issue.repoFullName}#${issue.number}`}>
      <div className="issue-card-topline">
        <span>{issue.repoFullName}</span>
        <span>{issue.language ?? 'Unknown'}</span>
      </div>
      <h3>{issue.title}</h3>
      {issue.bodyPreview ? <p>{issue.bodyPreview}</p> : null}
      <div className="label-row" aria-label="Issue labels">
        {issue.labels.map((label) => (
          <span className="issue-label" key={label}>
            {label}
          </span>
        ))}
      </div>
      <div className="issue-meta">
        <span>Updated {formatDate(issue.updatedAt)}</span>
        <span>{issue.comments} comments</span>
        <span>Score {issue.score}</span>
      </div>
      <div className="reason-row">
        {issue.scoreReasons.slice(0, 3).map((reason) => (
          <span key={reason}>because {reason}</span>
        ))}
      </div>
      <div className="issue-actions">
        <button type="button" onClick={() => onToggleSave(issue.id)} aria-pressed={saved}>
          <Star size={16} /> {saved ? 'Saved' : 'Save'}
        </button>
        <button type="button" onClick={() => onHide(issue.id)}>
          <EyeOff size={16} /> Hide
        </button>
        <a href={issue.htmlUrl} target="_blank" rel="noreferrer">
          <ExternalLink size={16} /> Open on GitHub
        </a>
      </div>
    </article>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value))
}
