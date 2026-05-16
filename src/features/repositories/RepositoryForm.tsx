import { FormEvent, useState } from 'react'
import { GitHubApiError, validateRepository } from '../../lib/github/client'
import { parseRepoInput } from '../../lib/repo-parser'
import type { Repository } from '../../types/domain'

interface RepositoryFormProps {
  repositories: Repository[]
  onAdd: (repository: Repository) => void
}

export function RepositoryForm({ repositories, onAdd }: RepositoryFormProps) {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const slug = parseRepoInput(input)
      if (repositories.some((repo) => repo.fullName === slug.fullName)) {
        throw new Error('That repo is already on your radar.')
      }

      const repository = await validateRepository(slug.owner, slug.name)
      onAdd(repository)
      setInput('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add that repository.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="repo-form" onSubmit={handleSubmit} aria-label="Register repository">
      <label htmlFor="repo-input">Add a repo</label>
      <div className="repo-form-row">
        <input
          id="repo-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="zed-industries/zed"
          aria-describedby={error ? 'repo-error' : undefined}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Checking...' : 'Track repo'}
        </button>
      </div>
      {error ? (
        <p id="repo-error" className="form-error" role="alert">
          {errorForDisplay(error)}
        </p>
      ) : null}
    </form>
  )
}

function errorForDisplay(error: string) {
  if (error === new GitHubApiError('Repository not found.', 404).message) {
    return 'Repository not found.'
  }

  return error
}
