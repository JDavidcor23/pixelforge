import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validThemeSheet } from '@/build/assets/fixtures'
import {
  approvalAvailability,
  approvalErrorCopy,
  badgeLabel,
  canHandEdit,
  handEditHref,
  resolvePanelView,
  versionChoices,
  fillTemplate,
  kindLabel,
  nextTabIndex,
  orderPieces,
  resolveShownVersion,
  versionPill,
} from './showcase-view'
import type { PieceStatus } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

const summary = (
  piece: string,
  statuses: PieceStatus[],
  overrides: Partial<PieceSummary> = {},
): PieceSummary => {
  const [kind, id] = piece.split('/')
  return {
    piece,
    kind: kind as PieceSummary['kind'],
    id,
    title: id,
    versions: statuses.map((status, index) => ({ version: index + 1, status, author: 'studio', contentHash: 'sha256:a' })),
    latestVersion: statuses.length,
    approvedVersion: null,
    stale: false,
    ...overrides,
  }
}

describe('fillTemplate and badgeLabel', () => {
  it('fills each {name} and leaves a missing one as written', () => {
    expect(fillTemplate('Aprobaste {title} (v{n})', { title: 'hero', n: 2 })).toBe('Aprobaste hero (v2)')
    expect(fillTemplate('{a} {b}', { a: 'x' })).toBe('x {b}')
  })

  it('writes the badge label in the singular and the plural', () => {
    expect(badgeLabel(1)).toBe('Presentación, 1 nueva')
    expect(badgeLabel(3)).toBe('Presentación, 3 nuevas')
  })
})

describe('nextTabIndex', () => {
  it('moves with the arrows, wrapping, and jumps with Home and End', () => {
    expect(nextTabIndex('ArrowRight', 0, 3)).toBe(1)
    expect(nextTabIndex('ArrowRight', 2, 3)).toBe(0)
    expect(nextTabIndex('ArrowLeft', 0, 3)).toBe(2)
    expect(nextTabIndex('Home', 2, 3)).toBe(0)
    expect(nextTabIndex('End', 0, 3)).toBe(2)
  })

  it('answers null to any other key and to an empty strip', () => {
    expect(nextTabIndex('Enter', 0, 3)).toBeNull()
    expect(nextTabIndex('ArrowRight', 0, 0)).toBeNull()
  })
})

describe('orderPieces', () => {
  it('orders the tabs by the studio review order and keeps arrival order inside a kind', () => {
    const pieces = [
      summary('music/meadow', ['proposed']),
      summary('items/pickups', ['proposed']),
      summary('character/hero', ['proposed']),
      summary('character/villain', ['proposed']),
      summary('story/plot', ['proposed']),
    ]

    expect(orderPieces(pieces).map((piece) => piece.piece)).toEqual([
      'story/plot',
      'character/hero',
      'character/villain',
      'music/meadow',
      'items/pickups',
    ])
  })
})

describe('resolveShownVersion', () => {
  const piece = summary('character/hero', ['changes_requested', 'proposed', 'proposed'])

  it('shows the latest version by default', () => {
    expect(resolveShownVersion(piece, null)).toBe(3)
  })

  it('keeps a version the owner picked while it still exists, and falls back to the latest when it does not', () => {
    expect(resolveShownVersion(piece, 1)).toBe(1)
    expect(resolveShownVersion(piece, 9)).toBe(3)
  })

  it('after a 409 the refetched piece shows its newest version', () => {
    const refetched = { ...piece, versions: [...piece.versions, { version: 4, status: 'proposed' as const, author: 'studio' as const, contentHash: 'sha256:d' }], latestVersion: 4 }

    expect(resolveShownVersion(refetched, null)).toBe(4)
  })
})

describe('versionPill', () => {
  it('names the status of the version shown', () => {
    const piece = summary('character/hero', ['superseded', 'approved', 'changes_requested', 'proposed', 'tampered'])

    expect([1, 2, 3, 4, 5].map((version) => versionPill(piece, version))).toEqual([
      'stale',
      'approved',
      'changes',
      'pending',
      'tampered',
    ])
  })

  it('an approved version of a stale piece reads as stale', () => {
    expect(versionPill(summary('music/meadow', ['approved'], { stale: true }), 1)).toBe('stale')
  })
})

describe('approvalAvailability', () => {
  it('only the latest version can be approved or asked to change', () => {
    const piece = summary('character/hero', ['superseded', 'proposed'])

    expect(approvalAvailability(piece, 1)).toEqual({ canApprove: false, canRequestChanges: false, isApproved: false })
    expect(approvalAvailability(piece, 2)).toEqual({ canApprove: true, canRequestChanges: true, isApproved: false })
  })

  it('an approved latest version shows "Me gusta" as done but still accepts a change request', () => {
    expect(approvalAvailability(summary('character/hero', ['approved']), 1)).toEqual({
      canApprove: false,
      canRequestChanges: true,
      isApproved: true,
    })
  })

  it('a tampered version can do nothing', () => {
    expect(approvalAvailability(summary('character/hero', ['tampered']), 1)).toEqual({
      canApprove: false,
      canRequestChanges: false,
      isApproved: false,
    })
  })
})

