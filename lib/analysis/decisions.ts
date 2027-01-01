import { supplied } from "./background";
import { services, type Service } from "./intent";
import type { Gap } from "./context";
import type { VerifiedFinding, Priority } from "../contracts";
// Service, decision, question, evidence resolving it, optional relevance gate, priority.
type Decision = [Service[], string, string, RegExp, RegExp?, Priority?];
const rules: Decision[] = [
  [
    ["photography"],
    "Shoot volume",
    "How many products need shooting, and how many finished views per product?",
    /\d+ (?:photos|images|views) per (?:item|product)/i,
  ],
  [
    ["photography"],
    "Shoot setup",
    "Where will the shoot happen and who provides styling or models?",
    /studio provided|on location at/i,
    undefined,
    "high",
  ],
  [
    ["photography", "visualization"],
    "Image handoff",
    "What resolution, retouching and file formats do you need?",
    /\d+\s*[x×]\s*\d+.{0,30}(?:jpg|png|tiff)/i,
    undefined,
    "high",
  ],
  [
    ["visualization"],
    "Views and inputs",
    "Which views should be rendered and what models or drawings are available?",
    /views? (?:are|:)/i,
  ],
  [
    ["audio"],
    "Audio workload",
    "What are the source and target runtimes and how many episodes are involved?",
    /\d+ episodes.{0,60}\d+ minutes/i,
  ],
  [
    ["assessment"],
    "Review boundary",
    "Which parts should be reviewed and what should the final report cover?",
    /scope defined in|review scope:/i,
  ],
  [
    ["documentation"],
    "Documentation coverage",
    "Which interfaces and user journeys must the documentation cover?",
    /documentation scope:/i,
  ],
  [
    ["documentation", "assessment"],
    "Inputs and access",
    "What existing materials or access will be available for review?",
    /access provided|files attached/i,
    undefined,
    "high",
  ],

  [
    ["translation"],
    "Word count",
    "How many words need translation in each target language?",
    /\d+ words?/i,
  ],
  [
    ["translation"],
    "Source files",
    "Which editable source files or reference glossaries can you supply?",
    /files attached|glossary provided/i,
    undefined,
    "high",
  ],
  [
    ["repair", "maintenance", "migration", "performance"],
    "System access",
    "What stack is running and can we inspect the repository and staging environment?",
    /\b(?:repository|repo|staging) access (?:provided|granted|available)\b/i,
  ],
  [
    ["repair", "performance"],
    "Reproduction steps",
    "Which steps reproduce the failure, and are logs available?",
    /steps to reproduce:|reproduce by|logs attached/i,
  ],
  [
    ["migration"],
    "Migration boundary",
    "Which systems and data must move, and what downtime is acceptable?",
    /downtime (?:of|is)|zero downtime/i,
  ],
  [
    ["design", "redesign"],
    "Screen count and flows",
    "Which screens and user journeys need design work?",
    /\d+ (?:screens|flows|views)/i,
  ],
  [
    ["design", "redesign"],
    "Design assets",
    "Do you have editable files and a design system we should reuse?",
    /figma (?:link|files?) (?:provided|attached)|no existing designs/i,
    undefined,
    "high",
  ],
  [
    ["design", "redesign"],
    "Prototype and handoff",
    "Do you need static layouts or an interactive prototype for developer handoff?",
    /static layouts?|interactive prototype/i,
    undefined,
    "high",
  ],
  [
    ["copywriting"],
    "Copy volume",
    "How many pages or pieces do you need and how long should each be?",
    /\d+ (?:words|articles|pages|posts)/i,
  ],
  [
    ["copywriting", "marketing"],
    "Audience and research",
    "Who is the audience and what research materials will you supply?",
    /audience (?:is|:)|targeting |research provided/i,
    undefined,
    "high",
  ],
  [
    ["copywriting"],
    "Editorial direction",
    "What tone and search terms should guide the copy?",
    /brand voice (?:is|:)|keywords (?:are|provided)/i,
    undefined,
    "medium",
  ],
  [
    ["video", "motion"],
    "Footage volume",
    "How much raw footage needs review?",
    /(?:footage.{0,20}\d+ (?:hours?|mins?|minutes?)|\d+ (?:hours?|minutes?) of (?:raw )?footage)/i,
    /footage|edit|clips|reel/i,
  ],
  [
    ["video", "motion"],
    "Final video duration",
    "How many final cuts do you need and how long should they be?",
    /\d+[ -](?:min(?:ute)?|sec(?:ond)?)[ -](?:cut|reel|video)|final.{0,15}\d+ (?:seconds|minutes)/i,
  ],
  [
    ["video", "motion"],
    "Output formats",
    "Which platforms and aspect ratios should the exports fit?",
    /\d+:\d+|vertical only|landscape only/i,
    undefined,
    "high",
  ],
  [
    ["video", "motion"],
    "Usage rights",
    "Who clears music and footage rights?",
    /licensed assets|royalty.free only/i,
    /music|soundtrack|stock/i,
    "high",
  ],
  [
    ["branding"],
    "Brand deliverables",
    "Which brand assets and file formats are in the final handoff?",
    /\b(?:svg|png|eps|pdf|psd)\b/i,
  ],
  [
    ["branding"],
    "Packaging variants",
    "How many product variants need packaging and are dielines available?",
    /dielines (?:provided|attached)/i,
    /packag|labels/i,
  ],
  [
    ["branding"],
    "Print specifications",
    "What dimensions and printer specifications apply?",
    /\d+\s*(?:mm|cm|inches)|print specs provided/i,
    /print|brochure|packag/i,
    "high",
  ],
  [
    ["social", "marketing"],
    "Posting cadence",
    "How many posts and other pieces of content do you need each week or month?",
    /\d+ posts? (?:per|a|each) (?:week|month)/i,
  ],
  [
    ["social"],
    "Community management",
    "Should we create assets, publish supplied posts or also manage replies?",
    /publishing only|no replies|manage replies/i,
    undefined,
    "high",
  ],
  [
    ["social", "marketing"],
    "Advertising responsibility",
    "Who manages ad spend and performance reports?",
    /organic only|no paid ads/i,
    /ads|advertis|paid campaigns/i,
    "high",
  ],
  [
    ["commerce"],
    "Product import",
    "How many products and variants will be imported, and in what format?",
    /\d+ (?:skus|products).{0,25}csv/i,
    /shopify|migrat|product|catalog|import/i,
  ],
  [
    ["commerce"],
    "Theme customisation",
    "Should we configure an existing theme or design a custom storefront?",
    /use (?:the )?.{1,30}theme|custom theme/i,
    /shopify|theme|storefront/i,
    "high",
  ],
  [
    ["commerce"],
    "Shipping and tax regions",
    "Where do you ship and which tax rules apply?",
    /domestic only|tax regions:|no shipping/i,
    /shipping|deliver|shopify/i,
    "high",
  ],
  [
    ["analytics", "dashboard", "automation"],
    "Data quality",
    "Can you share sample data so we can assess cleanup and volume?",
    /cleaned data|sample (?:data|file) attached/i,
    /data|excel|sheet|csv|analytics/i,
    "high",
  ],
  [
    ["analytics", "dashboard"],
    "Reporting contract",
    "Which metrics, refresh schedule and viewer permissions are required?",
    /kpis:|metrics are/i,
    /analytics|reports?|reporting|metrics?|kpis?|charts?|statistics|data visuali[sz]ation/i,
    "high",
  ],
  [
    ["ai"],
    "Escalation",
    "When should the assistant hand the conversation to a person?",
    /no (?:human )?(?:handoff|escalation)|handoff when/i,
    /chatbot|assistant/i,
    "high",
  ],
  [
    ["ai"],
    "Booking integration",
    "Which calendar or scheduling service should receive bookings?",
    /calendly|google calendar/i,
    /book|appointment/i,
    "high",
  ],
  [
    ["ai"],
    "API costs",
    "Who supplies the provider account and pays usage charges?",
    /client pays|our api key/i,
    undefined,
    "medium",
  ],
  [
    ["presentation"],
    "Slide count",
    "How many slides should the deck contain?",
    /\d+ slides?/i,
  ],
  [
    ["presentation"],
    "Content responsibility",
    "Will you supply the slide copy or should we develop the story?",
    /(?:supply|provide|send).{0,30}(?:copy|text|content)|copy ready/i,
  ],
  [
    ["presentation"],
    "Audience and format",
    "Who will see the presentation and what editable format do you need?",
    /audience is|powerpoint only/i,
    undefined,
    "high",
  ],
  [
    ["consultation"],
    "Consultation outcome",
    "What decision should this consultation help you make?",
    /decision is/i,
  ],
  [
    [
      "branding",
      "presentation",
      "design",
      "redesign",
      "copywriting",
      "video",
      "motion",
    ],
    "Revision rounds",
    "How many rounds of revisions are included?",
    /\b(?:\d+|one|two|three|no) revisions?\b/i,
    undefined,
    "medium",
  ],
];
export function decisions(
  work: Service[],
  facts: VerifiedFinding[],
  text: string,
) {
  const gaps: Gap[] = [];
  const evidence = facts
    .filter((f) => f.status === "confirmed")
    .map((f) => f.quote)
    .join("\n");
  const coverage = supplied(evidence);
  const established: Record<string, boolean> = {
    "Revision rounds": coverage.revisions,
    "Print specifications": coverage.sizes && coverage.quality,
    "Brand deliverables": coverage.format,
    "Posting cadence": coverage.cadence,
    "Content responsibility": coverage.materialSource,
  };
  for (const [
    jobs,
    title,
    question,
    answered,
    when,
    priority = "critical",
  ] of rules) {
    const job = jobs.find((j) => work.includes(j));
    if (
      job === "social" &&
      title === "Community management" &&
      coverage.materialSource
    )
      continue;
    if (
      !job ||
      (job === "consultation" && /\b(?:appointments?|doctors?|patients?|booking|consultation fee)\b/i.test(text) &&
        !/\b(?:need|want|provide|hire).{0,20}(?:consulting|consultancy|advisory)\b/i.test(text)) ||
      established[title] ||
      answered.test(evidence) ||
      (when && !when.test(text))
    )
      continue;
    const parent = facts.find(
      (f) =>
        f.status !== "excluded" &&
        (services[job].test(f.quote) ||
          (job === "social" &&
            /instagram|linkedin|facebook|tiktok/i.test(f.quote))),
    );
    if (!parent) continue;
    gaps.push({
      title,
      question,
      priority,
      parent,
      topic: title === "API costs" ? "budget" : title === "Escalation" ? "features" : "deliverables",
      method: "engagement rule",
      kind: "missing",
      impact: title === "API costs" ? "Provider fees affect the ongoing budget." : title === "Escalation" ? "Define how unresolved requests reach a person." : title + " affects the work needed for " + job + ".",
    });
  }
  if (work.includes("social") && !coverage.materialSource) {
    const parent = facts.find((f) =>
      /instagram|linkedin|facebook|tiktok|social media/i.test(f.quote),
    );
    if (parent)
      gaps.push({
        parent,
        title: "Content creation responsibility",
        question: "Who supplies the copy, images and video for each post?",
        topic: "content",
        impact: "Production effort changes the recurring price.",
        priority: "critical",
        kind: "missing",
        method: "engagement rule",
      });
  }
  return gaps;
}
