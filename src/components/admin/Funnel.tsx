import type { Dictionary } from "@/i18n/dictionaries/en";
import { fmtNumber, type Locale } from "@/i18n/config";
import { tpl } from "@/i18n";
import { Icon } from "@/components/site/Icons";
import type { Funnel as FunnelData } from "@/lib/data/analytics";
import { pct } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function FunnelBars({ funnel, dict, locale }: { funnel: FunnelData; dict: Dictionary; locale: Locale }) {
  const f = dict.admin.funnel;
  const stages = [
    { key: "visitors", label: f.visitors, value: funnel.visitors, prev: null as number | null },
    { key: "registered", label: f.registered, value: funnel.registered, prev: funnel.visitors },
    { key: "clicked", label: f.clicked, value: funnel.clickers, prev: funnel.registered },
    { key: "buyers", label: f.buyers, value: funnel.buyers, prev: funnel.clickers },
  ];
  const max = Math.max(1, ...stages.map((s) => s.value));
  const width = (v: number) => `${Math.max(v > 0 ? 2 : 0.6, (v / max) * 100)}%`;
  const unconfirmedPct = pct(funnel.clickedNotConfirmed, funnel.clickers);

  return (
    <div>
      <ol className="space-y-4">
        {stages.map((s, i) => (
          <li key={s.key}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="font-medium text-fg-2">
                <span className="me-2 inline-block w-4 text-center font-display text-fg-3 tnum">{i + 1}</span>
                {s.label}
              </span>
              <span className="tnum text-fg-3">
                <strong className="me-2 font-display text-[17px] text-fg">{fmtNumber(locale, s.value)}</strong>
                {s.prev !== null ? (
                  <span dir="ltr">
                    {fmtNumber(locale, pct(s.value, s.prev))}% <span className="text-fg-3">{f.ofPrevious}</span>
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-[34px] w-full rounded-[10px] bg-brand-500/8">
              <div className={cn("funnel-bar", s.key === "buyers" && "funnel-bar-buyers")} style={{ width: width(s.value) }} role="presentation" />
            </div>
            {s.key === "clicked" && funnel.clickers > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-fg-3">
                <div className="h-2.5 rounded-full funnel-bar-unconfirmed" style={{ width: `calc(${width(funnel.clickers)} * ${unconfirmedPct / 100})` }} aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5">
                  <span className="badge badge-warn h-5 px-2 text-[11px]">{f.unconfirmed}</span>
                  <span className="tnum" dir="ltr">
                    {fmtNumber(locale, funnel.clickedNotConfirmed)} · {fmtNumber(locale, unconfirmedPct)}%
                  </span>
                  <span className="group relative inline-flex">
                    <button type="button" className="grid h-6 w-6 place-items-center rounded-full text-fg-3 hover:text-brand-300" aria-describedby="unconfirmed-tip">
                      <Icon name="info" size={14} />
                      <span className="sr-only">{dict.admin.overview.definitions}</span>
                    </button>
                    <span
                      id="unconfirmed-tip"
                      role="tooltip"
                      // hidden (not just transparent) until hovered/focused so it never widens the page on mobile
                      className="pointer-events-none absolute bottom-full start-1/2 z-20 mb-2 hidden w-[min(16rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-[var(--line-2)] bg-surface-3 p-3 text-[12.5px] leading-relaxed text-fg-2 opacity-0 shadow-[var(--shadow-pop)] transition-opacity group-hover:block group-hover:opacity-100 group-focus-within:block group-focus-within:opacity-100 rtl:translate-x-1/2"
                    >
                      {tpl(f.unconfirmedInfo, { days: funnel.attributionWindowDays })}
                    </span>
                  </span>
                </span>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--line-1)] pt-5 text-[12.5px] sm:grid-cols-4">
        {[
          [f.rateVisitorReg, funnel.rates.visitorToRegistered],
          [f.rateRegClick, funnel.rates.registeredToClick],
          [f.rateClickBuy, funnel.rates.clickToBuyer],
          [f.rateVisitorBuy, funnel.rates.visitorToBuyer],
        ].map(([label, v]) => (
          <div key={String(label)}>
            <dt className="text-fg-3">{label}</dt>
            <dd className="mt-0.5 font-display text-lg font-bold text-fg tnum" dir="ltr">
              {fmtNumber(locale, Number(v))}%
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
