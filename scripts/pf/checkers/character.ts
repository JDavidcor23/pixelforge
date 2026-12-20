// Checker for `character` pieces (owner: unit U3). For now it checks the envelope only; the owner adds the rules of the kind.
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

export const checkCharacter: PieceChecker = (dir) => checkEnvelopeStructure(dir, 'character')
