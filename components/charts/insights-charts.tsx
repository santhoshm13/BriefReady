"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PolarAngleAxis,
} from "recharts";
import { BarChart3, Gauge, Layers, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type {
  DimensionChartDatum,
  DistributionDatum,
  GuardrailChartDatum,
} from "@/lib/ui/present";

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    color?: string;
    percent?: number;
    description?: string;
    stateLabel?: string;
    name?: string;
  };
}

function DarkTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadItem>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/[0.14] bg-[#0d0d0d]/95 px-3 py-2.5 text-xs shadow-[0_14px_34px_rgba(0,0,0,0.62)] backdrop-blur-xl">
      {label !== undefined && label !== "" && (
        <p className="mb-1.5 font-semibold text-[#faf9f5]">{String(label)}</p>
      )}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => {
          const swatch = entry.color || entry.payload?.color || "#ffbf47";
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-[#d9d7cf]">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: swatch }}
                  aria-hidden="true"
                />
                <span>{entry.name ?? entry.payload?.name}</span>
              </span>
              <span className="br-mono font-semibold text-[#faf9f5]">
                {entry.value ?? 0}
                {typeof entry.payload?.percent === "number" ? ` (${entry.payload.percent}%)` : ""}
              </span>
            </div>
          );
        })}
        {payload[0]?.payload?.stateLabel && (
          <p className="mt-1 border-t border-white/[0.08] pt-1 text-[11px] text-[#bbb9b1]">
            Disposition: {payload[0].payload.stateLabel}
          </p>
        )}
        {payload[0]?.payload?.description && (
          <p className="mt-1 max-w-52 border-t border-white/[0.08] pt-1 text-[11px] leading-snug text-[#bbb9b1]">
            {payload[0].payload.description}
          </p>
        )}
      </div>
    </div>
  );
}

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="br-dot-grid flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.12] bg-black/25 px-4 text-center">
      <BarChart3 className="size-5 text-[#98968e]" aria-hidden="true" />
      <p className="max-w-xs text-xs leading-relaxed text-[#bbb9b1]">{message}</p>
    </div>
  );
}

const emptySubscribe = () => () => {};

function useMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function InsightsCharts({
  hasData,
  referencedTopics,
  resolvedTopics,
  readyToQuote,
  partial,
  blockerCount,
  distribution,
  dimensions,
  guardrails,
}: {
  hasData: boolean;
  referencedTopics: number;
  resolvedTopics: number;
  readyToQuote: boolean;
  partial: boolean;
  blockerCount: number;
  distribution: DistributionDatum[];
  dimensions: DimensionChartDatum[];
  guardrails: GuardrailChartDatum[];
}) {
  const mounted = useMounted();
  const radialColor = "var(--accent)";
  const radialPct = Math.round((referencedTopics / 7) * 100);
  const radialData = [{ name: "Referenced", value: radialPct, fill: radialColor }];

  const totalDist = distribution.reduce((acc, d) => acc + d.count, 0);
  const totalGuard = guardrails.reduce((acc, g) => acc + g.count, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" data-slot="insights-charts">
      {/* 1. Readiness & Coverage Radial Gauge */}
      <Card surface="sapphire" className="lg:col-span-5">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2">
              <Gauge className="size-4 text-accent" aria-hidden="true" />
              Readiness &amp; Coverage Gauge
            </CardTitle>
            <CardDescription className="text-[#d9d7cf]">
              Core dimensions referenced in source text paired with deal-breaker status ring.
            </CardDescription>
          </div>
          <Badge tone={partial ? "unclear" : readyToQuote ? "confirmed" : "missing"}>
            {!hasData
              ? "Idle"
              : partial
                ? "Partial"
                : readyToQuote
                  ? "Ready"
                  : `${blockerCount} Blocker${blockerCount === 1 ? "" : "s"}`}
          </Badge>
        </CardHeader>
        <CardContent>
          {!hasData ? (
            <ChartEmptyState message="Submit a client message or load a reference case to compute the readiness gauge." />
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[190px_1fr]">
              <div className="relative mx-auto size-[190px]">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      cx="50%"
                      cy="50%"
                      innerRadius="68%"
                      outerRadius="96%"
                      barSize={14}
                      data={radialData}
                      startAngle={215}
                      endAngle={-35}
                    >
                      <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                      <RadialBar
                        isAnimationActive={false}
                        background={{ fill: "rgba(255,255,255,0.08)" }}
                        dataKey="value"
                        cornerRadius={10}
                      />
                    </RadialBarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="br-skeleton size-full rounded-full" />
                )}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="br-mono text-3xl font-bold tracking-tight text-white">
                    {referencedTopics}
                    <span className="text-lg font-medium text-[#bbb9b1]">/7</span>
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium text-[#d9d7cf]">
                    Dimensions Cited
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2.5">
                <div className="rounded-xl border border-white/[0.10] bg-black/25 p-3">
                  <span className="text-[11px] text-[#bbb9b1]">Settled Dimensions</span>
                  <p className="br-mono mt-0.5 text-lg font-semibold text-white">
                    {resolvedTopics} of 7
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.10] bg-black/25 p-3">
                  <span className="text-[11px] text-[#bbb9b1]">Unresolved Blockers</span>
                  <p
                    className="br-mono mt-0.5 text-lg font-semibold"
                    style={{ color: blockerCount > 0 ? "var(--accent)" : "var(--text-primary)" }}
                  >
                    {blockerCount}
                  </p>
                </div>
                <p className="text-[11px] leading-relaxed text-[#d9d7cf]">
                  {partial
                    ? "Verification ring indicates incomplete evidence. Re-evaluate with Gemini before issuing terms."
                    : readyToQuote
                      ? "All mandatory dependencies cleared. Proceed to formal review prior to dispatch."
                      : "Critical unresolved dependencies prevent quotation readiness."}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Classification Distribution Stacked Bar */}
      <Card surface="obsidian" className="lg:col-span-7">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="size-4 text-accent" aria-hidden="true" />
            Classification Distribution
          </CardTitle>
          <CardDescription>
            Proportional breakdown across verified, unclear, deferred, missing, and blocked findings.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!hasData || totalDist === 0 ? (
            <ChartEmptyState message="Classification totals populate automatically once a message has been analyzed." />
          ) : (
            <>
              <div className="h-24 w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={[
                        distribution.reduce<Record<string, string | number>>(
                          (acc, item) => {
                            acc[item.key] = item.count;
                            return acc;
                          },
                          { name: "Findings" },
                        ),
                      ]}
                      margin={{ top: 10, right: 8, left: 8, bottom: 10 }}
                    >
                      <XAxis type="number" hide domain={[0, totalDist]} />
                      <YAxis type="category" dataKey="name" hide />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.03)" }}
                        content={<DarkTooltip />}
                      />
                      {distribution.map((item, idx) => (
                        <Bar
                          key={item.key}
                          isAnimationActive={false}
                          dataKey={item.key}
                          name={item.name}
                          stackId="dist"
                          fill={item.color}
                          radius={
                            idx === 0
                              ? [8, 0, 0, 8]
                              : idx === distribution.length - 1
                                ? [0, 8, 8, 0]
                                : [0, 0, 0, 0]
                          }
                          barSize={38}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="br-skeleton h-10 w-full rounded-lg" />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {distribution.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col gap-1 rounded-xl border border-white/[0.08] bg-[#121212] p-3"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-[11px] font-medium text-[#bbb9b1]">
                        {item.key === "excluded"
                          ? "Out of Scope"
                          : item.key === "blocked"
                            ? "Blocked"
                            : item.name}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="br-mono text-xl font-semibold text-[#faf9f5]">
                        {item.count}
                      </span>
                      <span className="br-mono text-[11px] text-[#98968e]">
                        {item.percent}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. 7-Dimension Coverage Horizontal Bar Matrix */}
      <Card surface="obsidian" className="lg:col-span-7">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="size-4 text-accent" aria-hidden="true" />
            Seven-Dimension Coverage Matrix
          </CardTitle>
          <CardDescription>
            Status of Deliverables, Core Features, Content Ownership, Timeline, Constraints &amp; Budget, Roles, and Definition of Done.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasData ? (
            <ChartEmptyState message="Dimension coverage evaluates each of the seven core scope categories once analysis completes." />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="h-[290px] w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={dimensions}
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        stroke="#98968e"
                        fontSize={11}
                        tickLine={false}
                        axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={142}
                        stroke="#d9d7cf"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,177,45,0.07)" }}
                        content={<DarkTooltip />}
                      />
                      <Bar isAnimationActive={false} dataKey="verified" name="Verified" stackId="dim" fill="var(--chart-confirmed)" barSize={18} radius={[4, 0, 0, 4]} />
                      <Bar isAnimationActive={false} dataKey="unclear" name="Unclear" stackId="dim" fill="var(--chart-unclear)" barSize={18} />
                      <Bar isAnimationActive={false} dataKey="excluded" name="Out of Scope" stackId="dim" fill="var(--chart-excluded)" barSize={18} />
                      <Bar isAnimationActive={false} dataKey="missing" name="Missing" stackId="dim" fill="var(--chart-missing)" barSize={18} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="br-skeleton h-full w-full rounded-xl" />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {dimensions.map((d) => (
                  <span
                    key={d.topic}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121212] px-2.5 py-1 text-[11px] text-[#d9d7cf]"
                  >
                    <span className="font-medium">{d.label}:</span>
                    <span className="text-[#bbb9b1]">{d.stateLabel}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Verification & Guardrail Audit Chart */}
      <Card surface="indigo" className="lg:col-span-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
            Verification &amp; Guardrail Audit
          </CardTitle>
          <CardDescription className="text-[#d9d7cf]">
            Deterministic verbatim matches compared against blocked claims and conflict/negation alerts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasData || totalGuard === 0 ? (
            <ChartEmptyState message="Guardrail audit metrics appear after source claims are checked against line offsets." />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="h-[220px] w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={guardrails.filter((g) => g.count > 0)}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                        stroke="rgba(5,6,8,0.8)"
                        strokeWidth={2}
                      >
                        {guardrails
                          .filter((g) => g.count > 0)
                          .map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                      </Pie>
                      <Tooltip content={<DarkTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="br-skeleton h-full w-full rounded-xl" />
                )}
              </div>
              <div className="flex flex-col gap-2">
                {guardrails.map((g) => (
                  <div
                    key={g.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.10] bg-black/25 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: g.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#faf9f5]">{g.name}</p>
                        <p className="truncate text-[11px] text-[#bbb9b1]">{g.description}</p>
                      </div>
                    </div>
                    <span className="br-mono shrink-0 text-base font-semibold text-white">
                      {g.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
