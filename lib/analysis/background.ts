import { clauses, materials } from "./intent";
import { measurements, quantities } from "./facts";
const goals =
  /\b(?:to (?:grow|increase|boost|improve|raise)|so (?:we|it)|(?:want|need) (?:more|better)|tells? a (?:better|stronger))\b.+/i;
const preferences =
  /\b(?:good vibes|(?:look|feel|be) (?:way |much )?(?:\w+er|more \w+)|we prefer|ideally|our preference)\b[^,;]*/i;
export function backgroundNotes(text: string) {
  const notes: {
    role: string;
    quote: string;
    start: number;
    end: number;
    lineId: number;
  }[] = [];
  for (const [i, m] of [
    ...text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g),
  ].entries()) {
    for (const { at, quote } of clauses(m[0].trimEnd())) {
      function add(role: string, q: string) {
        const start = m.index! + at + quote.indexOf(q);
        notes.push({
          role,
          quote: q,
          start,
          end: start + q.length,
          lineId: i + 1,
        });
      }
      if (
        /\b(?:already have|have no|filmed|currently use|we built|we have .{0,20}raw|our current|feels outdated|files are)\b/i.test(
          quote,
        )
      )
        add(
          materials.test(quote) ? "existing asset" : "existing system",
          quote,
        );
      const goal = goals.exec(quote);
      if (goal) add("business objective", goal[0]);
      const preference = preferences.exec(quote);
      if (preference) add("subjective preference", preference[0]);
      if (/\b(?:Next|Node|Vue|React)\.js\b|\.NET\b/i.test(quote))
        add("technology", quote);
    }
  }
  return notes;
}
export function supplied(s: string) {
  const q = quantities(s);
  const specs = measurements(s);
  return {
    volume: q.some((v) =>
      /product|image|video|screen|slide|page|post|word|article|flyer/.test(
        v.unit,
      ),
    ),
    cadence: q.some(
      (v) => !!v.frequency && /video|post|article|image/.test(v.unit),
    ),
    materialSource:
      /\b(?:i|we|client|you) (?:will )?(?:suppl(?:y|ies)|provide[sd]?|create|write|send)\b/i.test(
        s,
      ) && materials.test(s),
    revisions: q.some((v) => v.unit === "revision"),
    sizes:
      specs.some((v) => /^A\d$|[×x]/i.test(v)) ||
      /\d+\s*(?:mm|cm|inches)/i.test(s),
    format: specs.some((v) => /pdf|png|svg|eps/i.test(v)),
    quality: q.some((v) => v.unit === "dpi"),
    bleed: specs.some((v) => /bleed/i.test(v)),
  };
}
