import { ApprovalBar } from './ApprovalBar/ApprovalBar'
import { PieceStrip } from './PieceStrip/PieceStrip'
import { DraftStage } from './DraftStage/DraftStage'
import { ShowcaseEmptyState } from './ShowcaseEmptyState/ShowcaseEmptyState'
import { ShowcaseStaleBanner } from './ShowcaseStaleBanner/ShowcaseStaleBanner'
import { SpendCard } from './SpendCard/SpendCard'
import { useShowcasePanel } from './useShowcasePanel.hook'
import { ViewerHost } from './ViewerHost/ViewerHost'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

interface ShowcasePanelProps {
  isVisible: boolean
}

const LAYER = '@container absolute inset-0 z-10 flex flex-col bg-surface transition-opacity duration-150 ease-out-strong motion-reduce:transition-none'

/**
 * Lies over the game container. Hidden, it is only transparent, inert and out of the accessibility tree: the game
 * under it keeps its size and is never remounted (ADR 0014 D2).
 */
export function ShowcasePanel({ isVisible }: ShowcasePanelProps) {
  const panel = useShowcasePanel()
  const { piece, version } = panel

  return (
    <section
      role="region"
      aria-label={SHOWCASE_COPY.PANEL_LABEL}
      aria-hidden={!isVisible}
      inert={!isVisible}
      className={`${LAYER} ${isVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      {panel.panelView === 'ready' && panel.current !== null && panel.draft !== null ? (
        <>
          <PieceStrip pieces={panel.pieces} drafts={panel.drafts} selected={panel.current} failedPieces={panel.failedPieces} onSelect={panel.selectPiece} />
          <DraftStage entry={panel.draft} />
          {panel.spendEntry !== null && <SpendCard entry={panel.spendEntry} controller={panel.spendController} spentUsd={panel.spentUsd} />}
        </>
      ) : panel.panelView !== 'ready' || piece === null || version === null || panel.bar === null || panel.current === null ? (
        <ShowcaseEmptyState view={panel.panelView} />
      ) : (
        <>
          <PieceStrip pieces={panel.pieces} drafts={panel.drafts} selected={panel.current} failedPieces={panel.failedPieces} onSelect={panel.selectPiece} />
          {panel.isStaleNotice && <ShowcaseStaleBanner />}
          <ViewerHost
            piece={piece}
            version={version}
            state={panel.loadState}
            isVisible={isVisible}
            overlay={panel.overlay}
            onRetry={panel.reload}
          />
          {panel.spendEntry === null ? (
            <ApprovalBar
              piece={piece}
              version={version}
              view={panel.bar}
              controller={panel.controller}
              next={panel.nextPiece}
              handEditHref={panel.handEditHref}
              isLoading={panel.loadState.status === 'loading'}
              onSelectNext={panel.selectPiece}
              onSelectVersion={panel.selectVersion}
              onChangesSent={panel.rememberRequest}
            />
          ) : (
            <SpendCard entry={panel.spendEntry} controller={panel.spendController} spentUsd={panel.spentUsd} />
          )}
        </>
      )}
    </section>
  )
}
