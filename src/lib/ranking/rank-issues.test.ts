import { describe, expect, it } from 'vitest'
import { createIssue } from '../../test/factories'
import { defaultFilters } from '../storage/local-state'
import { filterAndRankIssues, rankIssue } from './rank-issues'

const now = new Date('2026-05-17T00:00:00.000Z')

describe('issue ranking', () => {
  it('boosts beginner-friendly and active issues', () => {
    const ranked = rankIssue(createIssue(), now)
    expect(ranked.score).toBeGreaterThan(100)
    expect(ranked.scoreReasons).toContain('good first issue')
    expect(ranked.scoreReasons).toContain('active this week')
  })

  it('filters hidden issues and sorts by radar score', () => {
    const best = createIssue({ id: 1, labels: ['good first issue'], comments: 0 })
    const stale = createIssue({ id: 2, labels: [], comments: 14, updatedAt: '2025-01-01T00:00:00.000Z' })
    const hidden = createIssue({ id: 3 })

    const ranked = filterAndRankIssues([stale, hidden, best], defaultFilters, 'radar', [3], now)
    expect(ranked.map((issue) => issue.id)).toEqual([1, 2])
  })

  it('applies language, label, repo, activity, and text filters', () => {
    const match = createIssue({ id: 1, title: 'Fix TypeScript docs', labels: ['docs'], language: 'TypeScript' })
    const miss = createIssue({ id: 2, title: 'Fix Rust docs', labels: ['docs'], language: 'Rust' })

    const ranked = filterAndRankIssues(
      [match, miss],
      { language: 'TypeScript', label: 'docs', repo: 'acme/radar', activity: 'week', text: 'typescript' },
      'recent',
      [],
      now,
    )

    expect(ranked.map((issue) => issue.id)).toEqual([1])
  })
})
