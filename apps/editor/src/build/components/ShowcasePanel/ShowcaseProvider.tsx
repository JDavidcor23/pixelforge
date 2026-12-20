import type { ReactNode } from 'react'

import { ShowcaseContext } from './showcase-context'
import { useShowcaseProvider } from './useShowcaseProvider.hook'

interface ShowcaseProviderProps {
  children: ReactNode
}

/** Wraps the preview column. Its children are not re-rendered by a bridge event unless they read the context. */
export function ShowcaseProvider({ children }: ShowcaseProviderProps) {
  const value = useShowcaseProvider()
  return <ShowcaseContext.Provider value={value}>{children}</ShowcaseContext.Provider>
}
