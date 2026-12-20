// `pf status`: not built yet (owner: unit U6). It is registered so the studio guard and the usage tests know the name.
export function runStatus(): number {
  process.stderr.write('pf status is not available yet\n')
  return 2
}
