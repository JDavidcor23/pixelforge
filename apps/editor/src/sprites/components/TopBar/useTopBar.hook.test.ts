import { describe, expect, it, vi } from 'vitest'

import {
  buildFileMenuEntries,
  isMenuDismissKey,
  isOutsideMenu,
  resolveDocumentName,
  duplicateDefaultName,
  validateDuplicateName,
} from './useTopBar.hook'
import {
  DUPLICATE_ERRORS,
  DUPLICATE_NAME_SUFFIX,
  FILE_MENU_ENTRY_KIND,
  FILE_MENU_ITEM_IDS,
  FILE_MENU_LABELS,
} from '@/constants/file-menu'
import type { FileMenuActions } from '@/types'

const makeActions = (): FileMenuActions => ({
  newSprite: vi.fn(),
  openDuplicate: vi.fn(),
  openImportSpriteSheet: vi.fn(),
  exportFrame: vi.fn(),
  exportSpriteSheet: vi.fn(),
  closeMenu: vi.fn(),
})

const selectByLabel = (actions: FileMenuActions, label: string) => {
  const entry = buildFileMenuEntries(actions).find((item) => item.kind === FILE_MENU_ENTRY_KIND.ITEM && item.label === label)
  if (!entry || entry.kind !== FILE_MENU_ENTRY_KIND.ITEM) throw new Error(`missing menu item ${label}`)
  entry.onSelect()
}

describe('buildFileMenuEntries', () => {
  it('lists New sprite, Duplicate, a separator, Import, a separator, then the two export items, in order', () => {
    const entries = buildFileMenuEntries(makeActions())
    expect(entries.map((entry) => (entry.kind === FILE_MENU_ENTRY_KIND.ITEM ? entry.label : FILE_MENU_ENTRY_KIND.SEPARATOR))).toEqual([
      FILE_MENU_LABELS.NEW_SPRITE,
      FILE_MENU_LABELS.DUPLICATE,
      FILE_MENU_ENTRY_KIND.SEPARATOR,
      FILE_MENU_LABELS.IMPORT_SPRITE_SHEET,
      FILE_MENU_ENTRY_KIND.SEPARATOR,
      FILE_MENU_LABELS.EXPORT_FRAME,
      FILE_MENU_LABELS.EXPORT_SPRITE_SHEET,
    ])
  })

  it('New sprite starts a blank sprite and closes the menu (ADR 0015)', () => {
    const actions = makeActions()
    selectByLabel(actions, FILE_MENU_LABELS.NEW_SPRITE)
    expect(actions.newSprite).toHaveBeenCalledTimes(1)
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })

  it('Duplicate… opens the duplicate dialog and closes the menu', () => {
    const actions = makeActions()
    selectByLabel(actions, FILE_MENU_LABELS.DUPLICATE)
    expect(actions.openDuplicate).toHaveBeenCalledTimes(1)
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })

  it('labels the entry "Duplicate…"', () => {
    expect(FILE_MENU_LABELS.DUPLICATE).toBe('Duplicate…')
  })

  it('Export current frame calls the existing frame export and closes the menu', () => {
    const actions = makeActions()
    selectByLabel(actions, FILE_MENU_LABELS.EXPORT_FRAME)
    expect(actions.exportFrame).toHaveBeenCalledTimes(1)
    expect(actions.exportSpriteSheet).not.toHaveBeenCalled()
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })

  it('Export sprite sheet calls the existing sheet export and closes the menu', () => {
    const actions = makeActions()
    selectByLabel(actions, FILE_MENU_LABELS.EXPORT_SPRITE_SHEET)
    expect(actions.exportSpriteSheet).toHaveBeenCalledTimes(1)
    expect(actions.exportFrame).not.toHaveBeenCalled()
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })

  it('Import sprite sheet opens the import flow and closes the menu', () => {
    const actions = makeActions()
    selectByLabel(actions, FILE_MENU_LABELS.IMPORT_SPRITE_SHEET)
    expect(actions.openImportSpriteSheet).toHaveBeenCalledTimes(1)
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })
})

