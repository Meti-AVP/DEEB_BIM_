import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { AuthCard } from "@/components/site/auth/AuthCard";
import { ForgotForm } from "@/components/site/auth/ForgotForm";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(isLocale(locale) ? locale : "en");
  return { title: dict.auth.forgotTitle, description: dict.auth.forgotSub, robots: { index: false } };
}

export default async function ForgotPage({ params }: { params: Params }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dict = await getDictionary(locale);

  return (
    <AuthCard
      title={dict.auth.forgotTitle}
      sub={dict.auth.forgotSub}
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
      <ForgotForm />
    </AuthCard>
  );
}
