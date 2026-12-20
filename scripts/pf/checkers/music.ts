// Checker for `music` pieces (owner: unit U4). For now it checks the envelope only; the owner adds the rules of the kind.
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

export const checkMusic: PieceChecker = (dir) => checkEnvelopeStructure(dir, 'music')
