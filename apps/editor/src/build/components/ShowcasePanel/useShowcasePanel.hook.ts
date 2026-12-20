import { useEffect, useState, useSyncExternalStore } from 'react'

import { useShowcase } from './useShowcase.hook'
import { useShowcasePiece } from './useShowcasePiece.hook'
import { createApprovalBarController } from '@/build/showcase/approval-bar.controller'
import { barView, stageOverlay } from '@/build/showcase/bar-view'
import { draftPieces } from '@/build/showcase/draft-pieces'
import { entryForPiece } from '@/build/showcase/spend-state'
import { createSpendController } from '@/build/showcase/spend.controller'
import { handEditHref, orderPieces, resolvePanelView, resolveShownVersion } from '@/build/showcase/showcase-view'
import { nextPendingAfter } from '@/build/showcase/strip-model'
import { studioBridgeService } from '@/services/studio-bridge.service'

/** Which piece and which version are on screen, what they loaded, and the controllers of the panel's two answers. */
export function useShowcasePanel() {
  const { view, pieces, spend, refresh, focus, dismissHeld } = useShowcase()
  const ordered = orderPieces(pieces)
  const drafts = draftPieces(pieces, spend)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [chosen, setChosen] = useState<{ piece: string; version: number } | null>(null)
  const [isStaleNotice, setIsStaleNotice] = useState(false)
  // What he last asked for, so the old version can wear it while the studio redoes the piece.
  const [requested, setRequested] = useState<{ piece: string; note: string } | null>(null)

  // A piece the studio just proposed takes the panel: its tab and its newest version (adjusted while rendering).
  const [appliedFocus, setAppliedFocus] = useState<number | null>(null)
  if (focus !== null && focus.nonce !== appliedFocus) {
    setAppliedFocus(focus.nonce)
    setSelectedId(focus.piece)
    setChosen({ piece: focus.piece, version: focus.version })
    setIsStaleNotice(false)
  }

  // A sealed piece, or else a piece not drawn yet (it has a quote but no version); the first tab when nothing matches.
  const selectedPiece = ordered.find((entry) => entry.piece === selectedId)
  const selectedDraft = selectedPiece === undefined ? drafts.find((entry) => entry.piece === selectedId) : undefined
  const piece = selectedPiece ?? (selectedDraft === undefined ? (ordered[0] ?? null) : null)
  const draft = selectedDraft ?? (piece === null ? (drafts[0] ?? null) : null)
  const chosenVersion = chosen !== null && chosen.piece === piece?.piece ? chosen.version : null
  const version = piece === null ? null : resolveShownVersion(piece, chosenVersion)
  const { state, reload } = useShowcasePiece(piece, version)

  const showNewest = () => {
    // The bridge says a newer version exists: show the newest as soon as /state has it.
    setChosen(null)
    setIsStaleNotice(true)
    void refresh()
  }

  const [controller] = useState(() =>
    createApprovalBarController({
      post: studioBridgeService.postAction,
      newActionId: () => crypto.randomUUID(),
      onStale: showNewest,
    }),
  )
  const [spendController] = useState(() =>
    createSpendController({
      post: studioBridgeService.spend,
      newActionId: () => crypto.randomUUID(),
      onStale: showNewest,
    }),
  )

  const pieceId = piece?.piece ?? draft?.piece ?? null
  const quotedEntry = pieceId === null ? null : entryForPiece(spend, pieceId)
  const quoteHash = quotedEntry?.request?.requestHash ?? null
  const spendAnswer = useSyncExternalStore(spendController.subscribe, spendController.getState)
  // He said "Ahora no": the card goes away and the bar is back.
  const spendEntry = spendAnswer.status === 'done' && spendAnswer.decision === 'decline' ? null : quotedEntry
  // A piece not drawn yet has no card to go back to after "Ahora no": /state no longer lists its quote.
  const hasDeclinedDraft = draft !== null && spendAnswer.status === 'done' && spendAnswer.decision === 'decline'
  useEffect(() => {
    if (hasDeclinedDraft) void refresh()
  }, [hasDeclinedDraft, refresh])
  useEffect(() => {
    controller.reset()
  }, [controller, pieceId, version])
  // A new piece, or a new quote for the same one, is a new question: the old answer is forgotten.
  useEffect(() => {
    spendController.reset()
  }, [spendController, pieceId, quoteHash])

  const selectPiece = (next: string) => {
    setSelectedId(next)
    setIsStaleNotice(false)
    dismissHeld(next)
  }
  const selectVersion = (next: number) => {
    if (piece === null) return
    setChosen({ piece: piece.piece, version: next })
    setIsStaleNotice(false)
  }

  const sheet = state.status === 'ready' && state.data.kind === 'sheet' ? state.data.sheet : null
  const envelope = state.status === 'ready' && state.data.kind !== 'audio' ? state.data.envelope : null
  const isSketch = envelope?.generator?.provider === 'sketch'

  const nextPiece = pieceId === null ? null : nextPendingAfter(ordered, pieceId)
  const bar =
    piece === null || version === null
      ? null
      : barView({ piece, version, nextTitle: nextPiece?.title ?? null, isSketch, costUsd: spend.quotedUsd[piece.piece] ?? null })
  const overlay =
    bar === null
      ? null
      : stageOverlay({ barState: bar.state, spendPhase: spendEntry?.phase ?? null, note: requested?.piece === pieceId ? requested.note : null })

  return {
    panelView: resolvePanelView(view, pieces.length, drafts.length),
    pieces: ordered,
    drafts,
    draft,
    current: piece === null ? (draft === null ? null : { piece: draft.piece, title: draft.title, kind: draft.kind }) : { piece: piece.piece, title: piece.title, kind: piece.kind },
    piece,
    version,
    loadState: state,
    reload,
    controller,
    spendController,
    spendEntry,
    spentUsd: spend.spentUsd,
    failedPieces: spend.entries.filter((entry) => entry.phase === 'failed').map((entry) => entry.piece),
    bar,
    overlay,
    nextPiece,
    isStaleNotice,
    handEditHref: piece === null || version === null ? null : handEditHref(piece, version, sheet),
    selectPiece,
    selectVersion,
    rememberRequest: (note: string) => pieceId !== null && setRequested({ piece: pieceId, note }),
  }
}
