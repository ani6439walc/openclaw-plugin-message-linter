export type MarkdownCodeMask = {
  maskedText: string;
  markers: ReadonlySet<string>;
  restore: (input: string) => string;
};
