import type { RefObject } from 'react'

interface SheetStageProps {
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  widthPx: number
  heightPx: number
  isOnBackground: boolean
  label: string
}

/** The canvas keeps its own pixel size (a whole-number scale of the art) and never stretches to the column. */
export function SheetStage({ stageRef, canvasRef, widthPx, heightPx, isOnBackground, label }: SheetStageProps) {
  return (
    <div
      ref={stageRef}
      className={`flex min-h-48 items-center justify-center overflow-auto rounded-lg border border-line p-3 ${isOnBackground ? 'bg-sunken' : 'checker-bg'}`}
    >
      <canvas ref={canvasRef} width={widthPx} height={heightPx} role="img" aria-label={label} className="image-pixelated max-w-full" />
    </div>
  )
}
