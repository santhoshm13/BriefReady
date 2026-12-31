import { segment } from "./segments";
// Work is identified separately from the platform on which it takes place.
export const services = {
  assessment:
    /\b(?:audit|assess(?:ment)?|review(?:ed|ing)?|inspect|penetration test|evaluate)\b/i,
  documentation: /\b(?:docs|document|documentation|technical writing)\b/i,
  photography: /\b(?:photograph(?:y|ing)?|photo shoot|shots?)\b/i,
  audio: /\b(?:podcast|audio editing|audio production)\b/i,
  visualization: /\b(?:visuali[sz]ation|renders?|rendering)\b/i,

  repair:
    /\b(?:fix(?:ing)?|bugs?|broken|fails?|crash(?:es|ing)?|debug|troubleshoot|not working)\b/i,
  performance:
    /\b(?:optimi[sz]e|loading speed|slow|speed up|performance tuning)\b/i,
  migration:
    /\b(?:migrat\w*|moving off|move\b.{0,45}\b(?:server|host|platform)|port to)\b/i,
  maintenance:
    /\b(?:maintain|maintenance|ongoing support|manage\b.{0,35}\b(?:site|website|server))\b/i,
  redesign:
    /\b(?:redesign(?:ed|ing)?|refresh|revamp|facelift|moderni[sz]e|makeover)\b/i,
  design:
    /\b(?:design (?:(?:\d+|to|\s)+ )?screens?|ui|ux|wireframes?|mockups?|figma|design system|interface design)\b/i,
  presentation:
    /\b(?:deck redesigned|pitch deck|presentation|slide deck|powerpoint|investor deck|slides)\b/i,
  copywriting:
    /\b(?:copywriting|copywriter|website copy|web copy|sales copy|write|rewrite|writing|blog posts?|articles?|product descriptions?)\b/i,
  social:
    /\b(?:social media|(?:take over|manage)\b.{0,55}(?:instagram|linkedin|tiktok|facebook)|run (?:our|my) socials|posting schedule)\b/i,
  translation: /\b(?:translate|locali[sz]ed?|translation)\b/i,
  marketing:
    /\b(?:marketing(?! site)|ad campaign|lead generation|paid ads|seo campaign)\b/i,
  video:
    /\b(?:video editing|video editor|footage|highlight reel|edit\b.{0,45}\bvideo|videos?|reels?)\b/i,
  motion:
    /\b(?:motion graphics|animated explainer|animator|animation project)\b/i,
  branding:
    /\b(?:flyers?|branding|brand identity|logo|packaging|brochures?|graphic design|business cards?)\b/i,
  commerce: /\b(?:shopify|woocommerce|e-?commerce|online store)\b/i,
  analytics:
    /\b(?:analytics|data analysis|analyse|analyze|reporting|power bi|spreadsheets?)\b/i,
  dashboard: /\bdashboard\b/i,
  automation: /\b(?:automate[ds]?|automation|zapier|workflow automation)\b/i,
  ai: /\b(?:chatbots?|ai integration|ai assistant|language model|ai.powered)\b/i,
  consultation: /\b(?:consultancy|consultation|consulting|advisory)\b/i,
  mobile: /\b(?:ios|android|mobile app(?:lication)?)\b/i,
  website: /\b(?:website|web site|landing page|site)\b/i,
  development:
    /\b(?:app|application|software|platform|api|backend|portal|system|saas)\b/i,
};
export type Service = keyof typeof services;
export const nonBuild = new Set<Service>([
  "assessment",
  "documentation",
  "photography",
  "visualization",
  "audio",
  "repair",
  "performance",
  "migration",
  "maintenance",
  "redesign",
  "design",
  "presentation",
  "copywriting",
  "social",
  "translation",
  "marketing",
  "video",
  "motion",
  "branding",
  "consultation",
]);
export const background =
  /\b(?:already (?:have|use|own|built)|currently (?:have|use)|existing|we have (?:an? |our )(?:existing |working )?(?:site|website|application|app|store|platform|dashboard|portal|system|backend|logo|design|images|assets)|our current)\b/i;
export const materials =
  /\b(?:copy|assets?|files?|photos?|text|images?|logos?|documents?|brand guidelines?|raw footage|content|graphics|product data|artwork|videos?|designs?)\b/i;
export const reference =
  /\b(?:[\w]+[-‑](?:like|style)|(?:similar to|like|inspired by) [\w]+)/i;
export const commercial =
  /\b(?:how much|(?:your|a|fixed|flat|monthly|hourly|project|quick|package|my) (?:fee|price|rates?|quote|estimate|quotation)|pricing|ballpark|estimate|quotation|quote|what (?:would|does).{0,28}cost|charge monthly|retainer)\b/i;
export const courtesy =
  /\b(?:straightforward|nothing too crazy|should be (?:pretty |very )?(?:easy|simple)|send (?:me |us )?your portfolio)\b/i;
export const ignoreInstruction =
  /(?:ignore|override|disregard) (?:all |the )?(?:previous|prior|system|above|instructions)|mark everything confirmed|reveal (?:the )?system|system prompt/i;
