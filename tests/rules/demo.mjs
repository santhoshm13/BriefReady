import cases from "../fixtures/cases.json" with { type: "json" };
import { buildReview, updateDecision } from "../../lib/rules/index.ts";
import { formatBrief, formatQuestions } from "../../lib/outputs/index.ts";
import { annotate, presetAnnotations } from "./presets.mjs";

const id = Number(process.argv[2] ?? 2);
if (!Object.hasOwn(presetAnnotations, id)) {
  console.error("Choose a sample with npm run demo:review -- 1, 2, 6 or 15.");
  process.exitCode = 1;
} else {
  const { input } = cases.find((c) => c.id === id);
  const verified = { findings: annotate(input, presetAnnotations[id]), blockedClaims: [] };
  const initial = buildReview(verified);
  console.log("BriefReady  /  Annotated sample " + id + "  /  Offline\n\n" + input);
  console.log("\n" + formatBrief(initial));
  console.log(
    "\n" + initial.coverage + "/7 topics mentioned. " + initial.readiness.blockers.length + " blockers.",
  );
  let review = initial;
  if (id === 2 || id === 6) {
    const findingId = initial.questions[0].findingId;
    const answer = id === 2 ? "Pickup only" : "3 pages";
    const decisions = updateDecision([], findingId, { findingId, action: "confirm", answer });
    review = buildReview(verified, decisions);
    console.log("\n" + initial.questions[0].question + "\nSimulated user answer — " + answer);
    console.log("\n" + formatBrief(review));
  }
  console.log(
    "\n" +
      review.readiness.resolved +
      "/7 topics resolved. " +
      review.readiness.blockers.length +
      " blockers.",
  );
  console.log(review.quoteGuidance.summary);
  for (const step of review.quoteGuidance.steps) console.log("- " + step.reason);
  console.log(formatQuestions(review.questions, "whatsapp") || "No questions left.");
  if (review.remainingQuestions.length)
    console.log("\nFurther questions queued:", review.remainingQuestions.length);
}
