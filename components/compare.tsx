"use client";

import type { Draft, ProjectRow } from "@/lib/workspace/projects";
import { ComparisonStudio } from "./comparison-studio";

export function Compare({
  rows,
  draft,
  owner,
}: {
  rows: ProjectRow[];
  draft: Draft;
  owner: string;
}) {
  return <ComparisonStudio rows={rows} draft={draft} owner={owner} />;
}
