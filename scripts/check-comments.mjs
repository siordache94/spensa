#!/usr/bin/env node
// Comment ratchet: fails when hand-written comment lines exceed the baseline.
// Baseline may only go down (see .claude/skills/delete-comment/SKILL.md).
// Generated code (src/components/ui/**, shadcn CLI output) is out of scope.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()
const baselinePath = join(root, 'scripts/comment-baseline.json')
const scanRoots = ['src', 'supabase/functions', 'scripts']
const exts = new Set(['.ts', '.tsx', '.css', '.sh'])
const skipFile = (p) =>
  p.includes('node_modules') ||
  p.split('/').join('/').includes('src/components/ui/') ||
  p.endsWith('scripts/check-comments.mjs')

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) yield* walk(p)
    else if (exts.has(p.slice(p.lastIndexOf('.')))) yield p
  }
}

const stripStrings = (line) =>
  line
    .replace(/'(\\.|[^'\\])*'/g, "''")
    .replace(/"(\\.|[^"\\])*"/g, '""')
    .replace(/`(\\.|[^`\\])*`/g, '``')

function countComments(file) {
  const lines = readFileSync(file, 'utf8').split('\n')
  let n = 0
  let inBlock = false
  for (const raw of lines) {
    const line = stripStrings(raw)
    if (inBlock) {
      n++
      if (line.includes('*/')) inBlock = false
      continue
    }
    if (line.includes('/*')) {
      n++
      if (!line.includes('*/')) inBlock = true
      continue
    }
    if (
      /^\s*\/\//.test(line) ||
      (!file.endsWith('.css') && /^\s*\*\s/.test(line)) ||
      /^\s*\*\/\s*$/.test(line)
    )
      n++
    else if (/\S\s+\/\//.test(line)) n++ // trailing comment
  }
  return n
}

let total = 0
const perRoot = {}
for (const r of scanRoots) {
  let c = 0
  for (const f of walk(join(root, r))) {
    if (skipFile(relative(root, f))) continue
    c += countComments(f)
  }
  perRoot[r] = c
  total += c
}

if (process.argv.includes('--write-baseline')) {
  writeFileSync(baselinePath, JSON.stringify({ lines: total, perRoot }, null, 2) + '\n')
  console.log(`comment baseline written: ${total} lines`, perRoot)
} else {
  const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')).lines : Infinity
  console.log(`comment lines: ${total} (baseline ${baseline})`, perRoot)
  if (total > baseline) {
    console.error(
      `\nComment ratchet exceeded: ${total} > ${baseline}.\n` +
        'New comments must be Decision Records (see docs/adr/) or the baseline ' +
        'change justified in the PR. Run the /delete-comment skill to clean up.',
    )
    process.exit(1)
  }
}
