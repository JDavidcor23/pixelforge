import { COIN_COUNTER } from '@/constants/build-runtime'

export interface CoinHud {
  readonly text: string
  readonly x: number
  readonly y: number
  /** 1 = the text ends at `x`, so it hugs the right edge. */
  readonly originX: number
}

/** The coin counter's text and place: top-right corner, so it never covers the level title card at the top-left. */
export function coinHud(progress: { collected: number; total: number }, canvasWidth: number): CoinHud {
  return {
    text: `${COIN_COUNTER.LABEL} ${progress.collected}/${progress.total}`,
    x: canvasWidth - COIN_COUNTER.MARGIN_X,
    y: COIN_COUNTER.Y,
    originX: COIN_COUNTER.ORIGIN_X,
  }
}
