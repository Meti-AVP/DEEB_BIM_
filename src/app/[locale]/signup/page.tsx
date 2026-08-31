import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { isGoogleEnabled } from "@/lib/auth/google";
import { AuthCard } from "@/components/site/auth/AuthCard";
import { SignUpForm } from "@/components/site/auth/SignUpForm";
import { FormAlert } from "@/components/site/auth/fields";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const safePath = (v: string) => (v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "");

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(isLocale(locale) ? locale : "en");
  return { title: dict.common.signUp, description: dict.auth.signUpSub, robots: { index: false } };
}

export default async function SignUpPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ locale: raw }, sp] = await Promise.all([params, searchParams]);
  const locale: Locale = isLocale(raw) ? raw : "en";
  const returnTo = safePath(first(sp.returnTo));
  const oauthRaw = first(sp.oauth);
  const oauthError = oauthRaw === "failed" || oauthRaw === "unavailable" ? oauthRaw : undefined;
  const googleEnabled = isGoogleEnabled();

  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(returnTo ? withLocale(locale, returnTo) : withLocale(locale, user.role === "admin" ? "/admin" : "/account"));

  const dict = await getDictionary(locale);
  const signinHref = `${withLocale(locale, "/signin")}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`;

  return (
    <AuthCard
      title={dict.auth.signUpTitle}
      sub={dict.auth.signUpSub}
      notice={returnTo ? <FormAlert tone="info">{dict.auth.returnNotice}</FormAlert> : null}
      footer={
        <>
          {dict.auth.haveAccount}{" "}
          <Link href={signinHref} className="font-semibold text-brand-300 underline-offset-4 hover:underline">
            {dict.common.signIn}
          </Link>
        </>
      }
      backHref={withLocale(locale, "/")}
      backLabel={dict.common.home}
    >
      <SignUpForm returnTo={returnTo || undefined} googleEnabled={googleEnabled} oauthError={oauthError} />
    </AuthCard>
  );
}