describe('buildFileMenuEntries: Guardar en el juego', () => {
  const kinds = (actions: FileMenuActions) => buildFileMenuEntries(actions).map((entry) => entry.id)

  it('is absent for a sprite that did not come from the game', () => {
    const entries = buildFileMenuEntries(makeActions())
    expect(entries.some((entry) => entry.id === FILE_MENU_ITEM_IDS.SAVE_TO_GAME)).toBe(false)
    expect(entries.some((entry) => entry.id === FILE_MENU_ITEM_IDS.SEPARATOR_GAME)).toBe(false)
  })

  it('is the last entry, after its own separator, for a linked sprite', () => {
    const ids = kinds({ ...makeActions(), saveToGame: vi.fn() })
    expect(ids.slice(-2)).toEqual([FILE_MENU_ITEM_IDS.SEPARATOR_GAME, FILE_MENU_ITEM_IDS.SAVE_TO_GAME])
    expect(ids).toHaveLength(9)
  })

  it('saves to the game and closes the menu', () => {
    const saveToGame = vi.fn()
    const actions = { ...makeActions(), saveToGame }
    selectByLabel(actions, FILE_MENU_LABELS.SAVE_TO_GAME)
    expect(saveToGame).toHaveBeenCalledTimes(1)
    expect(actions.closeMenu).toHaveBeenCalledTimes(1)
  })

  it('while a save runs it reads "Guardando…", is disabled and does nothing when selected', () => {
    const saveToGame = vi.fn()
    const actions = { ...makeActions(), saveToGame, isSavingToGame: true }
    const entry = buildFileMenuEntries(actions).find((item) => item.id === FILE_MENU_ITEM_IDS.SAVE_TO_GAME)
    if (!entry || entry.kind !== FILE_MENU_ENTRY_KIND.ITEM) throw new Error('missing save entry')
    expect(entry.label).toBe(FILE_MENU_LABELS.SAVING_TO_GAME)
    expect(entry.disabled).toBe(true)
    entry.onSelect()
    expect(saveToGame).not.toHaveBeenCalled()
  })

  it('leaves every other entry as it was (same ids, same labels)', () => {
    const plain = buildFileMenuEntries(makeActions())
    const linked = buildFileMenuEntries({ ...makeActions(), saveToGame: vi.fn() })
    expect(linked.slice(0, plain.length)).toEqual(plain.map((entry) => expect.objectContaining({ id: entry.id, kind: entry.kind })))
  })
})

describe('validateDuplicateName', () => {
  it('rejects a blank or whitespace-only name', () => {
    expect(validateDuplicateName('')).toBe(DUPLICATE_ERRORS.NAME_REQUIRED)
    expect(validateDuplicateName('   ')).toBe(DUPLICATE_ERRORS.NAME_REQUIRED)
  })

  it('allows a real name', () => {
    expect(validateDuplicateName('my hero')).toBeNull()
  })
})

describe('duplicateDefaultName', () => {
  it('pre-fills "<document name> copy"', () => {
    expect(DUPLICATE_NAME_SUFFIX).toBe(' copy')
    expect(duplicateDefaultName('Hero')).toBe('Hero copy')
  })
})

describe('menu dismissal', () => {
  it('Escape closes the menu; other keys do not', () => {
    expect(isMenuDismissKey('Escape')).toBe(true)
    expect(isMenuDismissKey('Enter')).toBe(false)
  })

  it('a click outside the menu closes it; a click inside does not', () => {
    const inside = {} as Node
    const outside = {} as Node
    const menu = { contains: (node: Node | null) => node === inside }
    expect(isOutsideMenu(menu, outside)).toBe(true)
    expect(isOutsideMenu(menu, inside)).toBe(false)
    expect(isOutsideMenu(null, outside)).toBe(false)
  })
})

describe('resolveDocumentName (ADR 0015: the top bar shows the open asset)', () => {
  const sprites = [
    { id: 'a', prompt: 'Hero' },
    { id: 'b', prompt: 'Untitled 2' },
  ]

  it('shows the open asset name', () => {
    expect(resolveDocumentName('a', sprites)).toBe('Hero')
  })

  it('shows the "Untitled N" a new, not-yet-stored sprite will get', () => {
    expect(resolveDocumentName(null, sprites)).toBe('Untitled 3')
  })

  it('falls back to the next "Untitled N" when the open id is not in Assets', () => {
    expect(resolveDocumentName('gone', [])).toBe('Untitled 1')
  })
})
