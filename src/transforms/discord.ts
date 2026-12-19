import { maskMarkdownCode } from "../utils/mask.js";

const MARKDOWN_LINK_RE =
  /\[([^\]]+)\]\((<[^>]+>|https?:\/\/(?:[^)\s()]|\((?:[^)]*)\)|\s)+)\)/g;

const URL_LABEL_WITH_SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

// Emoji Unicode ranges: emoticons, symbols, transport, flags, dingbats, supplemental pictographs
const EMOJI_RE =
  /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{20E3}\u{231A}-\u{231B}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}\u{25AA}-\u{25AB}\u{25B6}\u{25C0}\u{25FB}-\u{25FE}]/gu;

function normalizeLinkLabel(text: string): string {
  let trimmed = text.trim();

  // Repeatedly strip: angle brackets → scheme → emoji → trim
  // This handles cases like "🎉 <https://example.com>" where emoji must go first,
  // then angle brackets reveal the scheme, etc.
  let prev = "";
  while (trimmed !== prev && trimmed.length > 0) {
    prev = trimmed;
    // Strip surrounding angle brackets
    if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
      trimmed = trimmed.slice(1, -1).trim();
    }
    // Strip URL scheme
    if (URL_LABEL_WITH_SCHEME_RE.test(trimmed)) {
      trimmed = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
    }
    // Strip emoji characters
    trimmed = trimmed.replace(EMOJI_RE, "");
    // Collapse whitespace and trim
    trimmed = trimmed.replace(/\s+/g, " ").trim();
  }

  return trimmed;
}

function encodeUrlForDiscord(url: string): string {
  return Array.from(url)
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code === 32) return "%20";
      if (code > 127) return encodeURIComponent(char);
      return char;
    })
    .join("");
}

export function formatLinks(content: string): string {
  return content.replace(MARKDOWN_LINK_RE, (_match, text, inner) => {
    let url = inner.trim();
    let title: string | undefined;

    if (url.startsWith("<") && url.endsWith(">")) {
      url = url.slice(1, -1);
      const encodedUrl = encodeUrlForDiscord(url);
      return `[${normalizeLinkLabel(text)}](<${encodedUrl}>)`;
    }

    const titleMatch = url.match(/^(.*?)\s+["']([^"']*)["']$/);
    if (titleMatch) {
      url = titleMatch[1];
      title = titleMatch[2];
    }

    const normalizedText = normalizeLinkLabel(text);
    const encodedUrl = encodeUrlForDiscord(url);
    const titlePart = title ? ` "${title}"` : "";
    return `[${normalizedText}](<${encodedUrl}>${titlePart})`;
  });
}

const SEPARATOR_RE = /\n(?:───|---)\n/g;
const SEPARATOR_REPLACEMENT = "\n~~　　　　　　　　　　　　　　　~~\n";

export function replaceSeparators(text: string): string {
  return text.replace(SEPARATOR_RE, SEPARATOR_REPLACEMENT);
}

const HEADING_RE = /^(#{1,6})\s+/gm;

export function normalizeMarkdownHeadings(text: string): string {
  const matches = Array.from(text.matchAll(HEADING_RE));
  if (matches.length === 0) return text;
  if (!matches.some((m) => m[1].length > 3)) return text;

  const offset = Math.min(...matches.map((m) => m[1].length)) - 1;
  return text.replace(HEADING_RE, (_match, hashes: string) => {
    const newLevel = Math.min(hashes.length - offset, 3);
    return "#".repeat(newLevel) + " ";
  });
}

const BOLD_INLINE_RE = /\*\*`[^`]+?`\*\*|`\*\*([^`]+?)\*\*`/g;

function splitMarkdownTableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
}

function isMarkdownTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.endsWith("|");
}

function isMarkdownTableDelimiterRow(line: string): boolean {
  const cells = splitMarkdownTableCells(line).map((cell) => cell.trim());
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell));
}

function stripInlineCodeInTableRow(line: string): string {
  let result = "";

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char !== "`") {
      result += char;
      continue;
    }

    let markerEnd = i + 1;
    while (line[markerEnd] === "`") markerEnd += 1;

    const marker = line.slice(i, markerEnd);
    const closingIndex = line.indexOf(marker, markerEnd);
    if (closingIndex === -1) {
      result += marker;
      i = markerEnd - 1;
      continue;
    }

    result += line.slice(markerEnd, closingIndex);
    i = closingIndex + marker.length - 1;
  }

  return result;
}

export function stripInlineCodeInMarkdownTables(text: string): string {
  const lines = text.split("\n");
  const result: string[] = [];
  let fenceMarker: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const nextLine = lines[i + 1];
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);

    if (fenceMatch) {
      const fullMarker = fenceMatch[1];
      if (fenceMarker === null) {
        fenceMarker = fullMarker;
      } else if (
        fenceMarker[0] === fullMarker[0] &&
        fullMarker.length >= fenceMarker.length
      ) {
        fenceMarker = null;
      }
      result.push(line);
      continue;
    }

    if (fenceMarker) {
      result.push(line);
      continue;
    }

    if (
      nextLine !== undefined &&
      isMarkdownTableRow(line) &&
      isMarkdownTableDelimiterRow(nextLine)
    ) {
      result.push(stripInlineCodeInTableRow(line), nextLine);
      i += 2;

      while (i < lines.length && isMarkdownTableRow(lines[i])) {
        result.push(stripInlineCodeInTableRow(lines[i]));
        i += 1;
      }

      i -= 1;
      continue;
    }

    result.push(line);
  }

  return result.join("\n");
}

export function wrapBoldWithBackticks(text: string): string {
  return text.replace(BOLD_INLINE_RE, (match, misplacedContent) =>
    typeof misplacedContent === "string"
      ? `**\`${misplacedContent}\`**`
      : match,
  );
}

const BLOCKQUOTE_LINES_RE = /^>.*(?:(?:\r\n|[\r\n\u2028\u2029])>.*)*/gm;
const EMPTY_BLOCKQUOTE_LINE_RE = /^>[ \t]*(?:\u200B[ \t]*)?$/;

export function normalizeBlockquoteSpacing(text: string): string {
  return text.replace(BLOCKQUOTE_LINES_RE, (block) => {
    // Keep the original line endings between retained quote lines.
    const lines = block.split(/(\r\n|[\r\n\u2028\u2029])/);
    let lastContentLine = lines.length - 1;
    while (
      lastContentLine >= 0 &&
      EMPTY_BLOCKQUOTE_LINE_RE.test(lines[lastContentLine])
    ) {
      lastContentLine -= 2;
    }

    // Without a preceding quote line, the greater-than signs may be literal.
    if (lastContentLine < 0) return block;

    return lines
      .slice(0, lastContentLine + 1)
      .map((line) => {
        // A continuation may become the last line of a later Discord chunk.
        if (EMPTY_BLOCKQUOTE_LINE_RE.test(line)) return "> \u200B";
        return line.replace(/^>(?![> \t])/, "> ");
      })
      .join("");
  });
}

export function formatBlockquotes(text: string): string {
  const codeMask = maskMarkdownCode(text, { preserveInlineLineBreaks: false });
  return codeMask.restore(normalizeBlockquoteSpacing(codeMask.maskedText));
}
