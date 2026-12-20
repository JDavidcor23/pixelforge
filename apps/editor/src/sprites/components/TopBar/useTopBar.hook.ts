import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ChangeEvent } from 'react'

import { useExport } from '@/sprites/features/properties/hooks/useExport.hook'
import { useImportSpriteSheet } from '@/sprites/hooks/useImportSpriteSheet.hook'
import { useSaveSpriteToGame } from '@/sprites/hooks/useSaveSpriteToGame.hook'
import { useGameLink } from './useGameLink.hook'
import {
  useCanRedo,
  useCanUndo,
  useFrameCount,
  useRedo,
  useResetPanelSizes,
  useUIState,
  useUndo,
} from '@/sprites/hooks/useSpriteEditorStore.hook'
import { useAssetsStore } from '@/stores/assets.store'
import { nextUntitledName } from '@/lib/untitled-name'
import { requestDuplicateAsset, requestNewSprite } from '@/services/document-asset-bus.service'
import { clearGameSaveNotice, getGameSaveNotice, subscribeGameSaveNotice } from '@/services/game-asset-link.service'
import { GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { DEFAULT_ASSET_TYPE, RESIZABLE_PANELS } from '@/constants'
import {
  FILE_MENU_DISMISS_KEY,
  FILE_MENU_ENTRY_KIND,
  FILE_MENU_ITEM_IDS,
  FILE_MENU_LABELS,
  DUPLICATE_ERRORS,
  DUPLICATE_NAME_SUFFIX,
} from '@/constants/file-menu'
import type {
  AIGeneration,
  AssetType,
  DuplicateDialogProps,
  FileMenuActions,
  FileMenuEntry,
  GameSaveNoticeProps,
} from '@/types'

/** File menu rows, in menubar order. Every action closes the menu after it runs. */
export const buildFileMenuEntries = (actions: FileMenuActions): FileMenuEntry[] => {
  const runAndClose = (action: () => void) => () => {
    action()
    actions.closeMenu()
  }
  const entries: FileMenuEntry[] = [
    {
      kind: FILE_MENU_ENTRY_KIND.ITEM,
      id: FILE_MENU_ITEM_IDS.NEW_SPRITE,
      label: FILE_MENU_LABELS.NEW_SPRITE,
      onSelect: runAndClose(actions.newSprite),
    },
    {
      kind: FILE_MENU_ENTRY_KIND.ITEM,
      id: FILE_MENU_ITEM_IDS.DUPLICATE,
      label: FILE_MENU_LABELS.DUPLICATE,
      onSelect: runAndClose(actions.openDuplicate),
    },
    { kind: FILE_MENU_ENTRY_KIND.SEPARATOR, id: FILE_MENU_ITEM_IDS.SEPARATOR_DUPLICATE },
    {
      kind: FILE_MENU_ENTRY_KIND.ITEM,
      id: FILE_MENU_ITEM_IDS.IMPORT_SPRITE_SHEET,
      label: FILE_MENU_LABELS.IMPORT_SPRITE_SHEET,
      onSelect: runAndClose(actions.openImportSpriteSheet),
    },
    { kind: FILE_MENU_ENTRY_KIND.SEPARATOR, id: FILE_MENU_ITEM_IDS.SEPARATOR_EXPORT },
    {
      kind: FILE_MENU_ENTRY_KIND.ITEM,
      id: FILE_MENU_ITEM_IDS.EXPORT_FRAME,
      label: FILE_MENU_LABELS.EXPORT_FRAME,
      onSelect: runAndClose(actions.exportFrame),
    },
    {
      kind: FILE_MENU_ENTRY_KIND.ITEM,
      id: FILE_MENU_ITEM_IDS.EXPORT_SPRITE_SHEET,
      label: FILE_MENU_LABELS.EXPORT_SPRITE_SHEET,
      onSelect: runAndClose(actions.exportSpriteSheet),
    },
  ]
  const { saveToGame, isSavingToGame = false } = actions
  if (saveToGame) {
    entries.push(
      { kind: FILE_MENU_ENTRY_KIND.SEPARATOR, id: FILE_MENU_ITEM_IDS.SEPARATOR_GAME },
      {
        kind: FILE_MENU_ENTRY_KIND.ITEM,
        id: FILE_MENU_ITEM_IDS.SAVE_TO_GAME,
        label: isSavingToGame ? FILE_MENU_LABELS.SAVING_TO_GAME : FILE_MENU_LABELS.SAVE_TO_GAME,
        disabled: isSavingToGame,
        onSelect: isSavingToGame ? () => {} : runAndClose(saveToGame),
      },
    )
  }
  return entries
}

export const isMenuDismissKey = (key: string): boolean => key === FILE_MENU_DISMISS_KEY

export const isOutsideMenu = (menu: Pick<Node, 'contains'> | null, target: Node | null): boolean =>
  menu !== null && !menu.contains(target)

/**
 * ADR 0015: the top bar names the open asset. A new sprite is not stored until
 * its first edit, so it shows the "Untitled N" it will be stored under.
 */
export const resolveDocumentName = (
  openAssetId: string | null,
  sprites: readonly Pick<AIGeneration, 'id' | 'prompt'>[],
): string =>
  sprites.find((sprite) => sprite.id === openAssetId)?.prompt ?? nextUntitledName(sprites.map((sprite) => sprite.prompt))

/** First reason Duplicate can't confirm yet, or null when it's allowed. */
export const validateDuplicateName = (name: string): string | null =>
  name.trim() === '' ? DUPLICATE_ERRORS.NAME_REQUIRED : null

/** ADR 0015: the duplicate dialog pre-fills "<open document name> copy". */
export const duplicateDefaultName = (documentName: string): string => `${documentName}${DUPLICATE_NAME_SUFFIX}`

/**
 * TopBar shell logic — document name, frame count, undo/redo, layout reset
 * and the File menu (import + export). The canvas-size popover and the save-status indicator
 * each own their own hook (`CanvasSizePopover/useCanvasSizePopover.hook.ts`,
 * `SaveIndicator/useSaveIndicator.hook.ts`) so this hook doesn't also carry
 * their open/pending state.
 */
export const useTopBar = () => {
  const ui = useUIState()
  const resetPanelSizes = useResetPanelSizes()
  const frameCount = useFrameCount()
  const canUndo = useCanUndo()
  const canRedo = useCanRedo()
  const undo = useUndo()
  const redo = useRedo()
  const { handleExportFrame, handleExportSpriteSheet } = useExport()

  const importSpriteSheet = useImportSpriteSheet()
  // Selects the name string, not `generations`: autosave refreshes the open
  // asset's preview on every save, and the top bar must not re-render for it.
  const documentName = useAssetsStore((state) => resolveDocumentName(state.openAssetId, state.generations))

  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false)
  const fileMenuRef = useRef<HTMLDivElement>(null)
  const fileTriggerRef = useRef<HTMLButtonElement>(null)

  // File > Duplicate… (ADR 0015). Modal mechanics live in
  // `DuplicateDialog/useDuplicateDialog.hook.ts`; this is just the open/name/type state.
  const [isDuplicateOpen, setIsDuplicateOpen] = useState(false)
  const [duplicateName, setDuplicateName] = useState('')
  const [duplicateAssetType, setDuplicateAssetType] = useState<AssetType>(DEFAULT_ASSET_TYPE)

  const handleOpenDuplicate = useCallback(() => {
    setDuplicateName(duplicateDefaultName(documentName))
    setDuplicateAssetType(DEFAULT_ASSET_TYPE)
    setIsDuplicateOpen(true)
  }, [documentName])
  const handleCancelDuplicate = useCallback(() => setIsDuplicateOpen(false), [])
  const handleDuplicateNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setDuplicateName(event.target.value),
    [],
  )
  const handleDuplicateAssetTypeChange = useCallback((assetType: AssetType) => setDuplicateAssetType(assetType), [])

  const duplicateErrorMessage = validateDuplicateName(duplicateName)
  const canDuplicate = duplicateErrorMessage === null

  const handleConfirmDuplicate = useCallback(() => {
    if (!canDuplicate) return
    void requestDuplicateAsset({ name: duplicateName, assetType: duplicateAssetType })
    setIsDuplicateOpen(false)
  }, [canDuplicate, duplicateName, duplicateAssetType])

  const duplicateDialogProps = useMemo<DuplicateDialogProps | null>(
    () =>
      isDuplicateOpen
        ? {
            name: duplicateName,
            assetType: duplicateAssetType,
            errorMessage: duplicateErrorMessage,
            canDuplicate,
            onNameChange: handleDuplicateNameChange,
            onAssetTypeChange: handleDuplicateAssetTypeChange,
            onCancel: handleCancelDuplicate,
            onConfirm: handleConfirmDuplicate,
          }
        : null,
    [
      isDuplicateOpen,
      duplicateName,
      duplicateAssetType,
      duplicateErrorMessage,
      canDuplicate,
      handleDuplicateNameChange,
      handleDuplicateAssetTypeChange,
      handleCancelDuplicate,
      handleConfirmDuplicate,
    ],
  )

  const frameCountLabel = `${frameCount} ${frameCount === 1 ? 'FRAME' : 'FRAMES'}`

  // `returnFocus` is false for the outside-click/blur-equivalent paths (the
  // trigger isn't focused there anyway) and true for Escape, which should
  // hand focus straight back to the button that opened the menu.
  const closeFileMenu = useCallback((returnFocus = false) => {
    setIsFileMenuOpen(false)
    if (returnFocus) fileTriggerRef.current?.focus()
  }, [])
  const toggleFileMenu = useCallback(() => setIsFileMenuOpen((open) => !open), [])

  // Hand editing of a studio piece (plan section 5): File > Guardar en el juego only for a linked sprite, and
  // the one notice for opening and saving. Both are inert unless the studio bridge is on.
  const isLinkedToGame = useGameLink() !== null
  const saveSpriteToGame = useSaveSpriteToGame()
  const gameNotice = useSyncExternalStore(subscribeGameSaveNotice, getGameSaveNotice)
  const isSavingToGame = gameNotice?.status === GAME_SAVE_NOTICE_STATUS.SAVING
  const handleSaveToGame = useCallback(() => {
    void saveSpriteToGame()
  }, [saveSpriteToGame])
  const gameSaveNoticeProps = useMemo<GameSaveNoticeProps | null>(
    () => (gameNotice ? { ...gameNotice, onDismiss: clearGameSaveNotice } : null),
    [gameNotice],
  )

  const { openFilePicker } = importSpriteSheet
  const fileMenuEntries = useMemo(
    () =>
      buildFileMenuEntries({
        newSprite: requestNewSprite,
        openDuplicate: handleOpenDuplicate,
        openImportSpriteSheet: openFilePicker,
        exportFrame: handleExportFrame,
        exportSpriteSheet: handleExportSpriteSheet,
        saveToGame: isLinkedToGame ? handleSaveToGame : undefined,
        isSavingToGame,
        closeMenu: () => closeFileMenu(),
      }),
    [
      handleOpenDuplicate,
      openFilePicker,
      handleExportFrame,
      handleExportSpriteSheet,
      isLinkedToGame,
      handleSaveToGame,
      isSavingToGame,
      closeFileMenu,
    ],
  )

  useEffect(() => {
    if (!isFileMenuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (isOutsideMenu(fileMenuRef.current, event.target as Node)) closeFileMenu()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isMenuDismissKey(event.key)) closeFileMenu(true)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFileMenuOpen, closeFileMenu])

  // Enabled only when restoring defaults would actually change something —
  // otherwise it's a dead click the owner doesn't need to make.
  const isLayoutCustomized = useMemo(
    () =>
      !ui.leftSidebarOpen ||
      !ui.rightSidebarOpen ||
      !ui.timelineOpen ||
      ui.leftSidebarWidth !== RESIZABLE_PANELS.LEFT.DEFAULT ||
      ui.rightSidebarWidth !== RESIZABLE_PANELS.RIGHT.DEFAULT ||
      ui.bottomPanelHeight !== RESIZABLE_PANELS.BOTTOM.DEFAULT,
    [ui.leftSidebarOpen, ui.rightSidebarOpen, ui.timelineOpen, ui.leftSidebarWidth, ui.rightSidebarWidth, ui.bottomPanelHeight],
  )
  const handleResetLayout = useCallback(() => resetPanelSizes(), [resetPanelSizes])

  return {
    documentName,
    frameCountLabel,
    canUndo,
    canRedo,
    undo,
    redo,
    isLayoutCustomized,
    handleResetLayout,
    isFileMenuOpen,
    fileMenuRef,
    fileTriggerRef,
    toggleFileMenu,
    fileMenuEntries,
    duplicateDialogProps,
    importFileInputRef: importSpriteSheet.fileInputRef,
    handleImportFileSelected: importSpriteSheet.handleFileSelected,
    importDialogProps: importSpriteSheet.dialogProps,
    importFileErrorProps: importSpriteSheet.fileErrorProps,
    gameSaveNoticeProps,
  }
}
