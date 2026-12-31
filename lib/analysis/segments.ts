export type Span = { at: number; quote: string };
// Match delimiters against a UTF-16 length-preserving mask. Always slice the original.
export function splitOutside(text: string, separator: RegExp): Span[] {
  const stack: string[] = [];
  const close: Record<string, string> = {
    "(": ")",
    "[": "]",
    "{": "}",
    "“": "”",
    '"': '"',
    "‘": "’",
    "'": "'",
  };
  let mask = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i],
      protectedBefore = stack.length > 0;
    if (ch === stack.at(-1)) stack.pop();
    else if (close[ch] && !(ch === "'" && /\w/.test(text[i - 1] || "")))
      stack.push(close[ch]);
    mask += protectedBefore || stack.length ? "_" : ch;
  }
  mask = mask.replace(
    /https?:\/\/[^\s]+(?<![.,;!?])|\b(?:e\.g|i\.e|Mr|Mrs|Dr|Prof|etc)\.|(?:\d,\d)/gi,
    (m) => "_".repeat(m.length),
  );
  const result: Span[] = [];
  function emit(end: number) {
    const raw = text.slice(start, end);
    const quote = raw.trim();
    if (quote)
      result.push({ at: start + raw.length - raw.trimStart().length, quote });
  }
  let start = 0;
  for (const m of mask.matchAll(separator)) {
    emit(m.index!);
    start = m.index! + m[0].length;
  }
  emit(text.length);
  return result;
}
export const listItems = (s: string) =>
  splitOutside(s, /,|\b(?:and|or|nor|plus)\b/gi);
export function segment(line: string) {
  return splitOutside(
    line,
    /^\s*(?:[-*•]|\d+[.)])\s+|[.!?](?=\s|$)|[;—！？。；]|,\s*(?=(?:no(?! (?:more|later|less) than)|without|exclude|do not|don['’]t)\b)|\b(?:but(?!\s+is no longer required)|however|instead|and (?=(?:we |i |also )?(?:build|fix|write|redesign|create|need|want|add|design|manage|migrate|edit|provide|send|translate|audit|review|include|deliver|photograph|configure|assess|automate|document|optimize|migrate|train|test|analyze)\b))\b/gi,
  );
}
const prefix =
  /\b(?:no longer (?:need|want|require)|no(?! (?:longer required|problem|worries|later|more|less|existing|current|access|idea|need to))|without(?! sacrificing)|neither|except|exclude|omit|(?:do not|don['’]t|never|not) (?:need|want|include|build|modify|touch|change|add|provide|support|implement|require))\s+/i;
const ending =
  /\s+(?:(?:is|are|was|were|will be)\s+)?(?:excluded|not (?:needed|required|in scope|part of (?:this|the) scope)|out of scope|no longer required|for (?:a )?later phase|in phase (?:2|two)|later)\s*$/i;
export function exclusions({ at, quote }: Span) {
  if (
    /\b(?:not without|not only|don['’]t not|no existing|have no|there is no|no later than|no more than|without sacrificing)\b/i.test(
      quote,
    )
  )
    return [];
  const p = prefix.exec(quote),
    end = ending.exec(quote);
  const leave = /\bleave\s+(.+?)\s+unchanged\b/i.exec(quote);
  if (!p && !end && !leave) return [];
  if (p && /^only$/i.test(quote.slice(p.index + p[0].length).trim())) return [];
  let raw =
    leave?.[1] ?? quote.slice(p ? p.index + p[0].length : 0, end?.index);
  raw = raw
    .replace(
      /^(?:(?:we|i) (?:need|want|require|may add|might add) |(?:add|include|build) )/i,
      "",
    )
    .split(
      /,\s*(?:please |we |include |add )|\s+and (?:we |please |add |include |with )/i,
    )[0];
  const start = quote.indexOf(raw, p ? p.index + p[0].length : 0);
  if (start < 0 || !raw) return [];
  return listItems(raw).flatMap((s) => {
    const obj = s.quote
      .replace(/^(?:no |the |our |any )+/i, "")
      .replace(
        /\s+(?:yet|for now|in phase one|was previously requested(?: but)?)$/i,
        "",
      )
      .trim();
    return obj &&
      !/^(?:not|it|this|that|everything|only|more|later|in phase)\b/i.test(obj)
      ? [
          {
            quote: obj,
            at: at + start + s.at + s.quote.indexOf(obj),
            future: /\b(?:later|phase (?:two|2)|yet|for now)\b/i.test(quote),
          },
        ]
      : [];
  });
}
