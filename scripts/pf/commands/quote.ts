// `pf quote <kind>/<id>`: will price a `draw_request.json` locally (no key, no network) and ask the owner to approve
// the cost. The provider unit builds it; until then the name is registered and says so.

const NOT_AVAILABLE = 'pf quote is not available yet'

export function runQuote(): number {
  process.stderr.write(`${NOT_AVAILABLE}\n`)
  return 2
}
