import { useContext } from 'react'

import { ShowcaseContext, type ShowcaseContextValue } from './showcase-context'

export function useShowcase(): ShowcaseContextValue {
  const value = useContext(ShowcaseContext)
  if (value === null) throw new Error('useShowcase must be used inside <ShowcaseProvider>')
  return value
}
