import { EXCERPT_LIMIT, MAX_BODY_LENGTH } from "./journal";

const MAX_PARSE_LENGTH = 10000;
const MAX_BLOCK_DEPTH = 4;
const MAX_INLINE_DEPTH = 6;

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "break" }
  | { type: "code"; value: string }
  | { type: "bold"; children: InlineNode[] }
  | { type: "italic"; children: InlineNode[] }
  | { type: "strike"; children: InlineNode[] }
  | { type: "mark"; children: InlineNode[] }
  | { type: "link"; href: string; children: InlineNode[] };

export type ListItemNode = {
  children: InlineNode[];
  checked: boolean | null;
};

export type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; children: InlineNode[] }
  | { type: "paragraph"; children: InlineNode[] }
  | { type: "quote"; blocks: BlockNode[] }
  | { type: "code"; lang: string; value: string }
  | { type: "hr" }
  | {
      type: "list";
      ordered: boolean;
      start: number;
      checklist: boolean;
      items: ListItemNode[];
    };

export function normalizeMarkdownInput(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

export function validateMarkdownBody(body: unknown): {
  valid: boolean;
  message: string;
} {
  if (typeof body !== "string") {
    return { valid: false, message: "Invalid markdown content." };
  }
  if (body.includes("\0") || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body)) {
    return {
      valid: false,
      message: "Remove invalid control characters from the entry.",
    };
  }
  if (body.length > MAX_BODY_LENGTH) {
    return {
      valid: false,
      message: "Keep the entry within 5,000 characters.",
    };
  }
  return { valid: true, message: "" };
}

