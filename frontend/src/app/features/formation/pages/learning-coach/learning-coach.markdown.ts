export interface CoachInlinePart {
  kind: 'text' | 'bold' | 'code';
  text: string;
}

export type CoachContentBlock =
  | { kind: 'paragraph'; parts: CoachInlinePart[] }
  | { kind: 'heading'; level: 2 | 3; parts: CoachInlinePart[] }
  | { kind: 'unordered-list' | 'ordered-list'; items: CoachInlinePart[][] }
  | { kind: 'code-block'; language: string; text: string };

const INLINE_MARKDOWN = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+`)/g;

/** Parse the small Markdown subset used by the coach into text-only view data. */
export function parseCoachMarkdown(markdown: string): CoachContentBlock[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const blocks: CoachContentBlock[] = [];

  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    if (!line.trim()) { index++; continue; }

    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      const code: string[] = [];
      index++;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ kind: 'code-block', language: fence[1], text: code.join('\n') });
      continue;
    }

    const heading = line.match(/^\s*(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1].length === 1 ? 2 : 3, parts: parseCoachInline(heading[2]) });
      index++;
      continue;
    }

    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const kind = unordered ? 'unordered-list' : 'ordered-list';
      const items: CoachInlinePart[][] = [];
      while (index < lines.length) {
        const item = kind === 'unordered-list'
          ? lines[index].match(/^\s*[-*+]\s+(.+)$/)
          : lines[index].match(/^\s*\d+[.)]\s+(.+)$/);
        if (!item) break;
        items.push(parseCoachInline(item[1]));
        index++;
      }
      blocks.push({ kind, items });
      continue;
    }

    const paragraph = [line];
    index++;
    while (index < lines.length && lines[index].trim() && !startsBlock(lines[index])) paragraph.push(lines[index++]);
    blocks.push({ kind: 'paragraph', parts: parseCoachInline(paragraph.join('\n')) });
  }

  return blocks;
}

function startsBlock(line: string): boolean {
  return /^\s*(?:```|#{1,3}\s+|[-*+]\s+|\d+[.)]\s+)/.test(line);
}

function parseCoachInline(text: string): CoachInlinePart[] {
  const parts: CoachInlinePart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_MARKDOWN)) {
    const token = match[0];
    const offset = match.index ?? cursor;
    if (offset > cursor) parts.push({ kind: 'text', text: text.slice(cursor, offset) });
    const isCode = token.startsWith('`');
    parts.push({
      kind: isCode ? 'code' : 'bold',
      text: token.slice(isCode ? 1 : 2, isCode ? -1 : -2)
    });
    cursor = offset + token.length;
  }
  if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) });
  if (parts.length === 0) parts.push({ kind: 'text', text });
  return parts;
}
