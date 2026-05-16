import { beforeEach, describe, expect, it } from 'vitest'
import { createRepository } from '../../test/factories'
import { defaultState, readLocalState, removeRepository, toggleIssueId, upsertRepository, writeLocalState } from './local-state'

describe('local state persistence', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('returns defaults without stored data', () => {
    expect(readLocalState()).toEqual(defaultState)
  })

  it('persists valid local state', () => {
    const repo = createRepository()
    const state = upsertRepository(defaultState, repo)
    writeLocalState({ ...state, savedIssueIds: [10], hiddenIssueIds: [20] })

    expect(readLocalState().repositories).toHaveLength(1)
    expect(readLocalState().savedIssueIds).toEqual([10])
    expect(readLocalState().hiddenIssueIds).toEqual([20])
  })

  it('falls back safely for corrupted data', () => {
    window.localStorage.setItem('iwpr.local-state.v1', '{broken')
    expect(readLocalState()).toEqual(defaultState)
  })

  it('deduplicates repos and toggles issue ids', () => {
    const repo = createRepository()
    const state = upsertRepository(upsertRepository(defaultState, repo), repo)
    expect(state.repositories).toHaveLength(1)
    expect(toggleIssueId([1], 1)).toEqual([])
    expect(toggleIssueId([], 1)).toEqual([1])
    expect(removeRepository(state, repo.fullName).repositories).toEqual([])
  })
})