export function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  if (/[\x00-\x20\x7f]/.test(trimmed)) return null;
  if (trimmed.startsWith("//")) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:"
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function stripMarkdownToText(raw: string): string {
  const safe = normalizeMarkdownInput(raw).slice(0, MAX_PARSE_LENGTH);
  return safe
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/(?:\*\*|__|~~|==|\*|_)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(raw: string): number {
  const text = stripMarkdownToText(raw);
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function estimateReadMinutes(raw: string): number {
  const words = countWords(raw);
  if (!words) return 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function isLongMarkdown(raw: string): boolean {
  const normalized = normalizeMarkdownInput(raw).trim();
  if (!normalized) return false;
  if (normalized.length > EXCERPT_LIMIT) return true;
  const plain = stripMarkdownToText(normalized);
  if (plain.length > EXCERPT_LIMIT) return true;
  return countWords(plain) > EXCERPT_LIMIT;
}

export function createMarkdownExcerpt(raw: string, limit = EXCERPT_LIMIT): string {
  const normalized = normalizeMarkdownInput(raw).trim();
  if (normalized.length <= limit) return normalized;

  let slice = normalized.slice(0, limit);
  const lastSpace = slice.lastIndexOf(" ");
  const lastBreak = slice.lastIndexOf("\n");
  const cut = Math.max(lastSpace, lastBreak);
  if (cut > Math.floor(limit * 0.6)) {
    slice = slice.slice(0, cut);
  }

  const openBracket = slice.lastIndexOf("[");
  const closeParen = slice.lastIndexOf(")");
  if (openBracket > closeParen) {
    slice = slice.slice(0, openBracket);
  }

  const fences = slice.match(/```/g);
  if (fences && fences.length % 2 === 1) {
    const lastFence = slice.lastIndexOf("```");
    const afterFence = slice.slice(lastFence + 3).trim();
    if (!afterFence) {
      slice = slice.slice(0, lastFence);
    } else {
      slice = slice.trimEnd() + "\n```";
      return slice;
    }
  }

  slice = slice.replace(/[`*_~=\\#>-]+$/, "").trimEnd();
  return (slice || normalized.slice(0, limit).trimEnd()) + "…";
}

function findClosing(
  text: string,
  from: number,
  marker: string,
): number {
  let idx = from;
  while (idx < text.length) {
    if (text[idx] === "\\") {
      idx += 2;
      continue;
    }
    if (text.startsWith(marker, idx)) {
      if (marker.length === 1 && text[idx + 1] === marker) {
        idx += 2;
        continue;
      }
      return idx;
    }
    idx++;
  }
  return -1;
}

function parseInline(text: string, depth = 0): InlineNode[] {
  if (!text) return [];
  if (depth >= MAX_INLINE_DEPTH) return [{ type: "text", value: text }];

  const nodes: InlineNode[] = [];
  let buffer = "";
  let i = 0;

  const flush = () => {
    if (buffer) {
      nodes.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  while (i < text.length) {
    const ch = text[i];

    if (ch === "\n") {
      flush();
      nodes.push({ type: "break" });
      i++;
      continue;
    }

    if (ch === "\\" && i + 1 < text.length) {
      const next = text[i + 1];
      if ("\\`*_{}[]()#+-.!~=>|".includes(next)) {
        buffer += next;
        i += 2;
        continue;
      }
    }

    if (ch === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        nodes.push({ type: "code", value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if (text.startsWith("***", i) || text.startsWith("___", i)) {
      const marker = text.slice(i, i + 3);
      const end = findClosing(text, i + 3, marker);
      if (end > i + 3) {
        flush();
        nodes.push({
          type: "bold",
          children: [
            {
              type: "italic",
              children: parseInline(text.slice(i + 3, end), depth + 1),
            },
          ],
        });
        i = end + 3;
        continue;
      }
    }

    if (text.startsWith("**", i) || text.startsWith("__", i)) {
      const marker = text.slice(i, i + 2);
      const end = findClosing(text, i + 2, marker);
      if (end > i + 2) {
        flush();
        nodes.push({
          type: "bold",
          children: parseInline(text.slice(i + 2, end), depth + 1),
        });
        i = end + 2;
        continue;
      }
    }

    if (text.startsWith("~~", i)) {
      const end = findClosing(text, i + 2, "~~");
      if (end > i + 2) {
        flush();
        nodes.push({
          type: "strike",
          children: parseInline(text.slice(i + 2, end), depth + 1),
        });
        i = end + 2;
        continue;
      }
    }

    if (text.startsWith("==", i)) {
      const end = findClosing(text, i + 2, "==");
      if (end > i + 2) {
        flush();
        nodes.push({
          type: "mark",
          children: parseInline(text.slice(i + 2, end), depth + 1),
        });
        i = end + 2;
        continue;
      }
    }

    if (ch === "*" || ch === "_") {
      const prev = i > 0 ? text[i - 1] : " ";
      const after = text[i + 1];
      if (
        after &&
        after !== " " &&
        after !== ch &&
        !(ch === "_" && /[a-zA-Z0-9]/.test(prev))
      ) {
        const end = findClosing(text, i + 1, ch);
        if (end > i + 1 && text[end - 1] !== " ") {
          flush();
          nodes.push({
            type: "italic",
            children: parseInline(text.slice(i + 1, end), depth + 1),
          });
          i = end + 1;
          continue;
        }
      }
    }

    if (ch === "[") {
      const closeBracket = text.indexOf("]", i + 1);
      if (closeBracket > i + 1 && text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const label = text.slice(i + 1, closeBracket);
          const rawUrl = text.slice(closeBracket + 2, closeParen);
          const safeHref = sanitizeUrl(rawUrl);
          flush();
          if (safeHref) {
            nodes.push({
              type: "link",
              href: safeHref,
              children: parseInline(label, depth + 1),
            });
          } else {
            nodes.push({ type: "text", value: label });
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    buffer += ch;
    i++;
  }

  flush();
  return nodes;
}

const headingRegex = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/;
const hrRegex = /^\s{0,3}(?:-\s*){3,}$|^\s{0,3}(?:\*\s*){3,}$|^\s{0,3}(?:_\s*){3,}$/;
const fenceRegex = /^\s{0,3}```([a-zA-Z0-9_+#.-]{0,24})\s*$/;
const quoteRegex = /^\s{0,3}>\s?(.*)$/;
const taskRegex = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;
const bulletRegex = /^\s*[-*+]\s+(.*)$/;
const orderedRegex = /^\s*(\d{1,6})[.)]\s+(.*)$/;

function isBlockStart(line: string): boolean {
  return (
    !line.trim() ||
    fenceRegex.test(line) ||
    headingRegex.test(line) ||
    hrRegex.test(line) ||
    quoteRegex.test(line) ||
    taskRegex.test(line) ||
    bulletRegex.test(line) ||
    orderedRegex.test(line)
  );
}

function parseBlocks(lines: string[], depth = 0): BlockNode[] {
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const fenceMatch = fenceRegex.exec(line);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s{0,3}```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, value: codeLines.join("\n") });
      continue;
    }

    const headingMatch = headingRegex.exec(line);
    if (headingMatch) {
      const level = Math.min(6, headingMatch[1].length) as
        | 1
        | 2
        | 3
        | 4
        | 5
        | 6;
      blocks.push({
        type: "heading",
        level,
        children: parseInline(headingMatch[2]),
      });
      i++;
      continue;
    }

    if (hrRegex.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    if (quoteRegex.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const match = quoteRegex.exec(lines[i]);
        if (!match) break;
        quoteLines.push(match[1]);
        i++;
      }
      blocks.push({
        type: "quote",
        blocks:
          depth < MAX_BLOCK_DEPTH
            ? parseBlocks(quoteLines, depth + 1)
            : [{ type: "paragraph", children: parseInline(quoteLines.join("\n")) }],
      });
      continue;
    }

    if (taskRegex.test(line)) {
      const items: ListItemNode[] = [];
      while (i < lines.length) {
        const match = taskRegex.exec(lines[i]);
        if (!match) break;
        items.push({
          checked: match[1].toLowerCase() === "x",
          children: parseInline(match[2]),
        });
        i++;
      }
      blocks.push({
        type: "list",
        ordered: false,
        start: 1,
        checklist: true,
        items,
      });
      continue;
    }

    if (bulletRegex.test(line)) {
      const items: ListItemNode[] = [];
      while (i < lines.length) {
        if (taskRegex.test(lines[i])) break;
        const match = bulletRegex.exec(lines[i]);
        if (!match) break;
        items.push({
          checked: null,
          children: parseInline(match[1]),
        });
        i++;
      }
      blocks.push({
        type: "list",
        ordered: false,
        start: 1,
        checklist: false,
        items,
      });
      continue;
    }

    const ordMatch = orderedRegex.exec(line);
    if (ordMatch) {
      const start = Math.max(1, Number(ordMatch[1]) || 1);
      const items: ListItemNode[] = [];
      while (i < lines.length) {
        const match = orderedRegex.exec(lines[i]);
        if (!match) break;
        items.push({
          checked: null,
          children: parseInline(match[2]),
        });
        i++;
      }
      blocks.push({
        type: "list",
        ordered: true,
        start,
        checklist: false,
        items,
      });
      continue;
    }

    const paraLines: string[] = [line];
    i++;
    while (i < lines.length && !isBlockStart(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({
      type: "paragraph",
      children: parseInline(paraLines.join("\n")),
    });
  }

  return blocks;
}

export function parseMarkdown(raw: string): BlockNode[] {
  const safe = normalizeMarkdownInput(raw).slice(0, MAX_PARSE_LENGTH);
  if (!safe.trim()) return [];
  return parseBlocks(safe.split("\n"), 0);
}
