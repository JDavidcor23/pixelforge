import { AUDIO_PIECE_KIND, GAME_AUDIO_MUTED_STORAGE_KEY, MUSIC_PLAYBACK } from '@/constants/build-audio'
import { SFX_EVENTS } from '@/constants/studio-assets'
import { formatPieceId } from '../assets/piece-id'
import type { GameAudio, GameAudioDeps } from '../types'
import type { LoadedMusicPiece, LoadedSfxPiece } from '../types/studio-assets.types'
import { effectForEvent, nextLevelSong, songForLevel, titleSong } from './audio-decisions'
import { createMusicDirector } from './music-director'
import { createSfxPlayer } from './sfx-player'

const MUTED_TRUE = 'true'
const SILENT = 0
const FULL = 1

function readMuted(): boolean {
  try {
    return globalThis.localStorage?.getItem(GAME_AUDIO_MUTED_STORAGE_KEY) === MUTED_TRUE
  } catch {
    return false
  }
}

function writeMuted(muted: boolean): void {
  try {
    globalThis.localStorage?.setItem(GAME_AUDIO_MUTED_STORAGE_KEY, String(muted))
  } catch {
    // Private mode or a full disk: the switch still works for this visit.
  }
}

/**
 * The game's music and sound effects, on Phaser's own audio context (decision D13), driven by the game bus:
 * `level-started` and `card-shown` pick the song, the four bindable events play their effects, and `pause` and
 * `resume` suspend and resume the context itself (Phaser's `pause()` only sets a flag, so raw sources would play on).
 * Nothing sounds before `unlock`. A missing or broken piece never throws: the game stays silent for it and one
 * error is logged.
 */
export function createGameAudio({ context, bus, manifest, pieces }: GameAudioDeps): GameAudio {
  const master = context.createGain()
  master.connect(context.destination)
  const musicLevel = context.createGain()
  musicLevel.gain.value = MUSIC_PLAYBACK.MUSIC_GAIN
  musicLevel.connect(master)
  const sfxLevel = context.createGain()
  sfxLevel.gain.value = MUSIC_PLAYBACK.SFX_GAIN
  sfxLevel.connect(master)

  const director = createMusicDirector({ context, destination: musicLevel })
  const sfx = createSfxPlayer(context, sfxLevel)
  const reported = new Set<string>()
  let muted = readMuted()
  let unlocked = false
  let disposed = false
  let wantedSong: string | null = null
  let currentLevelId: string | null = null
  master.gain.value = muted ? SILENT : FULL

  function report(key: string, error: unknown): void {
    if (reported.has(key)) return
    reported.add(key)
    console.error(`Game audio: ${key} stays silent`, error)
  }

  function guarded(key: string, action: () => void): void {
    try {
      action()
    } catch (error) {
      report(key, error)
    }
  }

  function loadedSong(id: string): LoadedMusicPiece {
    const piece = pieces.pieces[formatPieceId(AUDIO_PIECE_KIND.MUSIC, id)]
    if (piece?.kind !== AUDIO_PIECE_KIND.MUSIC) throw new Error(`the song ${id} is not loaded`)
    return piece
  }

  function loadedEffect(id: string): LoadedSfxPiece {
    const piece = pieces.pieces[formatPieceId(AUDIO_PIECE_KIND.SFX, id)]
    if (piece?.kind !== AUDIO_PIECE_KIND.SFX) throw new Error(`the sound effect ${id} is not loaded`)
    return piece
  }

  /** Plays the wanted song and decodes the next level's song while the player is busy with this one. */
  function applyMusic(): void {
    if (!unlocked || disposed) return
    if (wantedSong !== null) {
      const id = wantedSong
      guarded(`music/${id}`, () => director.play(id, loadedSong(id).song))
    }
    const next = nextLevelSong(manifest, currentLevelId)
    if (next !== null) guarded(`music/${next}`, () => director.preload(next, loadedSong(next).song))
  }

  function onLevelStarted({ levelId }: { levelId: string | null }): void {
    currentLevelId = levelId
    const song = songForLevel(manifest, levelId)
    if (song !== null) wantedSong = song
    applyMusic()
  }

  /** The first card of the game is the title screen; later cards keep the song of the level. */
  function onCardShown(): void {
    if (wantedSong !== null) return
    wantedSong = titleSong(manifest)
    applyMusic()
  }

  function playEffectFor(event: (typeof SFX_EVENTS)[number]): void {
    if (!unlocked || muted || disposed) return
    const id = effectForEvent(manifest, event)
    if (id === null) return
    guarded(`sfx/${id}`, () => sfx.play(loadedEffect(id).sfx))
  }

  function setContextRunning(running: boolean): void {
    const change = running ? context.resume() : context.suspend()
    change.catch((error: unknown) => report(running ? 'resume' : 'pause', error))
  }

  const unsubscribes = [
    bus.events.on('level-started', onLevelStarted),
    bus.events.on('card-shown', onCardShown),
    ...SFX_EVENTS.map((event) => bus.events.on(event, () => playEffectFor(event))),
    bus.commands.on('pause', () => setContextRunning(false)),
    bus.commands.on('resume', () => setContextRunning(true)),
  ]

  return {
    unlock() {
      if (unlocked || disposed) return
      unlocked = true
      applyMusic()
    },
    setMuted(next) {
      muted = next
      master.gain.value = muted ? SILENT : FULL
      writeMuted(muted)
    },
    dispose() {
      if (disposed) return
      disposed = true
      unsubscribes.forEach((unsubscribe) => unsubscribe())
      director.dispose()
      master.disconnect()
    },
  }
}
