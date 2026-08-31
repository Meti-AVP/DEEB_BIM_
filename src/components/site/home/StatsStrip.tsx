import type { Locale } from "@/i18n/config";
import { tpl } from "@/i18n";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { CountUp } from "@/components/motion/CountUp";
import { Reveal } from "@/components/motion/Reveal";

export type Stats = {
  published: number;
  categories: number;
  revitYears: number[];
  buildingSince: string;
};

/** Real numbers only — everything here is derived from the catalog or admin settings. */
export function StatsStrip({ dict, stats }: { locale: Locale; dict: Dictionary; stats: Stats }) {
  const years = [...stats.revitYears].sort();
  const range =
    years.length > 1
      ? tpl(dict.home.versionsRange, { from: years[0], to: years[years.length - 1] })
      : years.length === 1
        ? String(years[0])
        : dict.home.versionsNone;
  const since = Number.parseInt(stats.buildingSince, 10);

  return (
    <section className="relative" aria-label={dict.home.statsEyebrow}>
      <div className="container-x">
        <div className="divider" />
        <Reveal stagger className="grid grid-cols-2 gap-y-10 py-12 lg:grid-cols-4 lg:py-14">
          <Stat label={dict.home.statsAddins}>
            <CountUp value={stats.published} className="stat-num gradient-text" />
          </Stat>
          <Stat label={dict.home.statsCategories}>
            <CountUp value={stats.categories} className="stat-num gradient-text" />
          </Stat>
          <Stat label={dict.home.statsVersions} hint={range}>
            {years.length ? <CountUp value={years.length} className="stat-num gradient-text" /> : <span className="stat-num gradient-text">—</span>}
          </Stat>
          <Stat label={dict.home.statsSince}>
            {Number.isFinite(since) ? (
              <span className="stat-num gradient-text tnum" dir="ltr">
                {stats.buildingSince}
              </span>
            ) : (
              <span className="stat-num gradient-text">{stats.buildingSince}</span>
            )}
          </Stat>
        </Reveal>
        <div className="divider" />
      </div>
    </section>
  );
}

function Stat({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="relative flex flex-col gap-2 border-s border-[var(--line-1)] ps-5 [&:nth-child(odd)]:border-s-0 [&:nth-child(odd)]:ps-0 lg:ps-7 lg:[&:nth-child(odd)]:border-s lg:[&:nth-child(odd)]:ps-7 lg:first:border-s-0 lg:first:ps-0">
      <div dir="ltr" className="text-start rtl:text-end">
        {children}
      </div>
      <div className="text-[13.5px] font-medium text-fg-2">{label}</div>
      {hint ? (
        <div className="text-[12px] text-cyan-300/90 tnum" dir="ltr">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
