// Referee test (factory/referee.json): proves every AGENTS.md rule in eslint.config.mjs
// still fires. If someone weakens the config, this fails.
import path from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const EDITOR_ROOT = path.resolve(__dirname, '../..')
const eslint = new ESLint({ cwd: EDITOR_ROOT })

const lint = async (relativePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath: path.join(EDITOR_ROOT, relativePath) })
  return result.messages.filter((message) => message.severity === 2)
}

const COMPONENT = 'src/sprites/components/Probe/Probe.tsx'
const SERVICE = 'src/services/probe.service.ts'

describe('AGENTS.md rules enforced by ESLint', () => {
  it.each([
    ['no any', SERVICE, 'export const f = (x: any) => x\n'],
    ['no console.log', SERVICE, 'console.log("x")\n'],
    ['no window.location navigation', SERVICE, 'window.location.href = "/x"\n'],
    ['no bare location', SERVICE, 'export const p = location.pathname\n'],
    ['no next imports', COMPONENT, 'import Link from "next/link"\nexport const A = Link\n'],
    ['no use client', COMPONENT, '"use client"\nexport const A = 1\n'],
    ['no process.env in browser code', SERVICE, 'export const k = process.env.KEY\n'],
    ['no static inline style', COMPONENT, 'export const A = () => <div style={{ color: "red" }} />\n'],
    ['no hex in className', COMPONENT, 'export const A = () => <div className="text-[#ff0000]" />\n'],
    ['no store import in JSX', COMPONENT, 'import { useSpriteEditorStore } from "@/stores"\nexport const A = useSpriteEditorStore\n'],
  ])('%s', async (_rule, file, code) => {
    expect(await lint(file, code)).not.toHaveLength(0)
  })

  it.each([
    ['console.error in catch', SERVICE, 'try { JSON.parse("") } catch (error) { console.error(error) }\n'],
    ['window.location.origin for a redirect URL', SERVICE, 'export const u = `${window.location.origin}/x`\n'],
    ['dynamic inline style', COMPONENT, 'export const A = ({ w }: { w: number }) => <div style={{ width: w }} />\n'],
    ['store import in a hook', 'src/sprites/hooks/useProbe.hook.ts', 'import { useSpriteEditorStore } from "@/stores"\nexport const useProbe = useSpriteEditorStore\n'],
    ['process.env in a Vercel Function', 'api/ai/probe.ts', 'export const k = process.env.KEY\n'],
  ])('allows %s', async (_case, file, code) => {
    expect(await lint(file, code)).toHaveLength(0)
  })
})
