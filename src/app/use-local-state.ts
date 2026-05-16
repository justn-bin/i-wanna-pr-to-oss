import { useEffect, useState } from 'react'
import type { LocalAppState } from '../types/domain'
import { readLocalState, writeLocalState } from '../lib/storage/local-state'

export function useLocalState() {
  const [state, setState] = useState<LocalAppState>(() => readLocalState())

  useEffect(() => {
    writeLocalState(state)
  }, [state])

  return [state, setState] as const
}
