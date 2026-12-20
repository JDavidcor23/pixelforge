import { describe, expect, it } from 'vitest'

import { validPiece } from '@/build/assets/fixtures'
import { readPieceBody } from './piece-detail.service'

describe('readPieceBody', () => {
  it('reads the envelope whether the bridge wraps it with its status or sends it bare', () => {
    const envelope = validPiece('character')

    expect(readPieceBody({ piece: envelope, status: 'proposed', contentHash: 'sha256:a', author: 'studio' })).toEqual(envelope)
    expect(readPieceBody(envelope)).toEqual(envelope)
  })

  it('is null for anything that is not a valid piece', () => {
    expect(readPieceBody(null)).toBeNull()
    expect(readPieceBody({ piece: { kind: 'character' } })).toBeNull()
    expect(readPieceBody('piece')).toBeNull()
  })
})
