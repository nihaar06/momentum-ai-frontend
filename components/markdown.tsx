import type React from "react"

/**
 * A small Markdown renderer for assistant answers: fenced code blocks,
 * headings, bullet/numbered lists, paragraphs, `inline code`, **bold**,
 * *italic* and [n] citations. It builds React elements (no innerHTML), so
 * text from the model or from uploaded materials can't inject markup.
 */

type Block =
  | { kind: "code"; lang: string; text: string }
  | { kind: "heading"; level: number; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "para"; text: string }

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n")
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) body.push(lines[i++])
      i++ // closing fence (or end of text)
      blocks.push({ kind: "code", lang: fence[1], text: body.join("\n") })
      continue
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] })
      i++
      continue
    }
    const bullet = /^\s*[-*•]\s+(.*)$/
    const numbered = /^\s*\d+[.)]\s+(.*)$/
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = numbered.test(line)
      const pattern = ordered ? numbered : bullet
      const items: string[] = []
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(lines[i].match(pattern)![1])
        i++
        // indented continuation lines belong to the item
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !bullet.test(lines[i]) && !numbered.test(lines[i])) {
          items[items.length - 1] += " " + lines[i].trim()
          i++
        }
      }
      blocks.push({ kind: "list", ordered, items })
      continue
    }
    if (!line.trim()) {
      i++
      continue
    }
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^#{1,4}\s/.test(lines[i]) &&
      !bullet.test(lines[i]) &&
      !numbered.test(lines[i])
    ) {
      para.push(lines[i++])
    }
    blocks.push({ kind: "para", text: para.join("\n") })
  }
  return blocks
}

// `code`, **bold**, *italic* / _italic_, [1] or [1, 2] citations
const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|_[^_\s][^_\n]*_|\[\d+(?:\s*,\s*\d+)*\])/g

function inline(text: string): React.ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return (
        <code key={i} className="rounded bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[0.85em] text-blue-200">
          {part.slice(1, -1)}
        </code>
      )
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return (
        <strong key={i} className="font-semibold text-zinc-50">
          {part.slice(2, -2)}
        </strong>
      )
    if (/^\*[^*].*\*$|^_[^_].*_$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>
    if (/^\[\d+(?:\s*,\s*\d+)*\]$/.test(part))
      return (
        <sup key={i} className="font-mono text-[0.7em] text-blue-400">
          {part}
        </sup>
      )
    return part
  })
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-zinc-200 leading-relaxed break-words">
      {parseBlocks(text).map((b, i) => {
        switch (b.kind) {
          case "code":
            return (
              <pre
                key={i}
                className="scroll-x rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 text-sm font-mono text-zinc-200"
              >
                {b.lang && <span className="block mb-1 text-[10px] uppercase tracking-wide text-zinc-400">{b.lang}</span>}
                <code>{b.text}</code>
              </pre>
            )
          case "heading":
            return (
              <p key={i} className="font-semibold text-zinc-50">
                {inline(b.text)}
              </p>
            )
          case "list": {
            const Tag = b.ordered ? "ol" : "ul"
            return (
              <Tag key={i} className={`${b.ordered ? "list-decimal" : "list-disc"} space-y-1 pl-5 marker:text-zinc-400`}>
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </Tag>
            )
          }
          default:
            return (
              <p key={i} className="whitespace-pre-line">
                {inline(b.text)}
              </p>
            )
        }
      })}
    </div>
  )
}
