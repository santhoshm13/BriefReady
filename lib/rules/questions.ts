import type { ClientQuestion, Topic } from "@/lib/contracts";

export const labels = {
  deliverables: "Deliverables and pages",
  features: "Core features",
  content: "Content ownership",
  timeline: "Timeline",
  budget: "Budget and constraints",
  roles: "Roles and responsibilities",
  acceptance: "Definition of done",
} satisfies Record<Topic, string>;

export const topics = Object.keys(labels) as Topic[];
export type Prompt = Omit<ClientQuestion, "findingId"> & { rank: number };
export function ask(rank: number, question: string, a: string, b: string, c: string): Prompt {
  return { rank, priority: rank < 10 ? "blocker" : "risk", question, options: [a, b, c, "Other"] };
}

export function context(scope: string) {
  const web = /\b(web[- ]?site|site|web ?page|landing page|portfolio|online store|web app|hosting)\b/i.test(
    scope,
  );
  return {
    web,
    logo: !web && /\b(logo|wordmark|brand identity)\b/i.test(scope),
    orders: /\b(?:ordering|(?:place|take|accept|submit|create|receive|make) (?:an? |online )?orders?|online orders?|order (?:food|products|items|meals|online))\b/i.test(scope),
  };
}
export type Context = ReturnType<typeof context>;

export const fulfilment = ask(2, "How will customers receive orders?", "Pickup", "Delivery", "Both");
export const hosting = ask(
  10,
  "Who will arrange hosting and deploy the site?",
  "Client",
  "Builder",
  "Hosting provider",
);
export const pageScope = ask(
  2,
  "Which pages should the first version include?",
  "One landing page",
  "A list of pages",
  "Propose a sitemap",
);
export const revisionLimit = ask(
  12,
  "How many rounds of revisions should we allow?",
  "One round",
  "Two rounds",
  "Quote changes separately",
);
export const relativeTime =
  /\b(today|tomorrow|asap|soon|quickly|urgent(?:ly)?|overnight|(?:next|this) (?:week|month|quarter)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
export const fulfilmentTerms =
  /\b(fulfil+ment|order method|pick[- ]?up|delivery method|standard online ordering)\b/i;

export function missingPrompt(topic: Topic, { web, logo, orders }: Context): Prompt {
  switch (topic) {
    case "deliverables":
      return ask(1, "What should we deliver first?", "One finished item", "A set of items", "A prototype");
    case "features":
      if (logo)
        return ask(
          10,
          "Which logo versions do you need?",
          "Primary only",
          "Colour and monochrome",
          "Full set of variants",
        );
      return web
        ? ask(
            2,
            "What should visitors be able to do on the site?",
            "View information",
            "Send enquiries",
            "Complete a transaction",
          )
        : ask(
            2,
            "What should the first version support?",
            "View information",
            "Collect information",
            "Complete a transaction",
          );
    case "content":
      return logo
        ? ask(5, "Who will provide the brand name and reference material?", "Client", "Designer", "Shared")
        : ask(5, "Who will supply text and images?", "Client", "Builder", "Shared");
    case "timeline":
      return ask(
        4,
        web ? "When should the site launch?" : "When do you need the finished work?",
        "Within a week",
        "In a month",
        "Flexible",
      );
    case "budget":
      return ask(
        6,
        "What budget or spending limit should we plan around?",
        "Fixed cap",
        "Budget range",
        "Please propose an estimate",
      );
    case "roles":
      return web
        ? hosting
        : ask(10, "Who will review and sign off on the work?", "Project owner", "Team lead", "Review group");
    case "acceptance":
      return ask(
        11,
        "How should we verify completion?",
        orders ? "Test order" : "Agreed checklist",
        "Client review",
        "Both",
      );
  }
}

export function clarify(topic: Topic, claim: string, ctx: Context): Prompt {
  if (topic === "acceptance" && /accuracy|accurate|zero errors|100\s*%/i.test(claim))
    return ask(3, "How should accuracy be tested and accepted?", "Agree a benchmark", "Use a client test set", "Define per-task targets");
  if (topic === "features" && fulfilmentTerms.test(claim)) return fulfilment;
  if (/\b(style|look|modern|premium|sleek|elegant|attractive|professional-looking|beautiful|stylish|aesthetic|design direction|clean design)\b/i.test(claim))
    return ask(10, "Which visual direction do you prefer?", "Minimal", "Bold", "Follow existing branding");
  if (/\b(like|reference|similar)\b/i.test(claim))
    return ask(
      2,
      "What should we take from the reference?",
      "Visual style",
      "User flow",
      "Specific features",
    );
  if (topic === "timeline")
    return ask(4, "What delivery date should we plan for?", "A fixed date", "A target week", "Flexible");
  if (topic === "budget") return missingPrompt(topic, ctx);
  if (topic === "deliverables" && ctx.web && /\bpages?\b/i.test(claim)) return pageScope;
  if (/\brevisions?\b/i.test(claim)) return revisionLimit;
  if (topic === "roles" && !/\b(hosting|deployment|domain)\b/i.test(claim))
    return ask(10, "Who will take responsibility for “" + claim + "”?", "Client", "Project team", "Shared");
  if (topic === "content")
    return ask(5, "Who will supply “" + claim + "”?", "Client", "Project team", "Shared");
  if (topic === "acceptance" || topic === "roles") return missingPrompt(topic, ctx);
  return ask(3, "Do you need “" + claim + "” in the first release?", "Include now", "Defer", "Exclude");
}
