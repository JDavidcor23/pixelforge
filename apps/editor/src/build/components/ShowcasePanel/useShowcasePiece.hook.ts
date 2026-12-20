import { useEffect, useState } from 'react'

import { loadShowcasePiece } from '@/build/showcase/load-showcase-piece'
import { pieceDetailService } from '@/build/showcase/piece-detail.service'
import { studioBridgeService } from '@/services/studio-bridge.service'
import type { LoadShowcaseDeps } from '@/build/showcase/load-showcase-piece'
import type { ShowcaseLoadState } from '@/build/showcase/showcase.types'
import type { PieceSummary } from '@/types/studio-chat.types'

const DEPS: LoadShowcaseDeps = {
  fetchEnvelope: pieceDetailService.fetchEnvelope,
  fetchBlob: studioBridgeService.fetchAssetBlob,
  createObjectUrl: (blob) => URL.createObjectURL(blob),
}

/**
 * Loads what the viewer of one version draws. The bytes come through the bridge client as blobs, and the blob URL
 * is revoked when the version on screen changes or the panel goes away.
 */
export function useShowcasePiece(piece: PieceSummary | null, version: number | null) {
  const [state, setState] = useState<ShowcaseLoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const pieceId = piece?.piece ?? null
  const kind = piece?.kind ?? null
  const id = piece?.id ?? null

  useEffect(() => {
    if (pieceId === null || kind === null || id === null || version === null) return
    let isCancelled = false
    let imageUrl: string | null = null
    setState({ status: 'loading' })

    void loadShowcasePiece(DEPS, { piece: pieceId, kind, id }, version).then((result) => {
      const url = result.ok && result.data.kind === 'sheet' ? result.data.imageUrl : null
      if (isCancelled) {
        if (url !== null) URL.revokeObjectURL(url)
        return
      }
      imageUrl = url
      setState(result.ok ? { status: 'ready', data: result.data } : { status: 'error', error: result.error })
    })

    return () => {
      isCancelled = true
      if (imageUrl !== null) URL.revokeObjectURL(imageUrl)
    }
  }, [pieceId, kind, id, version, attempt])

  return { state, reload: () => setAttempt((count) => count + 1) }
}
