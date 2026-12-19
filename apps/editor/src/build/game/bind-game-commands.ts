import type { ControllableGame, GameCommandMap, TypedBus, Unsubscribe } from '../types'

/** Wires toolbar commands to the running game. Returns the unbind for unmount. */
export function bindGameCommands(
  game: ControllableGame,
  commands: TypedBus<GameCommandMap>,
): Unsubscribe {
  const unsubscribers = [
    commands.on('load-level', (level) => game.loadLevel(level)),
    commands.on('load-game', (loaded) => game.loadGame(loaded)),
    commands.on('pause', () => game.pause()),
    commands.on('resume', () => game.resume()),
    commands.on('restart', () => {
      game.resume()
      game.restartActiveScene()
    }),
    // Runs inside the click handler, so the browser accepts the fullscreen request.
    commands.on('fullscreen', () => game.toggleFullscreen()),
    commands.on('card-continue', () => game.continueCard()),
  ]

  return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
}
