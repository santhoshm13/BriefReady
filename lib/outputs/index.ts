import type { AnalysisResult, ClientQuestion, Topic } from "@/lib/contracts";
import type { Fact } from "../rules/checks.ts";
import { context, labels } from "../rules/questions.ts";

export interface Dimension {
  topic: Topic;
  status: "confirmed" | "partial" | "ambiguous" | "missing";
  dismissed: boolean;
  resolved: boolean;
  agreed: Fact[];
  excluded: Fact[];
  pending: string[];
}

export const display = (f: Fact) => (f.origin === "user" ? f.text + " (user supplied)" : f.text);

export function buildBrief(dimensions: Dimension[]) {
  const lines = ["Project brief"];
  const { logo } = context(dimensions.flatMap((d) => d.agreed.map((f) => f.text)).join("\n"));
  for (const d of dimensions) {
    const details = d.agreed.map(display);
    if (d.pending.length) {
      const specifics = d.pending.filter((p) => p !== labels[d.topic]);
      details.push(specifics.length ? "To be confirmed — " + specifics.join(", ") : "To be confirmed");
    }
    if (!details.length)
      details.push(d.dismissed ? "Not applicable" : d.excluded.length ? "Outside scope" : "To be confirmed");
    const heading = logo && d.topic === "deliverables" ? "Design deliverables" : labels[d.topic];
    lines.push(heading + " — " + details.join(" · "));
  }
  const exclusions = dimensions.flatMap((d) => d.excluded.map(display));
  if (exclusions.length) lines.push("", "Outside current scope", ...exclusions.map((x) => "- " + x));
  return lines.join("\n");
}

export function buildChecklist(dimensions: Dimension[]) {
  return [
    ...new Set(
      dimensions
        .filter((d) => d.topic === "deliverables" || d.topic === "features" || d.topic === "roles")
        .flatMap((d) => d.agreed)
        .filter(
          (f) =>
            f.topic !== "roles" ||
            /\b(?:you|builder|developer|freelancer|designer)\b.*\b(?:(?:deploy|host|install|migrate)s?|publish(?:es)?)\b/i.test(
              f.text,
            ) ||
            /^Hosting and deployment — Builder$/i.test(f.text) ||
            /^Maintenance owner — (?:Builder|Developer|Freelancer)$/i.test(f.text) ||
            /^(?:the )?(?:developer|builder|freelancer|you) (?:will )?(?:handles?|provides?|manages?|performs?|takes? care of) (?:the )?(?:post[- ]launch )?(?:maintenance|support)\b/i.test(f.text),
        )
        .map(display),
    ),
  ];
}

export function formatQuestions(
  questions: readonly ClientQuestion[],
  format: "plain" | "whatsapp" | "slack" | "email" = "plain",
) {
  if (!questions.length) return "";
  const intro = {
    plain: "Project questions",
    whatsapp: "*Project questions*\nCould you help confirm these details?",
    slack: "*Project questions*\nPlease reply in this thread with the number and your answer.",
    email:
      "Subject: A few details for your project estimate\n\nHi,\n\nCould you confirm the following before I prepare the brief?",
  };
  const items = questions.map(({ question, options }, i) => {
    const choices = options
      .filter((o) => o.trim() && !/^other\b/i.test(o))
      .map((option, j) => `${String.fromCharCode(65 + j)}) ${option}`);
    if (!choices.length) return (i + 1) + ". " + question;
    return (
      i +
      1 +
      ". " +
      question +
      "\nSuggestions (not agreed yet) — " +
      [...choices, "Other (your own answer)"].join(" / ")
    );
  });
  return [intro[format], ...items, ...(format === "email" ? ["Thank you!"] : [])].join("\n\n");
}

export function formatBrief(
  review: Pick<AnalysisResult, "brief" | "checklist">,
  format: "plain" | "markdown" = "plain",
) {
  const md = format === "markdown";
  const heading = md ? "## " : "";
  const tasks = review.checklist.map((item) => (md ? "- [ ] " : "- ") + item);
  const brief = md
    ? review.brief.replace(/^Project brief\n/, "## Project brief\n\n").replace(/\n/g, "  \n")
    : review.brief;
  return [
    brief,
    "",
    heading + "Deliverables checklist",
    ...(tasks.length ? tasks : ["No confirmed tasks yet."]),
  ].join("\n");
}
