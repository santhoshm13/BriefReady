"use client";

import type { Review } from "@/lib/rules";
import { reviewRows } from "@/lib/workspace/review";
import { InsightsView } from "./insights-view";

export function Audit({
  origins,
  result,
  source,
  inspect,
  selected,
}: {
  origins?: string[];
  result: Review | null;
  source: string;
  inspect: (id: string) => void;
  selected: string;
}) {
  return (
    <InsightsView
      origins={origins}
      result={result}
      source={source}
      activeRows={result ? reviewRows(result) : []}
      selectedId={selected}
      onInspect={inspect}
    />
  );
}
