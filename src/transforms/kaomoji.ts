import { isLikelyKaomojiToken } from "../utils/kaomoji.js";
import { CODE_PLACEHOLDER_RE } from "../utils/mask.js";

const KAOMOJI_ACCENT_RE = /[`´ˋˊ]/g;
const TOKEN_RE = /[^\s，。！？；：,.!?]+/gu;

function sanitizeUnmaskedText(text: string): string {
  return text.replace(TOKEN_RE, (token) => {
    if (!token.includes("`") && !token.includes("´")) return token;

    const stripped = token.replace(KAOMOJI_ACCENT_RE, "");
    if (!isLikelyKaomojiToken(stripped) && !isLikelyKaomojiToken(token)) {
      return token;
    }

    return token.replace(/`/g, "\u02CB").replace(/´/g, "\u02CA");
  });
}

export function sanitizeTokens(
  text: string,
  codeMarkers?: ReadonlySet<string>,
): string {
  if (!codeMarkers?.size) return sanitizeUnmaskedText(text);

  let output = "";
  let offset = 0;
  for (const { 0: marker, index } of text.matchAll(CODE_PLACEHOLDER_RE)) {
    if (!codeMarkers.has(marker)) continue;
    output += sanitizeUnmaskedText(text.slice(offset, index)) + marker;
    offset = index + marker.length;
  }
  return output + sanitizeUnmaskedText(text.slice(offset));
}
