import { describe, expect, it } from 'vitest'

import { FIXTURE_HASH, validPiece, validProposal } from './fixtures'
import { parsePiece, parseProposal } from './parse-piece'

const KINDS = ['story', 'character', 'items', 'theme', 'music', 'sfx'] as const

function error(input: unknown): string {
  const result = parsePiece(input)
  return result.ok ? 'parsed' : result.error
}

describe('parsePiece', () => {
  it.each(KINDS)('accepts a valid %s envelope and returns it unchanged', (kind) => {
    const input = validPiece(kind)

    expect(parsePiece(input)).toEqual({ ok: true, piece: input })
  })

  it('accepts a version gap and a smaller supersedes', () => {
    expect(parsePiece(validPiece('character', { version: 5, supersedes: 2 })).ok).toBe(true)
  })

  it('accepts a dependency on another piece version', () => {
    const input = validPiece('music', { dependsOn: [{ piece: 'character/hero', version: 2 }] })

    expect(parsePiece(input)).toEqual({ ok: true, piece: input })
  })

  it.each([
    ['a version of 0', { version: 0 }, 'Invalid piece: version must be a whole number of at least 1'],
    ['a supersedes that is not smaller', { version: 2, supersedes: 2 }, 'Invalid piece: supersedes must be smaller than version 2'],
    ['an unknown kind', { kind: 'level' }, 'Invalid piece: kind must be one of: story, character, items, theme, music, sfx'],
    ['an uppercase id', { id: 'Hero' }, 'Invalid piece: id must use only lowercase letters, numbers and hyphens'],
    ['a dependency with a bad piece id', { dependsOn: [{ piece: '../x', version: 1 }] }, 'Invalid piece: dependsOn[0].piece must be <kind>/<id>'],
    ['a missing title', { title: ' ' }, 'Invalid piece: title must be a non-empty string'],
    ['a wrong formatVersion', { formatVersion: 2 }, 'Invalid piece: formatVersion must be 1'],
  ])('rejects %s', (_case, overrides, message) => {
    expect(error(validPiece('character', overrides))).toBe(message)
  })

  it.each([
    ['a parent folder', '../sheet.png'],
    ['a slash', 'sub/sheet.png'],
    ['a backslash', 'sub\\sheet.png'],
    ['a leading dot', '.sheet.png'],
    ['an html file', 'page.html'],
    ['an svg file', 'logo.svg'],
    ['the seal', 'proposal.json'],
    ['the art source', 'source.json'],
    ['the contact sheet', 'contact.png'],
  ])('rejects a files entry with %s', (_case, file) => {
    expect(error(validPiece('character', { files: ['sheet.png', file] }))).toBe(
      `Invalid piece: files[1] must be a plain .png or .json file name the bridge may serve`,
    )
  })

  it('rejects a repeated files entry', () => {
    expect(error(validPiece('character', { files: ['sheet.png', 'sheet.png'] }))).toBe('Invalid piece: files[1] "sheet.png" is listed twice')
  })

  describe('character brief', () => {
    function character(change: (brief: Record<string, unknown>) => void) {
      const piece = validPiece('character')
      const brief = { ...piece.brief } as Record<string, unknown>
      change(brief)
      return { ...piece, brief }
    }

    it('rejects two traits', () => {
      expect(error(character((brief) => (brief.traits = ['cape', 'boots'])))).toBe('Invalid piece: brief.traits must have at least 3 items')
    })

    it('rejects motions without jump', () => {
      expect(error(character((brief) => (brief.motions = ['idle', 'run'])))).toBe('Invalid piece: brief.motions must include jump')
    })

    it('rejects an unknown brief key with its exact path', () => {
      expect(error(character((brief) => (brief.weapon = 'sword')))).toBe(
        'Invalid piece: brief.weapon is not allowed here (allowed: role, backstory, traits, movementFeel, motions, palette, sizePx)',
      )
    })

    it('rejects a palette outside 4 to 16 colors or with a bad color', () => {
      expect(error(character((brief) => (brief.palette = ['#000000', '#ffffff', '#ff0000'])))).toBe(
        'Invalid piece: brief.palette must have between 4 and 16 items',
      )
      expect(error(character((brief) => (brief.palette = ['#000000', '#ffffff', '#ff0000', 'red'])))).toBe(
        'Invalid piece: brief.palette[3] must be a #rrggbb color',
      )
    })

    it('rejects a size that is not square or outside the art limits', () => {
      expect(error(character((brief) => (brief.sizePx = [32, 16])))).toBe('Invalid piece: brief.sizePx must be a square [side, side]')
      expect(error(character((brief) => (brief.sizePx = [128, 128])))).toBe('Invalid piece: brief.sizePx[0] must be a whole number between 8 and 64')
    })
  })

  describe('other briefs', () => {
    it('rejects a story text over 2000 characters', () => {
      const piece = validPiece('story')

      expect(error({ ...piece, brief: { ...piece.brief, text: 'x'.repeat(2001) } })).toBe('Invalid piece: brief.text must be at most 2000 characters')
    })

    it('rejects an items brief with a duplicate id or an unknown behavior', () => {
      const item = { id: 'coin', name: 'Coin', behavior: 'collect', sprite: 'spin', runtimeSupported: true }

      expect(error({ ...validPiece('items'), brief: { items: [item, item] } })).toBe('Invalid piece: brief.items[1].id "coin" is used twice')
      expect(error({ ...validPiece('items'), brief: { items: [{ ...item, behavior: 'attack' }] } })).toBe(
        'Invalid piece: brief.items[0].behavior must be one of: collect',
      )
    })

    it('rejects a music brief that does not loop or has a bpm out of range', () => {
      const piece = validPiece('music')

      expect(error({ ...piece, brief: { ...piece.brief, loop: false } })).toBe('Invalid piece: brief.loop must be true')
      expect(error({ ...piece, brief: { ...piece.brief, bpm: 300 } })).toBe('Invalid piece: brief.bpm must be a whole number between 60 and 200')
    })

    it('rejects an sfx brief bound to an event that is not bindable', () => {
      const piece = validPiece('sfx')

      expect(error({ ...piece, brief: { ...piece.brief, event: 'announce' } })).toBe(
        'Invalid piece: brief.event must be one of: player-jumped, item-collected, player-died, level-complete',
      )
    })

    it('rejects a theme brief with a bad sky color', () => {
      const piece = validPiece('theme')

      expect(error({ ...piece, brief: { ...piece.brief, skyColor: 'blue' } })).toBe('Invalid piece: brief.skyColor must be a #rrggbb color')
    })
  })

  it('rejects a non-object', () => {
    expect(error(null)).toBe('Invalid piece: piece must be an object')
  })
})

