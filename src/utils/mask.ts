import type { MarkdownCodeMask } from "../types.js";
import {
  extractTokenAround,
  extractTokenBounds,
  isLikelyKaomojiToken,
} from "./kaomoji.js";

const CODE_PLACEHOLDER_START = "\uE000";
const CODE_PLACEHOLDER_END = "\uE001";
const CODE_PLACEHOLDER_PREFIX = `${CODE_PLACEHOLDER_START}CODE_`;
export const CODE_PLACEHOLDER_RE = new RegExp(
  `${CODE_PLACEHOLDER_PREFIX}\\d+${CODE_PLACEHOLDER_END}`,
  "gu",
);
const LITERAL_MARKER_RANGE_RE = /\uE000[^\uE000\uE001]*\uE001/gu;

type MaskEntry = {
  marker: string;
  placeholder: string;
  segment: string;
};

function countLineBreaks(segment: string): string {
  return (segment.match(/\r\n|\r|\n/g) ?? []).join("");
}

function createMask(
  entries: MaskEntry[],
  maskedText: string,
): MarkdownCodeMask {
  return {
    maskedText,
    markers: new Set(entries.map((entry) => entry.marker)),
    restore(input: string) {
      return entries.reduce(
        (output, entry) => output.split(entry.placeholder).join(entry.segment),
        input,
      );
    },
  };
}

function countBackticks(text: string, index: number): number {
  let end = index;
  while (end < text.length && text[end] === "`") {
    end += 1;
  }
  return end - index;
}

function findLineStart(text: string, index: number): number {
  let cursor = index;
  while (cursor > 0 && text[cursor - 1] !== "\n" && text[cursor - 1] !== "\r") {
    cursor -= 1;
  }
  return cursor;
}

function skipLine(text: string, index: number): number {
  let cursor = index;
  while (
    cursor < text.length &&
    text[cursor] !== "\n" &&
    text[cursor] !== "\r"
  ) {
    cursor += 1;
  }

  if (text[cursor] === "\r" && text[cursor + 1] === "\n") {
    return cursor + 2;
  }

  if (text[cursor] === "\n" || text[cursor] === "\r") {
    return cursor + 1;
  }

  return cursor;
}

function isFenceOpenerAt(
  text: string,
  index: number,
  backtickCount: number,
): boolean {
  if (backtickCount < 3) return false;

  const lineStart = findLineStart(text, index);
  const indent = text.slice(lineStart, index);
  return indent.length <= 3 && /^[ ]*$/.test(indent);
}

function isFenceCloserAt(
  text: string,
  index: number,
  openerLength: number,
): boolean {
  const lineStart = findLineStart(text, index);
  if (lineStart !== index) return false;

  let cursor = index;
  let indent = 0;
  while (cursor < text.length && text[cursor] === " " && indent < 4) {
    cursor += 1;
    indent += 1;
  }

  const backtickCount = countBackticks(text, cursor);
  if (backtickCount < openerLength) return false;

  const lineEnd = skipLine(text, index);
  return /^[ \t]*$/.test(
    text.slice(cursor + backtickCount, lineEnd).replace(/[\r\n]+$/g, ""),
  );
}

function findFenceEnd(
  text: string,
  index: number,
  openerLength: number,
): number {
  let cursor = skipLine(text, index);

  while (cursor < text.length) {
    if (isFenceCloserAt(text, cursor, openerLength)) {
      return skipLine(text, cursor);
    }
    cursor = skipLine(text, cursor);
  }

  return text.length;
}

function isLikelyKaomojiOpener(
  text: string,
  index: number,
  backtickCount: number,
): boolean {
  if (backtickCount !== 1) return false;
  // Treat a backtick next to a literal mask delimiter as a possible code opener.
  const preceding = text[index - 1];
  if (
    preceding === CODE_PLACEHOLDER_START ||
    preceding === CODE_PLACEHOLDER_END
  ) {
    return false;
  }
  const { start, end } = extractTokenBounds(text, index);
  if (index <= start || index >= end - 1) return false;
  return isLikelyKaomojiToken(extractTokenAround(text, index));
}

function findInlineCodeEnd(
  text: string,
  index: number,
  openerLength: number,
): number {
  let cursor = index + openerLength;

  while (cursor < text.length) {
    if (text[cursor] !== "`") {
      cursor += 1;
      continue;
    }

    const backtickCount = countBackticks(text, cursor);
    if (isFenceOpenerAt(text, cursor, backtickCount)) {
      return -1;
    }

    if (backtickCount === openerLength) {
      return cursor + backtickCount;
    }

    cursor += backtickCount;
  }

  return -1;
}

export function maskMarkdownCode(
  text: string,
  {
    preserveInlineLineBreaks = true,
  }: { preserveInlineLineBreaks?: boolean } = {},
): MarkdownCodeMask {
  const entries: MaskEntry[] = [];
  // Reserve indices from literal marker-like text, even if formatting removes
  // characters such as an emoji from a link label.
  const reservedIndices = new Set(
    Array.from(text.matchAll(LITERAL_MARKER_RANGE_RE), ([literal]) =>
      literal.replace(/\D/g, ""),
    ),
  );
  let nextIndex = 0;
  let maskedText = "";
  let cursor = 0;

  function maskSegment(segment: string): string {
    let index: string;
    do {
      index = String(nextIndex);
      nextIndex += 1;
    } while (reservedIndices.has(index));

    const marker = `${CODE_PLACEHOLDER_PREFIX}${index}${CODE_PLACEHOLDER_END}`;
    const endsWithLineBreak = segment.endsWith("\n") || segment.endsWith("\r");
    const lineBreaks =
      preserveInlineLineBreaks || endsWithLineBreak
        ? countLineBreaks(segment)
        : "";
    // Keep the complete marker on the final line when code ends mid-line.
    const placeholder = endsWithLineBreak
      ? `${marker}${lineBreaks}`
      : `${lineBreaks}${marker}`;
    entries.push({ marker, placeholder, segment });
    return placeholder;
  }

  while (cursor < text.length) {
    if (text[cursor] !== "`") {
      maskedText += text[cursor];
      cursor += 1;
      continue;
    }

    const backtickCount = countBackticks(text, cursor);

    if (isFenceOpenerAt(text, cursor, backtickCount)) {
      const fenceEnd = findFenceEnd(text, cursor, backtickCount);
      maskedText += maskSegment(text.slice(cursor, fenceEnd));
      cursor = fenceEnd;
      continue;
    }

    if (isLikelyKaomojiOpener(text, cursor, backtickCount)) {
      maskedText += text.slice(cursor, cursor + backtickCount);
      cursor += backtickCount;
      continue;
    }

    const inlineEnd = findInlineCodeEnd(text, cursor, backtickCount);
    if (inlineEnd === -1) {
      maskedText += text.slice(cursor, cursor + backtickCount);
      cursor += backtickCount;
      continue;
    }

    maskedText += maskSegment(text.slice(cursor, inlineEnd));
    cursor = inlineEnd;
  }

  return createMask(entries, maskedText);
}
