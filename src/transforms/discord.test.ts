import { describe, expect, it } from "vitest";
import {
  formatLinks,
  replaceSeparators,
  normalizeMarkdownHeadings,
  formatBlockquotes,
  stripInlineCodeInMarkdownTables,
  wrapBoldWithBackticks,
} from "./discord.js";

describe("message-linter discord formatters (formatLinks)", () => {
  it("wraps standard markdown links in angle brackets", () => {
    const input = "Check this [Google](https://google.com) link.";
    const expected = "Check this [Google](<https://google.com>) link.";
    expect(formatLinks(input)).toBe(expected);
  });

  it("handles URLs with parentheses", () => {
    const input = "Wiki: [Link](https://en.wikipedia.org/wiki/Link_(film))";
    const expected =
      "Wiki: [Link](<https://en.wikipedia.org/wiki/Link_(film)>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves link titles outside angle brackets", () => {
    const input = '[Example](https://example.com "my title")';
    const expected = '[Example](<https://example.com> "my title")';
    expect(formatLinks(input)).toBe(expected);
  });

  it("does not wrap links that are already wrapped", () => {
    const input = "[Already](<https://example.com>)";
    const expected = "[Already](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("works with multiple links in one string", () => {
    const input = "[A](https://a.com) and [B](https://b.com)";
    const expected = "[A](<https://a.com>) and [B](<https://b.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips scheme from URL-like link label text", () => {
    const input = "[https://example.com](https://example.com)";
    const expected = "[example.com](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("keeps non-URL label text unchanged", () => {
    const input = "[Visit https://example.com](https://example.com)";
    const expected = "[Visit https://example.com](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips scheme from URL-like label with path and query", () => {
    const input =
      "[http://example.com/path/to/page?q=1&x=y](http://example.com/path/to/page?q=1&x=y)";
    const expected =
      "[example.com/path/to/page?q=1&x=y](<http://example.com/path/to/page?q=1&x=y>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("URL-encodes query strings with spaces and CJK characters", () => {
    const input =
      "[肯德基 北投光明餐廳](https://www.google.com/maps/dir/?api=1&destination=肯德基 北投光明餐廳)";
    const expected =
      "[肯德基 北投光明餐廳](<https://www.google.com/maps/dir/?api=1&destination=%E8%82%AF%E5%BE%B7%E5%9F%BA%20%E5%8C%97%E6%8A%95%E5%85%89%E6%98%8E%E9%A4%90%E5%BB%B3>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips angle brackets from URL-like label text", () => {
    const input = "[<https://example.com>](https://example.com)";
    const expected = "[example.com](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips angle brackets with path from URL-like label text", () => {
    const input =
      "[<https://example.com/path/to/page?q=1>](https://example.com/path/to/page?q=1)";
    const expected =
      "[example.com/path/to/page?q=1](<https://example.com/path/to/page?q=1>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips emojis from label text", () => {
    const input = "[🎉 Check this link](https://example.com)";
    const expected = "[Check this link](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips multiple emojis from label text", () => {
    const input = "[🔥🎉🚀 Hot link](https://example.com)";
    const expected = "[Hot link](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips angle brackets, scheme, and emojis together", () => {
    const input = "[🎉 <https://example.com>](https://example.com)";
    const expected = "[example.com](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("strips emojis that appear after text", () => {
    const input = "[Click here 🔗](https://example.com)";
    const expected = "[Click here](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("handles label with only emojis (results in empty label)", () => {
    const input = "[🎉🔥🚀](https://example.com)";
    const expected = "[](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("does not strip emojis from non-URL-like labels that are not at start or end", () => {
    const input = "[Visit 🎉 our site](https://example.com)";
    const expected = "[Visit our site](<https://example.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves emojis outside the markdown link", () => {
    const input = "🎉 [Check this](https://example.com) 🔥";
    const expected = "🎉 [Check this](<https://example.com>) 🔥";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves angle brackets outside the markdown link", () => {
    const input = "See <https://raw-url.com> and [Google](https://google.com)";
    const expected =
      "See <https://raw-url.com> and [Google](<https://google.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves scheme text outside the markdown link", () => {
    const input = "Use https:// directly with [click](https://google.com)";
    const expected = "Use https:// directly with [click](<https://google.com>)";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves all non-link content with emojis, angle brackets, and schemes", () => {
    const input =
      "[<https://link.com>](<https://link.com>) 🚀 <ftp://files.com> mailto:test@x.com";
    const expected =
      "[link.com](<https://link.com>) 🚀 <ftp://files.com> mailto:test@x.com";
    expect(formatLinks(input)).toBe(expected);
  });

  it("preserves emoji and <> adjacent to but not inside markdown link", () => {
    const input = "🎉[link](https://example.com)🔥 <not-a-link>";
    const expected = "🎉[link](<https://example.com>)🔥 <not-a-link>";
    expect(formatLinks(input)).toBe(expected);
  });
});

describe("message-linter discord formatters (replaceSeparators)", () => {
  it("replaces ─── separators with ~~...~~", () => {
    const input = "Hello\n───\nWorld";
    const expected = "Hello\n~~　　　　　　　　　　　　　　　~~\nWorld";
    expect(replaceSeparators(input)).toBe(expected);
  });

  it("replaces --- separators with ~~...~~", () => {
    const input = "Hello\n---\nWorld";
    const expected = "Hello\n~~　　　　　　　　　　　　　　　~~\nWorld";
    expect(replaceSeparators(input)).toBe(expected);
  });

  it("replaces multiple separators", () => {
    const input = "A\n───\nB\n---\nC";
    const expected =
      "A\n~~　　　　　　　　　　　　　　　~~\nB\n~~　　　　　　　　　　　　　　　~~\nC";
    expect(replaceSeparators(input)).toBe(expected);
  });

  it("does not replace separators without newlines", () => {
    const input = "Hello ─── World";
    expect(replaceSeparators(input)).toBe(input);
  });

  it("does not replace at start without leading newline", () => {
    const input = "───\nWorld";
    expect(replaceSeparators(input)).toBe(input);
  });

  it("does not replace at end without trailing newline", () => {
    const input = "Hello\n───";
    expect(replaceSeparators(input)).toBe(input);
  });
});

describe("message-linter discord formatters (normalizeMarkdownHeadings)", () => {
  it("shifts down so min becomes H1 when minLevel is H2", () => {
    const input = "## Sub\n### H3\n#### H4";
    const output = normalizeMarkdownHeadings(input);
    expect(output).toBe("# Sub\n## H3\n### H4");
  });

  it("only caps H4+ to H3 when minLevel is H1", () => {
    const input = "# Title\n## Sub\n#### H4";
    const output = normalizeMarkdownHeadings(input);
    expect(output).toBe("# Title\n## Sub\n### H4");
  });

  it("shifts down by 2 and caps to H3 when minLevel is H3", () => {
    const input = "### H3\n#### H4\n##### H5";
    const output = normalizeMarkdownHeadings(input);
    expect(output).toBe("# H3\n## H4\n### H5");
  });

  it("leaves H3 and below untouched when no H4+ exist", () => {
    const input = "# Title\n## Sub\n### H3";
    const output = normalizeMarkdownHeadings(input);
    expect(output).toBe("# Title\n## Sub\n### H3");
  });
});

describe("message-linter discord formatters (formatBlockquotes)", () => {
  it("keeps bare > valid on empty continuation lines", () => {
    const input = "> Hi\n>\n> Next";
    const output = formatBlockquotes(input);
    expect(output).toBe("> Hi\n> \u200B\n> Next");
  });

  it.each([
    [
      "at EOF",
      "> 4 Clusters · 5 Instances · 8 Databases\n>",
      "> 4 Clusters · 5 Instances · 8 Databases",
    ],
    ["with trailing spaces", "> Quote\n>   ", "> Quote"],
    ["across consecutive empty lines", ">Quote\n>\n> \t\n>", "> Quote"],
    [
      "before prose",
      "> Quote\n>\n\nNext paragraph\n> New quote",
      "> Quote\n\nNext paragraph\n> New quote",
    ],
    ["with CRLF and a final newline", "> Quote\r\n>\r\n> \r\n", "> Quote\r\n"],
  ])("removes trailing empty quote lines %s", (_, input, expected) => {
    expect(formatBlockquotes(input)).toBe(expected);
  });

  it("keeps consecutive empty lines inside a quote", () => {
    expect(formatBlockquotes("> Hi\n>\n>   \n> Next")).toBe(
      "> Hi\n> \u200B\n> \u200B\n> Next",
    );
  });

  it.each([">", "Plain text\n>   "])(
    "leaves an isolated greater-than sign untouched in %j",
    (input) => {
      expect(formatBlockquotes(input)).toBe(input);
    },
  );

  it("keeps a quoted multiline inline code span before a trailing marker", () => {
    const code = "`first\n> code\n>   \nlast`";
    expect(formatBlockquotes(`> Before\n>${code}\n>`)).toBe(
      `> Before\n> ${code}`,
    );
  });

  it("adds space after > when content starts immediately", () => {
    const input = ">text";
    const output = formatBlockquotes(input);
    expect(output).toBe("> text");
  });

  it("leaves already-correct blockquotes alone", () => {
    const input = "> line 1\n> line 2\n> line 3";
    const output = formatBlockquotes(input);
    expect(output).toBe("> line 1\n> line 2\n> line 3");
  });

  it("preserves nested blockquotes and Discord multiline quote markers", () => {
    const input = "> Outer\n>> Inner\n>>\n>>Next\n>>> Multiline";
    expect(formatBlockquotes(input)).toBe(input);
  });

  it("preserves quote markers inside fenced code blocks", () => {
    const fence = "```text\n>\n>literal\n```";
    const input = `>before\n${fence}\n>after`;

    expect(formatBlockquotes(input)).toBe(`> before\n${fence}\n> after`);
  });

  it("only formats original line starts after multiline inline code", () => {
    const input = "`line1\nline2`>literal\n>outside";
    expect(formatBlockquotes(input)).toBe("`line1\nline2`>literal\n> outside");
  });

  it("does not touch > inside regular text", () => {
    const input = "5 > 3 and 2 < 4";
    const output = formatBlockquotes(input);
    expect(output).toBe("5 > 3 and 2 < 4");
  });
});

describe("message-linter discord formatters (wrapBoldWithBackticks)", () => {
  it("converts backtick-wrapped bold to bold-wrapped backticks", () => {
    const input = "`**文字**`";
    const expected = "**`文字`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("converts English backtick-wrapped bold", () => {
    const input = "`**hello world**`";
    const expected = "**`hello world`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("handles multiple backtick-wrapped bold segments", () => {
    const input = "`**foo**` and `**bar**`";
    const expected = "**`foo`** and **`bar`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("does not double-wrap when already correctly formatted", () => {
    const input = "**`文字`**";
    const expected = "**`文字`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("preserves multiple correctly formatted segments on the same line", () => {
    const input = "- **`edit-article`** and **`humanizer`**";
    expect(wrapBoldWithBackticks(input)).toBe(input);
  });

  it("preserves multiple correctly formatted segments across lines", () => {
    const input = ["- **`edit-article`**", "- **`humanizer`**"].join("\n");
    expect(wrapBoldWithBackticks(input)).toBe(input);
  });

  it("only converts misplaced segments when formats are mixed", () => {
    const input = "**`correct`** and `**misplaced**` and **`also-correct`**";
    const expected = "**`correct`** and **`misplaced`** and **`also-correct`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("is idempotent after converting misplaced segments", () => {
    const input = "`**first**` and `**second**`";
    const converted = wrapBoldWithBackticks(input);
    expect(wrapBoldWithBackticks(converted)).toBe(converted);
  });

  it("ignores non-wrapped bold text", () => {
    const input = "**bold**";
    const expected = "**bold**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("ignores inline code without bold", () => {
    const input = "`just code`";
    const expected = "`just code`";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("handles mixed content on same line", () => {
    const input = "prefix `**bold**` suffix";
    const expected = "prefix **`bold`** suffix";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("handles CJK characters in backtick-wrapped bold", () => {
    const input = "`**這是粗體文字**`";
    const expected = "**`這是粗體文字`**";
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });

  it("does not affect placeholders", () => {
    const input = `\uE000CODE_0\uE000`;
    const expected = `\uE000CODE_0\uE000`;
    expect(wrapBoldWithBackticks(input)).toBe(expected);
  });
});

describe("message-linter discord formatters (stripInlineCodeInMarkdownTables)", () => {
  it("strips inline code markers from markdown table cells", () => {
    const input = [
      "| 幽靈技能 | 被引用的意圖檔案 |",
      "|---|---|",
      "| `api-and-interface-design` | `architecture-design.md` |",
      "| `clawscan` | `skill-lifecycle.md` |",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(
      [
        "| 幽靈技能 | 被引用的意圖檔案 |",
        "|---|---|",
        "| api-and-interface-design | architecture-design.md |",
        "| clawscan | skill-lifecycle.md |",
      ].join("\n"),
    );
  });

  it("leaves inline code outside markdown tables alone", () => {
    const input = "Use `api-and-interface-design` outside a table.";
    expect(stripInlineCodeInMarkdownTables(input)).toBe(input);
  });

  it("leaves table-like content inside fenced code blocks alone", () => {
    const input = [
      "```md",
      "| Skill | File |",
      "|---|---|",
      "| `api-and-interface-design` | `architecture-design.md` |",
      "```",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(input);
  });

  it("does not treat pipe-containing paragraphs after a table as table rows", () => {
    const input = [
      "| Skill | File |",
      "|---|---|",
      "| `api-and-interface-design` | `architecture-design.md` |",
      "Run `npm list | filter foo` after the table.",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(
      [
        "| Skill | File |",
        "|---|---|",
        "| api-and-interface-design | architecture-design.md |",
        "Run `npm list | filter foo` after the table.",
      ].join("\n"),
    );
  });

  it("keeps fence tracking stable when another fence marker appears inside code", () => {
    const input = [
      "```md",
      "~~~",
      "| Ignored | Row |",
      "|---|---|",
      "| `inside-code` | `kept.md` |",
      "```",
      "| Skill | File |",
      "|---|---|",
      "| `api-and-interface-design` | `architecture-design.md` |",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(
      [
        "```md",
        "~~~",
        "| Ignored | Row |",
        "|---|---|",
        "| `inside-code` | `kept.md` |",
        "```",
        "| Skill | File |",
        "|---|---|",
        "| api-and-interface-design | architecture-design.md |",
      ].join("\n"),
    );
  });

  it("supports single-dash markdown table delimiters", () => {
    const input = [
      "| Skill | File |",
      "| - | - |",
      "| `api-and-interface-design` | `architecture-design.md` |",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(
      [
        "| Skill | File |",
        "| - | - |",
        "| api-and-interface-design | architecture-design.md |",
      ].join("\n"),
    );
  });

  it("strips multi-backtick inline code markers from table cells", () => {
    const input = [
      "| Skill | File |",
      "|---|---|",
      "| ``api-and-interface-design`` | ``architecture-design.md`` |",
    ].join("\n");

    expect(stripInlineCodeInMarkdownTables(input)).toBe(
      [
        "| Skill | File |",
        "|---|---|",
        "| api-and-interface-design | architecture-design.md |",
      ].join("\n"),
    );
  });
});
