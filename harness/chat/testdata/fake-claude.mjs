#!/usr/bin/env node
// Stand-in for `claude -p --input-format stream-json`: records its arguments and answers each
// user line with the stream-json events the real CLI emits (shapes captured on 2026-12-19).
import { appendFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const out = (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
appendFileSync(process.env.FAKE_CLAUDE_ARGS_LOG, `${JSON.stringify(process.argv.slice(2))}\n`)
const session = process.env.FAKE_CLAUDE_SESSION ?? 'session-1'
let started = false

createInterface({ input: process.stdin }).on('line', (line) => {
  const text = JSON.parse(line).message.content
  if (!started) {
    out({ type: 'system', subtype: 'init', session_id: session })
    started = true
  }
  if (text.includes('CRASH')) process.exit(3)
  if (text.includes('OFFTOPIC')) {
    const reason = 'UserPromptSubmit operation blocked by hook:\nThis studio only works on your game.\n\nOriginal prompt: ' + text
    out({ type: 'system', subtype: 'informational', content: reason, prompt_submit_outcome: { kind: 'blocked_by_hook', reason } })
    out({ type: 'result', subtype: 'success', is_error: false, num_turns: 0, result: reason })
    return
  }
  if (text.includes('PUBLISH')) {
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'pf preview' } }] } })
    out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: '{"ok":true,"url":"http://localhost:5173/build?game=mi-juego"}' }] } })
  }
  out({ type: 'assistant', message: { content: [{ type: 'text', text: `echo: ${text}` }] } })
  out({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, result: `echo: ${text}` })
})