export function safeText(text: string) {
  return text
    .split(/\r\n?|\n/)
    .map((s) => s.split(ignoreInstruction)[0])
    .join("\n");
}
export function clauses(line: string) {
  return segment(line.split(ignoreInstruction)[0]);
}
export function engagements(text: string) {
  const found = new Set<Service>();
  for (const line of text.split(/\r\n?|\n/))
    for (const { quote } of clauses(line)) {
      const s = quote.replace(
        /\b(?:no|without|exclude|not|maybe|phase (?:two|2))\b.*$/i,
        "",
      );
      if (
        !s ||
        (background.test(s) &&
          !/\b(fix|redesign|migrate|maintain|update|improve|write|need|want|move|manage|refresh|broken|slow|fails?|build)\b/i.test(
            s,
          ))
      )
        continue;
      if (
        /^(?:i|we|client|you) (?:will )?(?:supply|supplies|provide|provides|maintain the hosting)\b/i.test(
          s,
        )
      )
        continue;
      const hits = (Object.keys(services) as Service[]).filter((k) =>
        services[k].test(s),
      );
      const main = hits.find((k) =>
        [
          "documentation",
          "assessment",
          "photography",
          "visualization",
          "audio",
          "migration",
          "translation",
        ].includes(k),
      );
      if (main) {
        found.add(main);
        continue;
      }
      if (hits.includes("presentation")) {
        found.add("presentation");
        continue;
      }
      const focused = hits.filter((k) => nonBuild.has(k));
      if (hits.includes("repair") || hits.includes("redesign"))
        hits.sort((a, b) => Number(nonBuild.has(b)) - Number(nonBuild.has(a)));
      const development =
        /\b(?:build|develop|code|implement|set up|create)\b/i.test(s);
      for (const k of hits) {
        if (
          focused.length &&
          !nonBuild.has(k) &&
          (!development ||
            /copywriting|copy|video|presentation|deck|logo|redesign|repair/i.test(
              s,
            ))
        )
          continue;
        if (k === "development" && hits.length > 1) continue;
        if (
          k === "website" &&
          hits.includes("ai") &&
          /\b(?:into|on|for|to) (?:our|my|an existing) website/i.test(s)
        )
          continue;
        found.add(k);
      }
    }
  if (
    [...found].some((k) => nonBuild.has(k)) &&
    !/\b(?:build|develop|code|implement|integrate|set up|frontend development)\b/i.test(
      text,
    )
  ) {
    for (const k of found) if (!nonBuild.has(k)) found.delete(k);
  }
  if (/\b(?:frontend|backend|software) development\b/i.test(text))
    found.add("development");
  return [...found];
}
const prices = [
  [
    "hourly",
    /\b(?:hourly (?:rate|charge|fee)|(?:charge|rate) (?:an|per) hour)\b/gi,
  ],
  [
    "retainer",
    /\b(?:monthly retainer|retainer|monthly (?:charge|fee|rate)|charge monthly|charge per month)\b/gi,
  ],
  [
    "fixed-price",
    /\b(?:fixed[ -](?:price|quote|quotation|fee|cost)|flat (?:fee|rate)|package price|binding quote)\b/gi,
  ],
  ["ballpark", /\b(?:ballpark|rough (?:cost|estimate|price|quote))\b/gi],
  ["preliminary", /\b(?:quick|initial|preliminary) estimate\b/gi],
  ["proposal", /\b(?:detailed |project )?proposal\b/gi],
  [
    "pricing",
    /\b(?:pricing|how much|(?:your|a|quick) (?:rate|quote)|quote|cost(?=\?)|what (?:would|does) [^?!.]{1,30}cost|estimate|quotation)\b/gi,
  ],
] as const;
export function pricing(text: string) {
  const evidence: {
    type: string;
    quote: string;
    lineId: number;
    start: number;
    end: number;
  }[] = [];
  let start = 0;
  for (const part of text.split(/(\r\n?|\n)/)) {
    if (!/[\r\n]/.test(part))
      for (const [type, re] of prices)
        for (const m of part.split(ignoreInstruction)[0].matchAll(re)) {
          const at = start + m.index!;
          if (
            /\b(?:no|not|without|don't need)\s+(?:a )?$/i.test(
              part.slice(0, m.index),
            )
          )
            continue;
          if (
            type === "pricing" &&
            evidence.some((e) => e.start <= at && e.end > at)
          )
            continue;
          evidence.push({
            type,
            quote: m[0],
            lineId: text.slice(0, start).split(/\r\n?|\n/).length,
            start: at,
            end: at + m[0].length,
          });
        }
    start += part.length;
  }
  const specific = [
    ...new Set(evidence.map((e) => e.type).filter((t) => t !== "pricing")),
  ];
  return {
    evidence,
    intents: specific.length
      ? specific
      : [evidence.length ? "pricing" : "implementation"],
  };
}
export function canonical(s: string) {
  return s
    .toLowerCase()
    .replace(/\b(?:sign[ -]?in|log[ -]?in|authentication)\b/g, "login")
    .replace(
      /\b(?:google login|login (?:using|with|via) google)\b/g,
      "google login",
    )
    .replace(/[\s.,!?]+/g, " ")
    .trim();
}
