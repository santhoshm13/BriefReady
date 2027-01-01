import { engagements, nonBuild, safeText } from "./intent";
import { decisions } from "./decisions";
import type { VerifiedFinding, Priority, Topic } from "../contracts";

export type Gap = {
  title: string;
  question: string;
  impact: string;
  priority: Priority;
  parent?: VerifiedFinding;
  topic: Topic;
  kind: "unclear" | "missing";
  method: string;
};
export const rank = { critical: 0, high: 1, medium: 2, low: 3 };
export function context(findings: VerifiedFinding[], source: string) {
  const text = safeText(source);
  const work = engagements(text);
  const focused = work.some((k) => nonBuild.has(k));
  const build = work.some((k) => !nonBuild.has(k));
  const active = findings.filter(
    (f) =>
      f.status !== "excluded" &&
      f.intent !== "commercial" &&
      f.support !== "uncertain",
  );
  const bounded = (r: RegExp) => new RegExp("\\b(?:" + r.source + ")\\b", "i");
  const match = (r: RegExp) =>
    active.find(
      (f) =>
        f.intent !== "service" &&
        f.intent !== "defect" &&
        (!focused || build) &&
        bounded(r).test(f.quote),
    );
  const has = (r: RegExp) => findings.some((f) => bounded(r).test(f.quote));
  const domains = new Set(active.flatMap((f) => f.context?.domains || []));
  const lease = match(/rent|rents|renting|rental|rentals|lease|leases|leasing/);
  const booking = match(
    /booking|bookings|reservation|reservations|appointment|appointments/,
  );
  const rental =
    lease ||
    (booking && !match(/chatbot|book a demo|consultation/)
      ? booking
      : undefined);
  const market =
    match(
      /marketplace|renting out|buyers and sellers|owners? and renters?|hosts? and guests?/,
    ) ||
    (booking && match(/airbnb/));
  const rides = match(/uber|lyft|ride sharing|ride hailing|transportation/);
  const pay = match(/payments?|paymnts?|stripe|paypal/);
  const profiles = match(/profiles?|accounts?/);
  const shop = match(
    /e[- ]?commerce|store|shopify|woocommerce|shopping cart|selling/,
  );
  const ordering = match(/ordering/);
  const saas = match(/saas|multi.tenant/);
  const health = match(/patients?|healthcare|medical/);
  const bot = match(/ai|chatbots?/);
  const dash = match(/dashboard/);
  const api = match(/api|backend/);
  const portfolio = match(/portfolio|logo/);
  const mobile = match(/ios|android|mobile app(?:lication)?/);
  const ref = active.find((f) => f.intent === "reference");
  const scope = match(/mvp|minimum viable/);
  const fitness = match(/fitness|workouts?/);
  const groups: [VerifiedFinding | undefined, string][] = [
    [market || rides, "Two-sided marketplace"],
    [lease, "Rental / booking"],
    [!lease ? booking : undefined, "Scheduling"],
    [fitness, "Fitness"],
    [pay, "Payment-enabled"],
    [rides, "Transport"],
    [shop, "E-commerce"],
    [saas, "SaaS"],
    [health, "Healthcare"],
    [bot, "AI"],
    [dash, "Analytics dashboard"],
    [api, "API / backend"],
    [mobile, "Mobile application"],
    [match(/portfolio/), "Portfolio"],
    [match(/education|educational|learning/), "Education"],
    [match(/automation|automate[ds]?/), "Automation"],
    [match(/website|webiste|\bsite\b/), "Website"],
    [match(/custom software/), "Custom software"],
  ];
  for (const [signal, label] of groups) if (signal) domains.add(label);
  const gaps: Gap[] = decisions(work, active, text);
  function add(
    parent: VerifiedFinding | undefined,
    title: string,
    question: string,
    impact: string,
    priority: Priority = "high",
    kind: Gap["kind"] = "missing",
    topic: Topic = "features",
    method = "domain rule",
  ) {
    if (!parent) return;
    gaps.push({
      parent,
      title,
      question,
      impact,
      priority,
      kind,
      topic,
      method,
    });
  }
  if (fitness && !has(/manual entry|wearables?|integration/))
    add(
      fitness,
      "Tracking method",
      "Which workouts need tracking, and is entry manual or synced from a device?",
      "Changes the data model and integration cost.",
      "critical",
    );
  if (fitness && has(/community feed/))
    add(
      fitness,
      "Community visibility",
      "Who can view, post and moderate workout updates?",
      "Affects privacy and content controls.",
    );
  if (market && !pay && !has(/payments?|payouts?|checkout/))
    add(
      market,
      "Transaction boundary",
      "Are bookings paid on-platform or arranged directly between participants?",
      "Determines whether transaction processing is in scope.",
      "critical",
      "unclear",
    );
  if (match(/automation|automate[ds]?/) && !has(/trigger/))
    add(
      match(/automation|automate[ds]?/),
      "Automation trigger",
      "What event starts the workflow and which systems should change?",
      "Defines integration boundaries.",
      "critical",
    );
  if (match(/education|educational|learning/) && !has(/progress|assess/))
    add(
      match(/education|educational|learning/),
      "Learning workflow",
      "What should learners complete and how will progress be recorded?",
      "Determines course and learner data.",
      "high",
    );
  if (market && rental && !has(/enquiry.only|self.service marketplace/))
    add(
      market,
      "Marketplace scope",
      "Should owners manage listings and availability while customers book" +
        (pay ? " and pay" : "") +
        " in the marketplace, or should the first release handle rental enquiries only?",
      "Determines whether to build self-service transactions or a lead form.",
      "critical",
      "unclear",
      "deliverables",
    );
  if (health && !has(/patient data|health records|contact details only/))
    add(
      health,
      "Sensitive patient data",
      "What patient information must be stored and who may see it?",
      "Access controls depend on the data collected.",
      "critical",
    );
  if (rides && !has(/dispatch|driver matching/))
    add(
      rides,
      "Ride matching",
      "How should riders be matched with drivers?",
      "Dispatch determines the core workflow.",
      "critical",
    );
  if (
    rental &&
    !has(/instant booking|owner approval|booking workflow|enquiry only/)
  )
    add(
      rental,
      "Booking workflow",
      "Should bookings be instant, approved by a provider, or just requests?",
      "Approval changes reservation states and staffing.",
      "critical",
    );
  if (market && !has(/owner roles|permissions/))
    add(
      market,
      match(/sellers?|vendors?/) ? "Approval and dispute permissions" : "Customer and owner roles",
      match(/sellers?|vendors?/) ? "Who approves listings and handles disputes?" : "Who can offer items, approve requests and handle disputes?",
      "Defines permissions across both sides.",
      "critical",
      "unclear",
      "roles",
    );
  if (pay && !has(/payout|settlement|commission/))
    add(
      pay,
      "Payment collection and settlement",
      market
        ? "Who collects payment, takes commission and pays owners?"
        : "How should customers pay, and when is payment captured?",
      "Payment routing affects provider integration.",
      "critical",
      "unclear",
    );
  if (market && !match(/listings?|enquiry only|upload products?|publish products?|add products?/))
    add(
      market,
      "Listing management",
      "Who creates and updates listings?",
      "Determines whether owners need publishing tools.",
    );
  if (rental && !has(/availability|calendar|enquiry only/))
    add(
      rental,
      "Availability management",
      "How will available times be maintained and double bookings prevented?",
      "May require synchronisation with other calendars.",
    );
  if ((market || shop || saas) && !has(/admin|moderation/))
    add(
      market || shop || saas,
      "Administration",
      "Which actions should staff be able to perform?",
      "Staff controls add screens and permissions.",
    );
  if (pay && (rental || shop) && !has(/refund|cancel/))
    add(
      pay,
      "Cancellation and refunds",
      "What happens to payments after cancellation?",
      "Reversals affect transaction handling.",
    );
  if (profiles && !has(/permissions/))
    add(
      profiles,
      "Profile capabilities",
      "Which details can each user view and edit?",
      "Sets profile fields and access rights.",
      "high",
      "unclear",
    );
  if (market && match(/local/))
    add(
      market,
      "Geographic coverage",
      "Which areas should be included at launch?",
      "Location limits affect search.",
      "medium",
      "unclear",
    );
  if (shop && !has(/checkout|shopify/))
    add(
      shop,
      "Checkout workflow",
      "How should a customer complete checkout?",
      "Checkout defines order creation.",
      "critical",
    );
  if (shop && match(/shipping/) && !has(/inventory/))
    add(
      shop,
      "Inventory control",
      "Where will stock quantities come from?",
      "Stock updates may require an integration.",
    );
  if (ordering && !has(/pickup|delivery|fulfil|standard.*order/))
    add(
      ordering,
      "Order fulfilment",
      "Should orders support pickup, delivery or both?",
      "Changes order fulfilment.",
      "critical",
      "unclear",
    );
  if (saas && !has(/tenant|single organisation/))
    add(
      saas,
      "Tenant isolation",
      "Will multiple organisations need separate accounts and data?",
      "Tenant boundaries affect storage and access.",
      "critical",
    );
  if (saas && match(/subscription/) && !has(/billing/))
    add(
      saas,
      "Subscription billing",
      "How should renewals and failed charges affect access?",
      "Connects billing and permissions.",
    );
  if (bot && !match(/knowledge|training (?:data|documents?|materials?)/))
    add(
      bot,
      "Knowledge sources",
      "What sources may the AI use to answer requests?",
      "Source access determines retrieval and data handling.",
      "critical",
    );
  if (dash && !has(/data sources?/))
    add(
      dash,
      "Data sources",
      "Where is the dashboard data stored and how often must it refresh?",
      "Determines data connectors.",
      "critical",
    );
  if (api && !has(/endpoint/))
    add(
      api,
      "Endpoint contract",
      "Which operations and response formats must the API support?",
      "Defines the integration boundary.",
      "critical",
    );
  if (portfolio && !has(/svg|png|pdf|eps/))
    add(
      portfolio,
      "Design deliverables",
      "Which work samples or brand assets and final formats should be included?",
      "Defines design and content effort.",
      "high",
      "unclear",
      "deliverables",
    );
  if (scope)
    add(
      scope,
      "MVP boundaries",
      "Which requested features can wait until after launch?",
      "Defines first-release cost.",
      "high",
      "unclear",
      "deliverables",
    );
  if (
    mobile &&
    !has(/native development|shared codebase/) &&
    match(/ios/) &&
    match(/android/)
  )
    add(
      mobile,
      "Platform constraints",
      "Can both platforms share a codebase or is native development required?",
      "Affects staffing.",
      "medium",
      "unclear",
      "deliverables",
    );
  for (const parent of active)
    for (const g of parent.context?.gaps || []) {
      if (
        !/^(what|which|who|where|when|how|should|will|do|is|can|are|does|must|would)\b/i.test(
          g.question,
        )
      )
        continue;
      add(
        parent,
        g.title,
        g.question,
        g.impact,
        g.priority,
        g.kind,
        parent.topic,
        "Gemini inference",
      );
    }
  return {
    work,
    focused,
    build,
    domains: domains.size
      ? [...domains]
      : ["General project · domain uncertain"],
    gaps: gaps.sort(
      (a, b) =>
        Number(b.title === "Marketplace scope") -
        Number(a.title === "Marketplace scope"),
    ),
    api,
    portfolio,
    ref,
  };
}
