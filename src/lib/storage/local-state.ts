import { z } from 'zod'
import type { IssueFilters, IssueSortMode, LocalAppState, Repository } from '../../types/domain'

const storageKey = 'iwpr.local-state.v1'

export const defaultFilters: IssueFilters = {
  language: 'all',
  label: 'all',
  repo: 'all',
  activity: 'all',
  text: '',
}

export const defaultState: LocalAppState = {
  schemaVersion: 1,
  repositories: [],
  savedIssueIds: [],
  hiddenIssueIds: [],
  filters: defaultFilters,
  sort: 'radar',
}

const filtersSchema = z.object({
  language: z.string(),
  label: z.string(),
  repo: z.string(),
  activity: z.enum(['all', 'week', 'month']),
  text: z.string(),
})

const repositorySchema = z.object({
  id: z.number(),
  owner: z.string(),
  name: z.string(),
  fullName: z.string(),
  htmlUrl: z.string(),
  description: z.string().nullable(),
  language: z.string().nullable(),
  stars: z.number(),
  archived: z.boolean(),
  registeredAt: z.string(),
})

const stateSchema = z.object({
  schemaVersion: z.literal(1),
  repositories: z.array(repositorySchema),
  savedIssueIds: z.array(z.number()),
  hiddenIssueIds: z.array(z.number()),
  filters: filtersSchema,
  sort: z.enum(['radar', 'recent', 'comments']),
})

export function readLocalState(storage: Storage = getStorage()): LocalAppState {
  const raw = storage.getItem(storageKey)
  if (!raw) {
    return defaultState
  }

  try {
    return stateSchema.parse(JSON.parse(raw))
  } catch {
    return defaultState
  }
}

export function writeLocalState(state: LocalAppState, storage: Storage = getStorage()) {
  storage.setItem(storageKey, JSON.stringify(state))
}

export function resetLocalState(storage: Storage = getStorage()) {
  storage.removeItem(storageKey)
}

function getStorage() {
  return window.localStorage
}

export function upsertRepository(state: LocalAppState, repository: Repository): LocalAppState {
  const existing = state.repositories.some((item) => item.fullName === repository.fullName)
  return {
    ...state,
    repositories: existing ? state.repositories : [...state.repositories, repository],
  }
}

export function removeRepository(state: LocalAppState, fullName: string): LocalAppState {
  return {
    ...state,
    repositories: state.repositories.filter((repo) => repo.fullName !== fullName),
    filters: state.filters.repo === fullName ? { ...state.filters, repo: 'all' } : state.filters,
  }
}

export function toggleIssueId(ids: number[], id: number) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
}

export function setFilters(state: LocalAppState, filters: Partial<IssueFilters>): LocalAppState {
  return { ...state, filters: { ...state.filters, ...filters } }
}

export function setSort(state: LocalAppState, sort: IssueSortMode): LocalAppState {
  return { ...state, sort }
}
