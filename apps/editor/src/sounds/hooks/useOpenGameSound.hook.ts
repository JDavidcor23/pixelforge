import { useCallback } from 'react'

import { useSoundsStore } from '@/stores/sounds.store'
import { useSoundEditorView } from '@/sounds/hooks/useSoundEditorView.hook'
import { parseSfx } from '@/build/assets/parse-sfx'
import { formatPieceId } from '@/build/assets/piece-id'
import { pieceAssetPath } from '@/build/assets/piece-url'
import { audioBufferCache } from '@/lib/audio-buffer-cache'
import { buildAsset, buildUniqueName, renderSynthSound, slugify } from '@/lib/sound-assets'
import {
  browserStorage,
  clearGameSaveNotice,
  getGameAssetLink,
  getGameAssetLinksSnapshot,
  parseGameAssetLinks,
  setGameSaveNotice,
  writeGameAssetLink,
} from '@/services/game-asset-link.service'
import { studioBridgeService } from '@/services/studio-bridge.service'
import { GAME_LINK_COPY, GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { GAME_SOUND_PIECE_KIND, GAME_SOUND_SAVE_ERRORS } from '@/constants/game-asset-link-sound'
import { DEFAULT_SOUND_KIND, PROMPT_SLUG_MAX_LENGTH } from '@/constants/sound-library'
import { PIECE_FILE } from '@/constants/studio-assets'
import type { GameAssetRef } from '@/build/types/studio-assets.types'
import type { AudioAsset, RenderedSound, SynthParameters } from '@/types/audio'
import type { GameAssetLink } from '@/types'

/** Side effects of opening a game sound effect in the sound editor, injected so the flow runs without a DOM. */
export interface OpenGameSoundDeps {
  readonly fetchBlob: (path: string) => Promise<Blob | null>
  readonly fetchGame: () => Promise<string | null>
  /** The library sound already linked to this exact piece and version, if one is open. */
  readonly findOpenSound: (piece: string, version: number) => { assetId: string; link: GameAssetLink } | null
  readonly render: (synth: SynthParameters) => Promise<RenderedSound>
  readonly existingNames: () => string[]
  readonly addSound: (asset: AudioAsset, rendered: RenderedSound) => void
  readonly openSound: (assetId: string) => void
  readonly saveLink: (assetId: string, link: GameAssetLink) => void
}

export type OpenGameSoundResult =
  | { readonly ok: true; readonly assetId: string; readonly link: GameAssetLink }
  | { readonly ok: false }

const FAILED: OpenGameSoundResult = { ok: false }

/**
 * Opens one version of a studio sound effect in the sound editor (plan section 5, "Sound effect"). The sound
 * library is session-only, so every open loads fresh; the one exception is a piece and version that is already
 * open, which is only shown again (no second copy). Everything is read, checked and rendered BEFORE the library
 * changes, so a failure never leaves a half-added sound.
 */
export async function openGameSound(ref: GameAssetRef, deps: OpenGameSoundDeps): Promise<OpenGameSoundResult> {
  if (ref.kind !== GAME_SOUND_PIECE_KIND) return FAILED
  const piece = formatPieceId(ref.kind, ref.id)
  try {
    const open = deps.findOpenSound(piece, ref.version)
    if (open !== null) {
      deps.openSound(open.assetId)
      return { ok: true, ...open }
    }

    const [specBlob, game] = await Promise.all([
      deps.fetchBlob(pieceAssetPath(ref.kind, ref.id, ref.version, PIECE_FILE.SFX)),
      deps.fetchGame(),
    ])
    if (!specBlob || !game) return FAILED
    const parsed = parseSfx(JSON.parse(await specBlob.text()))
    if (!parsed.ok) return FAILED

    const rendered = await deps.render(parsed.sfx.synth)
    const asset = buildAsset({
      name: buildUniqueName(slugify(parsed.sfx.name, PROMPT_SLUG_MAX_LENGTH), deps.existingNames()),
      tags: [DEFAULT_SOUND_KIND],
      source: 'synth',
      rendered,
      synthParams: parsed.sfx.synth,
    })
    const link: GameAssetLink = { game, piece, baseVersion: ref.version }
    deps.addSound(asset, rendered)
    deps.saveLink(asset.id, link)
    deps.openSound(asset.id)
    return { ok: true, assetId: asset.id, link }
  } catch (error) {
    console.error('Failed to open the game sound in the sound editor', error)
    return FAILED
  }
}

/** The library sound linked to `piece@version`, read at call time from the shared link map. */
const findOpenSound = (piece: string, version: number): { assetId: string; link: GameAssetLink } | null => {
  const links = parseGameAssetLinks(getGameAssetLinksSnapshot())
  for (const asset of useSoundsStore.getState().assets) {
    const link = getGameAssetLink(links, asset.id)
    if (link !== null && link.piece === piece && link.baseVersion === version) return { assetId: asset.id, link }
  }
  return null
}

/**
 * The sound editor's opener for `?gameAsset=`: shows "Abriendo desde el juego…" while it works, nothing when it
 * worked (the Save button says so) and a plain failure notice otherwise. Refs for another editor are ignored.
 */
export const useOpenGameSound = () => {
  const addAsset = useSoundsStore((state) => state.addAsset)
  const { openSound } = useSoundEditorView()

  return useCallback(
    async (ref: GameAssetRef): Promise<void> => {
      if (ref.kind !== GAME_SOUND_PIECE_KIND) return
      setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.OPENING, message: GAME_LINK_COPY.OPENING, detail: null, canReturn: false })
      const result = await openGameSound(ref, {
        fetchBlob: studioBridgeService.fetchAssetBlob,
        fetchGame: async () => (await studioBridgeService.getState()).game,
        findOpenSound,
        render: renderSynthSound,
        existingNames: () => useSoundsStore.getState().assets.map((asset) => asset.name),
        addSound: (asset, rendered) => {
          audioBufferCache.set(asset.id, rendered.buffer)
          addAsset(asset)
        },
        openSound,
        saveLink: (assetId, link) => writeGameAssetLink(browserStorage(), assetId, link),
      })
      if (result.ok) {
        clearGameSaveNotice()
        return
      }
      setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.ERROR, message: GAME_SOUND_SAVE_ERRORS.OPEN_FAILED, detail: null, canReturn: true })
    },
    [addAsset, openSound],
  )
}
