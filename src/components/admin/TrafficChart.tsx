"use client";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLocale } from "@/components/site/LocaleProvider";
import type { Granularity, SeriesPoint } from "@/lib/data/analytics";
import { fmtNumber } from "@/i18n/config";
import { EmptyState } from "./EmptyState";

const COLORS = { visitors: "#f0440f", views: "#ff7a4f", clicks: "#22d3ee", confirmed: "#34d399" } as const;

type TipPayload = ReadonlyArray<{ dataKey?: unknown; value?: unknown; color?: string; name?: unknown }>;

export function TrafficChart({ data, granularity }: { data: SeriesPoint[]; granularity: Granularity }) {
  const { locale, dir, dict } = useLocale();
  const rtl = dir === "rtl";
  const intl = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  const fmtTick = (iso: string) => {
    const d = new Date(iso);
    if (granularity === "hour") return new Intl.DateTimeFormat(intl, { hour: "2-digit" }).format(d);
    if (granularity === "month") return new Intl.DateTimeFormat(intl, { month: "short", year: "2-digit" }).format(d);
    return new Intl.DateTimeFormat(intl, { day: "numeric", month: "short" }).format(d);
  };
  const fmtLabel = (iso: string) => {
    const d = new Date(iso);
    if (granularity === "hour") return new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(d);
    if (granularity === "month") return new Intl.DateTimeFormat(intl, { month: "long", year: "numeric" }).format(d);
    return new Intl.DateTimeFormat(intl, { dateStyle: "medium" }).format(d);
  };
  const names: Record<string, string> = {
    visitors: dict.admin.chart.visitors,
    views: dict.admin.chart.views,
    clicks: dict.admin.chart.clicks,
    confirmed: dict.admin.chart.confirmed,
  };
  const hasData = data.some((p) => p.visitors || p.views || p.clicks || p.confirmed);
  if (!hasData) return <EmptyState icon="chart" title={dict.admin.chart.empty} hint={dict.admin.chart.emptyHint} compact />;

  const renderTip = ({ active, payload, label }: { active?: boolean; payload?: TipPayload; label?: unknown }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-xl border border-[var(--line-2)] bg-surface-3/95 px-3.5 py-3 text-[13px] shadow-[var(--shadow-pop)] backdrop-blur-md" dir={dir}>
        <p className="mb-2 font-semibold text-fg">{typeof label === "string" ? fmtLabel(label) : ""}</p>
        <ul className="space-y-1">
          {payload.map((p, i) => (
            <li key={i} className="flex items-center justify-between gap-4 text-fg-2">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                {names[String(p.dataKey)] ?? String(p.name ?? "")}
              </span>
              <span className="tnum font-semibold text-fg">{fmtNumber(locale, Number(p.value ?? 0))}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    // min-w-0 + overflow-hidden: Recharts reports a min-content width (legend/axis labels) that would
    // otherwise stretch the surrounding grid column on tablet and mobile.
    <figure className="h-[300px] w-full min-w-0 overflow-hidden sm:h-[340px]" aria-label={dict.admin.chart.aria} role="img">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap="28%">
          <CartesianGrid stroke="rgba(255, 122, 79,.1)" vertical={false} />
          <XAxis dataKey="t" tickFormatter={fmtTick} reversed={rtl} tick={{ fill: "#7f7a73", fontSize: 11.5 }} axisLine={{ stroke: "rgba(255, 122, 79,.18)" }} tickLine={false} minTickGap={18} />
          <YAxis yAxisId="left" orientation={rtl ? "right" : "left"} allowDecimals={false} tick={{ fill: "#7f7a73", fontSize: 11.5 }} axisLine={false} tickLine={false} width={36} tickFormatter={(v: number) => fmtNumber(locale, v, { notation: "compact" })} />
          <YAxis yAxisId="right" orientation={rtl ? "left" : "right"} allowDecimals={false} tick={{ fill: "#22d3ee", fontSize: 11.5 }} axisLine={false} tickLine={false} width={36} />
          <Tooltip content={renderTip} cursor={{ fill: "rgba(255, 122, 79,.06)" }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12.5, color: "#b8b3ac", paddingTop: 8 }} formatter={(v: string) => names[v] ?? v} />
          <Bar yAxisId="left" dataKey="visitors" fill={COLORS.visitors} radius={[6, 6, 0, 0]} maxBarSize={38} isAnimationActive={false} />
          <Bar yAxisId="left" dataKey="views" fill={COLORS.views} radius={[6, 6, 0, 0]} maxBarSize={38} isAnimationActive={false} />
          <Line yAxisId="right" type="monotone" dataKey="clicks" stroke={COLORS.clicks} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.clicks, strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line yAxisId="right" type="monotone" dataKey="confirmed" stroke={COLORS.confirmed} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.confirmed, strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  );
}
