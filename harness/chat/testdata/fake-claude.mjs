#!/usr/bin/env node
// Stand-in for `claude -p --input-format stream-json`: records its arguments and answers each
// user line with the stream-json events the real CLI emits (shapes captured on 2026-12-19).
import { appendFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const out = (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
appendFileSync(process.env.FAKE_CLAUDE_ARGS_LOG, `${JSON.stringify(process.argv.slice(2))}\n`)
// Test hooks: what the studio was given (its environment, each turn's text) and a few scripted behaviors.
if (process.env.FAKE_CLAUDE_ENV_LOG) writeFileSync(process.env.FAKE_CLAUDE_ENV_LOG, JSON.stringify(process.env))
const turn = (text) => process.env.FAKE_CLAUDE_INPUT_LOG && appendFileSync(process.env.FAKE_CLAUDE_INPUT_LOG, `${JSON.stringify(text)}\n`)
const SLOW_MS = 400
const session = process.env.FAKE_CLAUDE_SESSION ?? 'session-1'
let started = false

createInterface({ input: process.stdin }).on('line', (line) => {
  const text = JSON.parse(line).message.content
  turn(text)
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
  // `PROPOSE character/hero 2` makes a successful pf propose tool result; ERRPROPOSE makes a failed one;
  // `TEXTPROPOSE` only says the marker in chat.
  const marker = /(ERR|TEXT)?PROPOSE (\S+) (\d+)/.exec(text)
  if (marker) {
    const line = `PIXELFORGE_SHOWCASE ${JSON.stringify({ piece: marker[2], version: Number(marker[3]) })}`
    if (marker[1] === 'TEXT') {
      out({ type: 'assistant', message: { content: [{ type: 'text', text: line }] } })
    } else {
      out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'pf propose' } }] } })
      out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2', is_error: marker[1] === 'ERR', content: `{"ok":true}\n${line}\n` }] } })
    }
  }
  // `NOTE` makes the studio think aloud before a tool call, the way the real CLI does mid-turn.
  if (text.includes('NOTE')) {
    out({ type: 'assistant', message: { content: [{ type: 'text', text: 'The check only fails because the sheet is missing.' }] } })
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't4', name: 'Bash', input: { command: 'pf check' } }] } })
    out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't4', content: '{"ok":true}' }] } })
  }
  // `QUOTE character/hero 1` makes a successful `pf quote` tool result: the marker that asks the bridge to price a draft.
  const quote = /QUOTE (\S+) (\d+)/.exec(text)
  if (quote) {
    const line = `PIXELFORGE_SHOWCASE ${JSON.stringify({ needs: 'spend', piece: quote[1], version: Number(quote[2]) })}`
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't3', name: 'Bash', input: { command: 'pf quote' } }] } })
    out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't3', content: `${line}\n` }] } })
  }
  const finish = () => {
    out({ type: 'assistant', message: { content: [{ type: 'text', text: `echo: ${text}` }] } })
    out({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, result: `echo: ${text}` })
  }
  if (text.includes('SLOW')) setTimeout(finish, SLOW_MS)
  else finish()
})
