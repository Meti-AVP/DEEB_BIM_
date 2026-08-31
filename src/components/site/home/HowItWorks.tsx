import type { Dictionary } from "@/i18n/dictionaries/en";
import { tpl } from "@/i18n";
import { Reveal } from "@/components/motion/Reveal";
import { Icon, type IconName } from "@/components/site/Icons";

export function HowItWorks({ dict }: { dict: Dictionary }) {
  const steps: { title: string; body: string; icon: IconName }[] = [
    { title: dict.home.how1Title, body: dict.home.how1Body, icon: "eye" },
    { title: dict.home.how2Title, body: dict.home.how2Body, icon: "user" },
    { title: dict.home.how3Title, body: dict.home.how3Body, icon: "shield" },
  ];
  return (
    <section className="section" aria-labelledby="how-title">
      <div className="container-x">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">{dict.home.howEyebrow}</p>
          <h2 id="how-title" className="h-section mt-3">
            {dict.home.howTitle}
          </h2>
          <p className="lead mt-3">{dict.home.howSub}</p>
        </Reveal>

        <div className="relative mt-14">
          {/* connecting line (desktop: horizontal; mobile: vertical) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute start-[27px] top-10 bottom-10 w-px bg-gradient-to-b from-brand-500/0 via-brand-400/60 to-cyan-400/0 md:inset-x-[16%] md:top-[28px] md:bottom-auto md:h-px md:w-auto md:bg-gradient-to-r rtl:md:bg-gradient-to-l"
          />
          <Reveal
            stagger
            as="ol"
            className="relative grid gap-8 md:grid-cols-3 md:gap-6"
          >
            {steps.map((s, i) => (
              <li
                key={s.title}
                className="relative flex gap-5 md:flex-col md:items-center md:text-center"
              >
                <span className="relative z-[1] grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-brand-400/30 bg-surface-2 text-brand-300 shadow-[var(--shadow-glow)]">
                  <Icon name={s.icon} size={22} />
                  <span
                    className="absolute -end-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-[11px] font-bold text-[#180905] tnum"
                    aria-label={tpl(dict.common.step, { n: i + 1 })}
                  >
                    {i + 1}
                  </span>
                </span>
                <div className="md:mt-5 md:max-w-xs">
                  <h3 className="font-display text-[22px] font-bold leading-tight">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-fg-2">
                    {s.body}
                  </p>
                </div>
              </li>
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