describe('parseProposal', () => {
  it('accepts a valid seal', () => {
    const input = validProposal()

    expect(parseProposal(input)).toEqual({ ok: true, proposal: input })
  })

  it.each([
    ['a short hash', { contentHash: 'sha256:ab12' }],
    ['a hash without the prefix', { contentHash: 'ab'.repeat(32) }],
    ['an uppercase hash', { contentHash: `sha256:${'AB'.repeat(32)}` }],
    ['an md5 hash', { contentHash: `md5:${'ab'.repeat(16)}` }],
  ])('rejects %s', (_case, overrides) => {
    expect(parseProposal(validProposal(overrides as never))).toEqual({
      ok: false,
      error: 'Invalid proposal: contentHash must look like sha256:<64 hex digits>',
    })
  })

  it('rejects a bad piece id, author or version', () => {
    expect(parseProposal(validProposal({ piece: 'hero' }))).toMatchObject({ ok: false, error: 'Invalid proposal: piece must be <kind>/<id>' })
    expect(parseProposal(validProposal({ author: 'agent' as never }))).toMatchObject({
      ok: false,
      error: 'Invalid proposal: author must be one of: studio, owner',
    })
    expect(parseProposal(validProposal({ version: -1 }))).toMatchObject({ ok: false })
  })

  it('keeps the hash it was given', () => {
    const result = parseProposal(validProposal())

    expect(result.ok && result.proposal.contentHash).toBe(FIXTURE_HASH)
  })
})
