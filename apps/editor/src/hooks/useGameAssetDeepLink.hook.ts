import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { isStudioBridgeEnabled } from '@/config/env'
import { planGameAssetDeepLink, withoutGameAssetDeepLink } from '@/services/game-asset-link.service'
import { GAME_ASSET_DEEP_LINK_PARAM } from '@/constants/routes'
import type { GameAssetRef } from '@/build/types/studio-assets.types'

/**
 * `/sprites?gameAsset=character/hero@2` (and `/sounds?...`): hands the piece to this editor's opener. Does nothing
 * unless the studio bridge is on, handles each value once, then removes the param (replace). The existing
 * `?asset=` flow is a separate hook and keeps its param. The opener decides what to show while it works.
 */
export function useGameAssetDeepLink(open: (ref: GameAssetRef) => Promise<void>): void {
  const [searchParams, setSearchParams] = useSearchParams()
  const raw = searchParams.get(GAME_ASSET_DEEP_LINK_PARAM)
  const handledKeyRef = useRef<string | null>(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const plan = planGameAssetDeepLink({ raw, handledKey: handledKeyRef.current, enabled: isStudioBridgeEnabled() })
    if (plan.kind === 'ignore') return
    const removeParam = () => {
      if (mountedRef.current) setSearchParams(withoutGameAssetDeepLink, { replace: true })
    }
    if (plan.kind === 'discard') {
      removeParam()
      return
    }
    handledKeyRef.current = plan.key
    open(plan.ref)
      .catch((error) => console.error('Failed to open the deep-linked game piece', error))
      .finally(removeParam)
  }, [raw, open, setSearchParams])
}
