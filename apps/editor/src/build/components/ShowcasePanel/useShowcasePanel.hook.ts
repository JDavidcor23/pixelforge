import { useEffect, useState } from 'react'

import { useShowcase } from './useShowcase.hook'
import { useShowcasePiece } from './useShowcasePiece.hook'
import { createApprovalBarController } from '@/build/showcase/approval-bar.controller'
import { handEditHref, orderPieces, resolvePanelView, resolveShownVersion } from '@/build/showcase/showcase-view'
import { studioBridgeService } from '@/services/studio-bridge.service'

/** Which piece and which version are on screen, what they loaded, and the one approval controller of the panel. */
export function useShowcasePanel() {
  const { view, pieces, refresh } = useShowcase()
  const ordered = orderPieces(pieces)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [chosen, setChosen] = useState<{ piece: string; version: number } | null>(null)
  const [isStaleNotice, setIsStaleNotice] = useState(false)

  const piece = ordered.find((entry) => entry.piece === selectedId) ?? ordered[0] ?? null
  const chosenVersion = chosen !== null && chosen.piece === piece?.piece ? chosen.version : null
  const version = piece === null ? null : resolveShownVersion(piece, chosenVersion)
  const { state, reload } = useShowcasePiece(piece, version)

  const [controller] = useState(() =>
    createApprovalBarController({
      post: studioBridgeService.postAction,
      newActionId: () => crypto.randomUUID(),
      onStale: () => {
        // The bridge says a newer version exists: show the newest as soon as /state has it.
        setChosen(null)
        setIsStaleNotice(true)
        void refresh()
      },
    }),
  )

  const pieceId = piece?.piece ?? null
  useEffect(() => {
    controller.reset()
  }, [controller, pieceId, version])

  const selectPiece = (next: string) => {
    setSelectedId(next)
    setIsStaleNotice(false)
  }
  const selectVersion = (next: number) => {
    if (piece === null) return
    setChosen({ piece: piece.piece, version: next })
    setIsStaleNotice(false)
  }

  const sheet = state.status === 'ready' && state.data.kind === 'sheet' ? state.data.sheet : null

  return {
    panelView: resolvePanelView(view, pieces.length),
    pieces: ordered,
    piece,
    version,
    loadState: state,
    reload,
    controller,
    isStaleNotice,
    handEditHref: piece === null || version === null ? null : handEditHref(piece, version, sheet),
    selectPiece,
    selectVersion,
  }
}
