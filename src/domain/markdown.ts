export type MarkdownInline =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: MarkdownInline[] }
  | { type: 'em'; children: MarkdownInline[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: MarkdownInline[] }
export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: MarkdownInline[] }
  | { type: 'paragraph'; lines: MarkdownInline[][] }
  | { type: 'list'; ordered: boolean; start?: number; items: MarkdownInline[][] }
const HEADING = /^(#{1,6})[ \t]+(\S.*)$/
const UNORDERED = /^[ \t]{0,3}[-*+][ \t]+(.+)$/
const ORDERED = /^[ \t]{0,3}(\d{1,9})[.)][ \t]+(.+)$/
const BLANK = /^[ \t]*$/
const LINK = /^\[([^\]]+)\]\(([^)\s]*)\)/
const SAFE_HREF = /^(https?:\/\/|mailto:)/i
function safeHref(raw: string): string | null {
  const href = raw.trim()
  if (href === '' || [...href].some((char) => char.charCodeAt(0) <= 0x20)) return null
  return SAFE_HREF.test(href) ? href : null
}
function pushText(nodes: MarkdownInline[], value: string) {
  if (value === '') return
  const last = nodes[nodes.length - 1]
  if (last?.type === 'text') last.value += value
  else nodes.push({ type: 'text', value })
}
type InlineScan = { node?: MarkdownInline; text?: string; next: number }
function scanCode(source: string, i: number): InlineScan | null {
  if (source[i] !== '`') return null
  const end = source.indexOf('`', i + 1)
  return end > i + 1 ? { node: { type: 'code', value: source.slice(i + 1, end) }, next: end + 1 } : { text: '`', next: i + 1 }
}
function scanImage(source: string, i: number): InlineScan | null {
  if (source[i] !== '!' || source[i + 1] !== '[') return null
  const image = LINK.exec(source.slice(i + 1))
  return image ? { text: `!${image[0]}`, next: i + 1 + image[0].length } : { text: '!', next: i + 1 }
}
function scanLink(source: string, i: number, depth: number): InlineScan | null {
  if (source[i] !== '[') return null
  const link = LINK.exec(source.slice(i))
  if (!link) return { text: '[', next: i + 1 }
  const href = safeHref(link[2])
  return href
    ? { node: { type: 'link', href, children: parseInline(link[1], depth + 1) }, next: i + link[0].length }
    : { text: link[0], next: i + link[0].length }
}
function scanEmphasis(source: string, i: number, depth: number): InlineScan | null {
  const char = source[i]
  if (char !== '*' && char !== '_') return null
  const marker = source.startsWith(char + char, i) ? char + char : char
  const end = source.indexOf(marker, i + marker.length)
  if (!(end > i + marker.length)) return { text: marker, next: i + marker.length }
  const children = parseInline(source.slice(i + marker.length, end), depth + 1)
  return { node: marker.length === 2 ? { type: 'strong', children } : { type: 'em', children }, next: end + marker.length }
}
function parseInline(source: string, depth = 0): MarkdownInline[] {
  if (depth > 4) return [{ type: 'text', value: source }]
  const nodes: MarkdownInline[] = []
  let i = 0
  while (i < source.length) {
    const scan = scanCode(source, i) ?? scanImage(source, i) ?? scanLink(source, i, depth) ?? scanEmphasis(source, i, depth)
    if (!scan) { pushText(nodes, source[i]); i += 1; continue }
    if (scan.node) nodes.push(scan.node)
    else pushText(nodes, scan.text ?? '')
    i = scan.next
  }
  return nodes
}
function parseListBlock(lines: string[], i: number, ordered: boolean): { block: MarkdownBlock; next: number } {
  const pattern = ordered ? ORDERED : UNORDERED
  const items: MarkdownInline[][] = []
  let start: number | undefined
  while (i < lines.length) {
    const match = pattern.exec(lines[i])
    if (!match) break
    if (ordered && start === undefined) start = Number(match[1])
    items.push(parseInline((ordered ? match[2] : match[1]).trim()))
    i += 1
  }
  const block: MarkdownBlock = ordered && start !== undefined && start !== 1
    ? { type: 'list', ordered: true, start, items }
    : { type: 'list', ordered, items }
  return { block, next: i }
}
export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  let paragraph: MarkdownInline[][] = []
  const flush = () => {
    if (paragraph.length === 0) return
    blocks.push({ type: 'paragraph', lines: paragraph })
    paragraph = []
  }
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (BLANK.test(line)) { flush(); i += 1; continue }
    const heading = HEADING.exec(line)
    if (heading) {
      flush()
      blocks.push({ type: 'heading', level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6, children: parseInline(heading[2].trim()) })
      i += 1
      continue
    }
    if (UNORDERED.test(line) || ORDERED.test(line)) {
      flush()
      const { block, next } = parseListBlock(lines, i, !UNORDERED.test(line))
      blocks.push(block)
      i = next
      continue
    }
    paragraph.push(parseInline(line.trim()))
    i += 1
  }
  flush()
  return blocks
}