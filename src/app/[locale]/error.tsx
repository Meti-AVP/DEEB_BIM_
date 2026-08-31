"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useLocale } from "@/components/site/LocaleProvider";
import { withLocale } from "@/i18n/config";
import { Icon } from "@/components/site/Icons";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale, dict } = useLocale();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section className="section">
      <div className="container-x flex min-h-[50vh] flex-col items-center justify-center text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-danger/10 text-danger">
          <Icon name="warn" size={30} />
        </span>
        <h1 className="h-section mt-6">{dict.errors.errorTitle}</h1>
        <p className="lead mt-3 max-w-md">{dict.errors.errorBody}</p>
        {error.digest ? <p className="mt-2 text-xs text-fg-3">ref: {error.digest}</p> : null}
        <div className="mt-8 flex gap-3">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            {dict.common.tryAgain}
          </button>
          <Link href={withLocale(locale, "/")} className="btn btn-secondary">
            {dict.errors.goHome}
          </Link>
        </div>
      </div>
    </section>
  );
}
