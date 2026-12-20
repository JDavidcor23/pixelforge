// Checker for `theme` pieces (owner: unit U3). For now it checks the envelope only; the owner adds the rules of the kind.
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

export const checkTheme: PieceChecker = (dir) => checkEnvelopeStructure(dir, 'theme')
