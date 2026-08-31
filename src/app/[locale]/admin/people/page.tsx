import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtDateTime, fmtNumber, isLocale, withLocale } from "@/i18n/config";
import { getDictionary, tpl } from "@/i18n";
import { clampPage, isPeopleSegment, listPeople, PEOPLE_SEGMENTS, type PeopleSegment } from "@/lib/data/admin";
import { funnel, isRangeKey, rangeFromKey } from "@/lib/data/analytics";
import { PageHeader } from "@/components/admin/PageHeader";
import { RangeSelect } from "@/components/admin/RangeSelect";
import { SearchBox } from "@/components/admin/SearchBox";
import { Pagination } from "@/components/admin/Pagination";
import { EmptyState } from "@/components/admin/EmptyState";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { Icon } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

export default async function PeoplePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ segment?: string; range?: string; q?: string; page?: string }> }) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const dict = await getDictionary(locale);
  const segment: PeopleSegment = isPeopleSegment(sp.segment) ? sp.segment : "all";
  const rangeKey = isRangeKey(sp.range) ? sp.range : "30d";
  const range = rangeFromKey(rangeKey);
  const q = (sp.q ?? "").slice(0, 200);
  const page = clampPage(sp.page);
  const [f, people] = await Promise.all([funnel(range), listPeople({ segment, range, q, page })]);
  const a = dict.admin;
  const segLabel: Record<PeopleSegment, string> = {
    all: a.peopleUi.all,
    anonymous: a.peopleUi.anonymous,
    registered: a.peopleUi.registered,
    clicked: a.peopleUi.clicked,
    confirmed: a.peopleUi.confirmed,
    clicked_not_confirmed: a.peopleUi.clickedNot,
  };
  const href = (seg: PeopleSegment) => {
    const s = new URLSearchParams();
    if (seg !== "all") s.set("segment", seg);
    if (rangeKey !== "30d") s.set("range", rangeKey);
    if (q) s.set("q", q);
    const qs = s.toString();
    return withLocale(locale, `/admin/people${qs ? `?${qs}` : ""}`);
  };
  const exportHref = `/api/admin/export/people?segment=${segment}&range=${rangeKey}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const tiles = [
    { label: a.people.visitors, value: f.visitors, seg: "anonymous" as const, cls: "text-fg" },
    { label: a.people.registered, value: f.registered, seg: "registered" as const, cls: "text-brand-200" },
    { label: a.people.clicked, value: f.clickers, seg: "clicked" as const, cls: "text-cyan-300" },
    { label: a.people.confirmed, value: f.buyers, seg: "confirmed" as const, cls: "text-success" },
    { label: a.people.clickedNot, value: f.clickedNotConfirmed, seg: "clicked_not_confirmed" as const, cls: "text-warn" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={a.people.title}
        sub={a.people.sub}
        actions={
          <>
            <RangeSelect value={rangeKey} />
            <a href={exportHref} className="btn btn-secondary btn-sm" title={a.peopleUi.exportHint} download>
              <Icon name="download" size={15} />
              {a.people.export}
            </a>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map((t) => (
          <Link key={t.seg} href={href(t.seg)} className={cn("card card-hover p-4", segment === t.seg && "border-brand-400/40")} aria-current={segment === t.seg ? "true" : undefined}>
            <p className="text-[12px] font-medium text-fg-3">{t.label}</p>
            <p className={cn("mt-1 font-display text-[26px] font-bold leading-none tnum", t.cls)} dir="ltr">
              {fmtNumber(locale, t.value)}
            </p>
          </Link>
        ))}
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-[var(--line-1)] bg-brand-500/6 px-4 py-3 text-[13px] text-fg-2">
        <Icon name="info" size={16} className="mt-0.5 shrink-0 text-brand-300" />
        {tpl(a.peopleUi.windowNotice, { days: f.attributionWindowDays })}
      </p>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="scroll-x -mx-1 flex gap-2 px-1" role="group" aria-label={a.people.segment}>
          {PEOPLE_SEGMENTS.map((s) => (
            <Link key={s} href={href(s)} className="chip" aria-current={segment === s ? "true" : undefined}>
              {segLabel[s]}
            </Link>
          ))}
        </div>
        <SearchBox placeholder={a.peopleUi.searchPlaceholder} initial={q} />
      </div>

      {people.rows.length === 0 ? (
        <div className="card">
          <EmptyState icon="users" title={a.peopleUi.empty} hint={a.ui.noResultsHint} />
        </div>
      ) : (
        <>
          <TableWrap caption={a.people.title}>
            <thead>
              <tr>
                <Th>{a.people.user}</Th>
                <Th>{a.peopleUi.visitorKey}</Th>
                <Th>{a.people.consent}</Th>
                <Th>{a.people.firstSeen}</Th>
                <Th>{a.people.lastSeen}</Th>
                <Th num>{a.people.views}</Th>
                <Th num>{a.peopleUi.clicks}</Th>
                <Th num>{a.peopleUi.confirmedCol}</Th>
              </tr>
            </thead>
            <tbody>
              {people.rows.map((p) => (
                <tr key={p.id} data-warn={p.clicks > 0 && p.confirmed === 0}>
                  <Td label={a.people.user}>
                    {p.userId ? (
                      <div className="min-w-0">
                        <p className="truncate font-medium text-fg">{p.name}</p>
                        <p className="truncate text-[12.5px] text-fg-3" dir="ltr">
                          {p.email}
                        </p>
                      </div>
                    ) : (
                      <span className="badge badge-muted">{a.peopleUi.anonymous}</span>
                    )}
                  </Td>
                  <Td label={a.peopleUi.visitorKey}>
                    <span className="code" dir="ltr">
                      {p.key.slice(0, 10)}…
                    </span>
                  </Td>
                  <Td label={a.people.consent}>
                    <span className={cn("badge", p.consent === "all" ? "badge-cyan" : "badge-muted")}>{p.consent === "all" ? a.peopleUi.consentAll : p.consent === "essential" ? a.peopleUi.consentEssential : a.peopleUi.consentNone}</span>
                  </Td>
                  <Td label={a.people.firstSeen}><span className="tnum text-fg-3">{fmtDateTime(locale, p.firstSeenAt)}</span></Td>
                  <Td label={a.people.lastSeen}><span className="tnum text-fg-3">{fmtDateTime(locale, p.lastSeenAt)}</span></Td>
                  <Td label={a.people.views} num>{fmtNumber(locale, p.views)}</Td>
                  <Td label={a.peopleUi.clicks} num><span className={p.clicks ? "text-cyan-300" : undefined}>{fmtNumber(locale, p.clicks)}</span></Td>
                  <Td label={a.peopleUi.confirmedCol} num><span className={p.confirmed ? "font-semibold text-success" : undefined}>{fmtNumber(locale, p.confirmed)}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination paged={people} basePath={withLocale(locale, "/admin/people")} params={{ segment: segment !== "all" ? segment : undefined, range: rangeKey !== "30d" ? rangeKey : undefined, q: q || undefined }} locale={locale} dict={dict} />
        </>
      )}
    </div>
  );
}
