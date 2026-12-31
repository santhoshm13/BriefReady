import type { Topic } from "../contracts";

export const topics: Record<Topic, [string, string, string[]]> = {
  deliverables: [
    "Deliverables",
    "What should be delivered at launch?",
    ["One page", "Multiple pages", "Prototype"],
  ],
  features: [
    "Features",
    "Which functions are essential at launch?",
    ["Enquiries", "Orders", "Information only"],
  ],
  timeline: [
    "Timeline",
    "When should the first version be ready?",
    ["Within a week", "Within a month", "Flexible"],
  ],
  budget: [
    "Budget",
    "What budget should we plan around?",
    ["Fixed cap", "Range", "Estimate needed"],
  ],
  content: [
    "Content",
    "Who will supply the copy and assets?",
    ["Client", "Builder", "Shared"],
  ],
  roles: [
    "Responsibilities",
    "Who will handle the final handoff?",
    ["Client", "Builder", "Shared"],
  ],
  acceptance: [
    "Acceptance",
    "How will we know the work is complete?",
    ["Client approval", "Test scenario", "Review checklist"],
  ],
};
