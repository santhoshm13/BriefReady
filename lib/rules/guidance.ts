import type {Review} from "./index";
import {labels} from "./questions";
import type {Fact} from "./checks";
import {ask} from "./questions";

export function providerFollowup(facts:Fact[]){
  const work=facts.filter(f=>f.status==="confirmed" && f.topic==="features").map(f=>f.text).join("\n");
  if(!/\b(?:stripe|razorpay|paypal|cashfree|paytm|payu)\b/i.test(work) ||
      /\b(?:verified|active|existing|approved) (?:merchant |gateway )?account\b/i.test(work)) return;
  return ask(4,"Is the merchant account ready for the chosen payment provider?",
    "Verified account ready","Setup still required","Provider approval pending");
}
export function risks(review:Review){
  return [...review.questions,...review.remainingQuestions].flatMap(q=>{
    const f=review.findings.find(f=>f.id===q.findingId);
    if(!f)return [];
    const severity=q.priority==="blocker"?"High":f.topic==="acceptance"||f.topic==="roles"?"Medium":"Low";
    const impact=review.quoteGuidance.steps.find(s=>s.findingId===f.id)?.reason || f.reason;
    return [{id:f.id,title:labels[f.topic],severity,impact,question:q.question}];
  });
}
const rules:[RegExp,string][]=[
  [/contact form|enquiry form/i,"A valid test message reaches the agreed inbox. Incomplete submissions show a clear error."],
  [/ordering|checkout|store/i,"A test order records the chosen items and quantities and displays a confirmation."],
  [/login|sign[- ]in/i,"A registered user can sign in. Invalid credentials do not grant access."],
  [/search/i,"A known query returns the expected item and a missing query shows an empty result."],
  [/booking/i,"A test booking reserves the chosen slot and prevents a second booking for it."],
  [/logo|illustration/i,"Each agreed file opens in its requested format and matches the approved design."],
  [/website|portfolio|landing page/i,"All agreed pages open on desktop and mobile and their navigation links work."],
  [/video|animation/i,"The final export plays from start to finish at the agreed duration and resolution."],
  [/translation/i,"The reviewer verifies all source sections are present in the agreed target language."],
];
export function criteria(review:Review){
  const tasks=review.checklist.join("\n");
  if(!tasks)return [];
  const existing=review.dimensions.find(d=>d.topic==="acceptance")?.agreed.map(f=>f.text)??[];
  const options=rules.filter(([pattern])=>pattern.test(tasks)).map(([,text])=>text);
  if(!options.length)options.push("The client reviews each listed deliverable against the agreed scope and confirms acceptance in writing.");
  return options.filter(s=>!existing.some(t=>t.includes(s)));
}