describe('canHandEdit', () => {
  const hero = summary('character/hero', ['proposed'])

  it('is true for the latest version of a square sheet of at most 16 frames', () => {
    expect(canHandEdit(hero, 1, validCharacterSheet())).toBe(true)
    expect(canHandEdit(summary('theme/forest', ['proposed']), 1, validThemeSheet())).toBe(true)
  })

  it('is false while the sheet is not loaded, for an older version, and for a tampered one', () => {
    expect(canHandEdit(hero, 1, null)).toBe(false)
    expect(canHandEdit(summary('character/hero', ['superseded', 'proposed']), 1, validCharacterSheet())).toBe(false)
    expect(canHandEdit(summary('character/hero', ['tampered']), 1, validCharacterSheet())).toBe(false)
  })

  it('is false for a sheet that is not square or has more than 16 frames', () => {
    expect(canHandEdit(hero, 1, validCharacterSheet({ frame: { w: 32, h: 16 } }))).toBe(false)
    expect(canHandEdit(hero, 1, validCharacterSheet({ count: 17 }))).toBe(false)
  })

  it('is false for kinds the sprite editor cannot open', () => {
    expect(canHandEdit(summary('story/plot', ['proposed']), 1, validCharacterSheet())).toBe(false)
    expect(canHandEdit(summary('music/meadow', ['proposed']), 1, validCharacterSheet())).toBe(false)
  })
})

describe('kindLabel', () => {
  it('writes the kind in Spanish', () => {
    expect(kindLabel('character')).toBe('Personaje')
    expect(kindLabel('theme')).toBe('Mundo')
    expect(kindLabel('story')).toBe('Historia')
  })
})

describe('handEditHref', () => {
  it('is the deep link of the sprite editor for an editable newest version, and null otherwise', () => {
    const hero = summary('character/hero', ['superseded', 'proposed'])

    expect(handEditHref(hero, 2, validCharacterSheet())).toBe('/sprites?gameAsset=character/hero@2')
    expect(handEditHref(hero, 1, validCharacterSheet())).toBeNull()
    expect(handEditHref(hero, 2, null)).toBeNull()
    expect(handEditHref(summary('story/plot', ['proposed']), 1, validCharacterSheet())).toBeNull()
  })
})

describe('approvalErrorCopy', () => {
  it('says a tampered version changed, says nothing for a stale one (the banner speaks), and is calm for the rest', () => {
    expect(approvalErrorCopy('tampered')).toBe('Esta versión cambió. Pide una nueva al estudio.')
    expect(approvalErrorCopy('stale')).toBeNull()
    expect(approvalErrorCopy('offline')).toBe('No se pudo enviar. Inténtalo otra vez.')
    expect(approvalErrorCopy('invalid')).toBe('No se pudo enviar. Inténtalo otra vez.')
    expect(approvalErrorCopy(null)).toBeNull()
  })
})

describe('resolvePanelView', () => {
  it('waits while connecting, says offline when the studio never answered, and shows pieces or the empty state', () => {
    expect(resolvePanelView('connecting', 0)).toBe('loading')
    expect(resolvePanelView('offline', 0)).toBe('offline')
    expect(resolvePanelView('ready', 0)).toBe('empty')
    expect(resolvePanelView('ready', 2)).toBe('ready')
  })

  it('keeps showing the pieces already loaded when the stream drops', () => {
    expect(resolvePanelView('ready', 2)).toBe('ready')
  })

  it('is never empty while a piece waits to be drawn, even with nothing sealed yet', () => {
    expect(resolvePanelView('ready', 0, 1)).toBe('ready')
    expect(resolvePanelView('ready', 0, 0)).toBe('empty')
    expect(resolvePanelView('connecting', 0, 1)).toBe('loading')
  })
})

describe('versionChoices', () => {
  const pairs = (versions: number[], selected: number) => versionChoices(versions, selected).map((choice) => [choice.version, choice.label])

  it('offers the newest version and the one before it, by name and never by number', () => {
    expect(pairs([4, 2], 4)).toEqual([
      [2, 'Anterior'],
      [4, 'Nueva'],
    ])
    expect(pairs([1, 2, 3], 3)).toEqual([
      [2, 'Anterior'],
      [3, 'Nueva'],
    ])
  })

  it('keeps an older version he is looking at as the one before the newest', () => {
    expect(pairs([1, 2, 3], 1)).toEqual([
      [1, 'Anterior'],
      [3, 'Nueva'],
    ])
  })

  it('has a single choice for a piece with one version, and no digit in any label', () => {
    expect(pairs([5], 5)).toEqual([[5, 'Nueva']])
    expect(versionChoices([2, 7], 7).every((choice) => !/\d/.test(choice.label + choice.ariaLabel))).toBe(true)
  })
})
