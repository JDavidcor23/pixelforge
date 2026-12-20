// Checker for `story` pieces (owner: unit U6). For now it checks the envelope only; the owner adds the rules of the kind.
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

export const checkStory: PieceChecker = (dir) => checkEnvelopeStructure(dir, 'story')
