// `pf`: PixelForge's command line for game makers (the isolated studio uses it). One table maps each
// command name to its handler; `PF_COMMAND_NAMES` is the list the studio guard is tested against.
//   pf compile <levels/x.grid.json>   grid -> levels/x.json, prints the check verdict
//   pf check <level.json|game.json>   prints a JSON verdict; exit 0 when beatable
//   pf preview [game-dir] [--force]   publishes the game and prints its Build URL
//   pf art, pf propose, pf status     the creative pipeline's commands
//   pf quote <kind>/<id>              checks a draw request and asks the owner to approve its cost (no key, no network)
import { runArt } from './art.ts'
import { runCheck } from './check.ts'
import { runCompile } from './compile.ts'
import { runPreview } from './preview.ts'
import { runPropose } from './propose.ts'
import { runQuote } from './quote.ts'
import { runStatus } from './status.ts'

export const PF_USAGE = 'usage: pf compile <grid.json> | pf check <level.json|game.json> | pf preview [game-dir] [--force]'

/** What a command does with its arguments; `undefined` means "not enough arguments": the dispatcher prints the usage. */
type PfHandler = (rest: string[], positional: string[]) => number | undefined | Promise<number | undefined>

const COMMANDS = {
  compile: runCompile,
  check: runCheck,
  preview: runPreview,
  art: runArt,
  propose: runPropose,
  status: runStatus,
  quote: runQuote,
} satisfies Record<string, PfHandler>

export type PfCommandName = keyof typeof COMMANDS

/** Every command `pf` answers to. The guard (`harness/studio/guard.py`) is tested against this list. */
export const PF_COMMAND_NAMES: readonly PfCommandName[] = Object.freeze(Object.keys(COMMANDS) as PfCommandName[])

function handlerOf(command: string | undefined): PfHandler | undefined {
  const name = PF_COMMAND_NAMES.find((known) => known === command)
  return name === undefined ? undefined : COMMANDS[name]
}

export async function main(args: string[]): Promise<number> {
  const [command, ...rest] = args
  const positional = rest.filter((arg) => !arg.startsWith('--'))
  try {
    const code = await handlerOf(command)?.(rest, positional)
    if (code !== undefined) return code
    process.stderr.write(`${PF_USAGE}\n`)
    return 2
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }
}
