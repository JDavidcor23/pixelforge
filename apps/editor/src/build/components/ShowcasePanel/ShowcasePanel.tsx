import { ApprovalBar } from './ApprovalBar/ApprovalBar'
import { PieceTabs } from './PieceTabs/PieceTabs'
import { ShowcaseEmptyState } from './ShowcaseEmptyState/ShowcaseEmptyState'
import { ShowcaseStaleBanner } from './ShowcaseStaleBanner/ShowcaseStaleBanner'
import { useShowcasePanel } from './useShowcasePanel.hook'
import { ViewerHost } from './ViewerHost/ViewerHost'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

interface ShowcasePanelProps {
  isVisible: boolean
}

const LAYER = 'absolute inset-0 z-10 flex flex-col bg-surface transition-opacity duration-150 ease-out-strong motion-reduce:transition-none'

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
      {panel.panelView !== 'ready' || piece === null || version === null ? (
        <ShowcaseEmptyState view={panel.panelView} />
      ) : (
        <>
          <PieceTabs pieces={panel.pieces} selected={piece.piece} onSelect={panel.selectPiece} />
          {panel.isStaleNotice && <ShowcaseStaleBanner />}
          <ViewerHost
            piece={piece}
            version={version}
            state={panel.loadState}
            isVisible={isVisible}
            onRetry={panel.reload}
          />
          <ApprovalBar
            piece={piece}
            version={version}
            controller={panel.controller}
            handEditHref={panel.handEditHref}
            isLoading={panel.loadState.status === 'loading'}
            onSelectVersion={panel.selectVersion}
          />
        </>
      )}
    </section>
  )
}
