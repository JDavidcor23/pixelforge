// One checker per piece kind. `pf check` and `pf propose` run the one for the piece's kind (units U3, U4, U6 fill them in).
import type { PieceCheckVerdict, PieceKind } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { checkCharacter } from './character.ts'
import { checkItems } from './items.ts'
import { checkMusic } from './music.ts'
import { checkSfx } from './sfx.ts'
import { checkStory } from './story.ts'
import { checkTheme } from './theme.ts'

/** Checks the version folder `dir` and says what is wrong in words the studio can act on. */
export type PieceChecker = (dir: string) => PieceCheckVerdict

export const PIECE_CHECKERS: Readonly<Record<PieceKind, PieceChecker>> = Object.freeze({
  story: checkStory,
  character: checkCharacter,
  items: checkItems,
  theme: checkTheme,
  music: checkMusic,
  sfx: checkSfx,
})
