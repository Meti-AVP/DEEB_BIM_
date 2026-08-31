import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { AuthCard } from "@/components/site/auth/AuthCard";
import { ResetForm } from "@/components/site/auth/ResetForm";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(isLocale(locale) ? locale : "en");
  return { title: dict.auth.resetTitle, description: dict.auth.resetSub, robots: { index: false } };
}

export default async function ResetPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ locale: raw }, sp] = await Promise.all([params, searchParams]);
  const locale: Locale = isLocale(raw) ? raw : "en";
  const token = first(sp.token).slice(0, 200);
  const dict = await getDictionary(locale);

  return (
    <AuthCard
      title={dict.auth.resetTitle}
      sub={dict.auth.resetSub}
      footer={
        <>
          {dict.auth.haveAccount}{" "}
          <Link href={withLocale(locale, "/signin")} className="font-semibold text-brand-300 underline-offset-4 hover:underline">
            {dict.common.signIn}
          </Link>
        </>
      }
      backHref={withLocale(locale, "/signin")}
      backLabel={dict.auth.backToSignIn}
    >
      <ResetForm token={token} />
    </AuthCard>
  );
}
