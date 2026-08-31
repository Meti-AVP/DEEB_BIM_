import type { Locale } from "@/i18n/config";
import type { SiteSettings } from "@/lib/settings";
import { renderMarkdown } from "@/lib/utils";

export type LegalKind = "privacy" | "terms";
export type LegalDoc = {
  title: string;
  updatedAt: string;
  /** sanitized HTML (renderMarkdown output) with ids injected on h2 headings */
  html: string;
  toc: { id: string; label: string }[];
};

/* ───────────────────────── default policy texts ─────────────────────────
   Written for THIS site. Admin-authored text in settings.legal.* overrides these.
   Markdown: "# Heading" → <h2>, "## Heading" → <h3>. */

const PRIVACY_EN = `
# Who we are
DEEB BIM (deebbim) is a showcase and product hub for Revit, Dynamo and HVAC add-ins developed by {founder}. This policy explains what data the site collects, why, and how long it is kept. Payment, invoicing, refunds and license delivery are handled by our external store, **{store}**, under its own privacy policy.

# What we collect and why
**Essential visitor identifier.** When you first visit, the site sets a first-party cookie named \`deeb_vid\` containing a random identifier. It is required for the site to work: it lets us attribute a purchase you start here to the visit that produced it, and it protects forms against abuse. We also store a hashed (one-way) form of your IP address and browser user-agent, the referring page and any UTM parameters in the URL.

**Session cookie.** If you create an account and sign in, an HttpOnly cookie named \`deeb_session\` keeps you signed in. It contains an opaque token, never your password.

**Consent cookie.** Your privacy choice is stored in a cookie named \`deeb_consent\` (\`essential\` or \`all\`) for twelve months so we do not ask again.

**Optional analytics.** Only if you choose "Allow analytics", the site records page views and add-in views (path, referrer, UTM, your visitor identifier). These are first-party events stored in our own database; no third-party analytics scripts are loaded.

**Account data.** When you register we store your name, email address, a salted hash of your password, and optionally your company and discipline. We also record sign-in times and a hash of the device signals used to secure your session.

**Purchase attribution.** When you click a purchase button, the site creates a click identifier (\`deeb_click_id\`), records it together with your visitor identifier and, if signed in, your account, and forwards it — with UTM parameters — to the external store as part of the checkout link. If your account setting allows it, your email address may be passed to the store to pre-fill checkout.

**Order metadata from the store.** After a purchase, the store sends us a signed notification containing the order number, product, amount and currency, status, the buyer email and the click identifier. We never receive or store card numbers or other payment instrument data.

**Messages.** If you use the contact form we store the name, email, subject and message you submit, plus your visitor identifier, so the developer can reply.

# Cookies at a glance
- \`deeb_vid\` — essential, first-party, 13 months.
- \`deeb_session\` — essential, only when signed in, 30 days (sliding).
- \`deeb_consent\` — essential (stores your choice), 12 months.
- \`deeb_locale\` — essential, remembers your language.
No advertising cookies. No cross-site tracking.

# Legal bases
We process essential data because it is necessary to provide the site and to perform the contract you enter into when you buy a license (attribution and showing your purchases in your account). Optional analytics are processed only with your consent, which you can withdraw at any time from "Cookie preferences" in the footer.

# Retention
- Analytics events: **12 months**, then deleted or aggregated.
- Sessions: **30 days** of inactivity, then expired and removed.
- Contact messages: **12 months** after they are handled.
- Purchase records and click attribution: kept while your account exists and as required for accounting.
- Account data: until you request deletion; requests are processed within 30 days unless legal retention applies.

# Where data is stored
The site runs on Vercel with a Neon Postgres database and Vercel Blob storage for images. Transactional email, when enabled, is sent through Resend. Each provider processes data on our behalf under a data-processing agreement.

# Your rights
Depending on where you live you may have the right to access, correct, export or delete your personal data, to restrict or object to processing, and to lodge a complaint with a supervisory authority. Signed-in users can update their profile and request deletion from the account page. For anything else, contact us using the details below.

# External store boundary
Checkout, invoices, VAT handling, refunds and license keys are provided by {store}. Data you enter on their checkout pages is governed by their privacy policy. We only receive the order metadata described above.

# Changes and contact
We may update this policy as the site evolves; the date at the top reflects the latest version. Questions or requests: use the contact page on this site.
`;

const PRIVACY_AR = `
# من نحن
DEEB BIM هو موقع عرض ومركز منتجات لإضافات Revit وDynamo وHVAC من تطوير {founder}. توضح هذه السياسة البيانات التي يجمعها الموقع، وسبب جمعها، ومدة الاحتفاظ بها. الدفع والفواتير والاسترداد وتسليم التراخيص تتم عبر متجرنا الخارجي **{store}** وفق سياسة الخصوصية الخاصة به.

# ما الذي نجمعه ولماذا
**معرّف الزائر الأساسي.** عند زيارتك الأولى يضع الموقع كوكي من الطرف الأول باسم \`deeb_vid\` يحتوي معرّفًا عشوائيًا. هذا الكوكي ضروري لعمل الموقع: فهو يسمح لنا بربط عملية شراء تبدأها هنا بالزيارة التي أدت إليها، ويحمي النماذج من إساءة الاستخدام. نخزّن أيضًا صيغة مشفّرة (أحادية الاتجاه) من عنوان IP ومتصفحك، والصفحة المُحيلة، وأي معاملات UTM في الرابط.

**كوكي الجلسة.** إذا أنشأت حسابًا وسجّلت الدخول، يُبقيك كوكي HttpOnly باسم \`deeb_session\` مسجّلًا. يحتوي رمزًا مبهمًا فقط، ولا يحتوي كلمة مرورك أبدًا.

**كوكي الموافقة.** يُحفظ اختيارك للخصوصية في كوكي باسم \`deeb_consent\` (\`essential\` أو \`all\`) لمدة اثني عشر شهرًا حتى لا نسألك مجددًا.

**تحليلات اختيارية.** فقط إذا اخترت «السماح بالتحليلات» يسجّل الموقع مشاهدات الصفحات والإضافات (المسار، المُحيل، UTM، ومعرّف الزائر). هذه أحداث من الطرف الأول تُخزَّن في قاعدة بياناتنا؛ لا نحمّل أي سكربتات تحليلات خارجية.

**بيانات الحساب.** عند التسجيل نخزّن اسمك وبريدك الإلكتروني وصيغة مشفّرة (hash) من كلمة مرورك، واختياريًا شركتك وتخصصك. كما نسجّل أوقات تسجيل الدخول وصيغة مشفّرة من إشارات الجهاز المستخدمة لتأمين جلستك.

**ربط عمليات الشراء.** عند الضغط على زر الشراء يُنشئ الموقع معرّف نقرة (\`deeb_click_id\`) ويسجّله مع معرّف الزائر ومع حسابك إن كنت مسجّلًا، ثم يمرّره — مع معاملات UTM — إلى المتجر الخارجي ضمن رابط الدفع. إذا سمحت إعدادات الموقع بذلك، قد يُمرَّر بريدك الإلكتروني للمتجر لتعبئة صفحة الدفع مسبقًا.

**بيانات الطلب من المتجر.** بعد الشراء يرسل لنا المتجر إشعارًا موقّعًا يحتوي رقم الطلب والمنتج والمبلغ والعملة والحالة وبريد المشتري ومعرّف النقرة. لا نستلم ولا نخزّن أرقام البطاقات أو أي بيانات وسائل دفع.

**الرسائل.** عند استخدام نموذج التواصل نخزّن الاسم والبريد والموضوع والرسالة، إضافة إلى معرّف الزائر، حتى يتمكن المطوّر من الرد.

# الكوكيز باختصار
- \`deeb_vid\` — أساسي، من الطرف الأول، 13 شهرًا.
- \`deeb_session\` — أساسي، عند تسجيل الدخول فقط، 30 يومًا (متجدد).
- \`deeb_consent\` — أساسي (يحفظ اختيارك)، 12 شهرًا.
- \`deeb_locale\` — أساسي، يتذكر لغتك.
لا كوكيز إعلانية. لا تتبّع بين المواقع.

# الأسس القانونية
نعالج البيانات الأساسية لأنها ضرورية لتقديم الموقع ولتنفيذ العقد الذي تدخل فيه عند شراء ترخيص (الربط وعرض مشترياتك في حسابك). التحليلات الاختيارية تُعالَج فقط بموافقتك، ويمكنك سحبها في أي وقت من «تفضيلات الكوكيز» في أسفل الصفحة.

# مدة الاحتفاظ
- أحداث التحليلات: **12 شهرًا** ثم تُحذف أو تُجمَّع.
- الجلسات: **30 يومًا** من عدم النشاط ثم تنتهي وتُحذف.
- رسائل التواصل: **12 شهرًا** بعد معالجتها.
- سجلات الشراء وربط النقرات: تُحفظ ما دام حسابك قائمًا وبحسب متطلبات المحاسبة.
- بيانات الحساب: حتى تطلب الحذف؛ تُعالَج الطلبات خلال 30 يومًا ما لم يوجد التزام قانوني بالاحتفاظ.

# أين تُخزَّن البيانات
يعمل الموقع على Vercel مع قاعدة بيانات Neon Postgres وتخزين Vercel Blob للصور. تُرسل رسائل البريد، عند تفعيلها، عبر Resend. كل مزوّد يعالج البيانات نيابةً عنا وفق اتفاقية معالجة بيانات.

# حقوقك
بحسب مكان إقامتك قد يكون لك الحق في الوصول إلى بياناتك الشخصية أو تصحيحها أو تصديرها أو حذفها، وتقييد المعالجة أو الاعتراض عليها، وتقديم شكوى إلى جهة رقابية. يمكن للمستخدمين المسجّلين تحديث ملفهم وطلب الحذف من صفحة الحساب. لأي أمر آخر تواصل معنا عبر البيانات أدناه.

# حدود المتجر الخارجي
الدفع والفواتير وضريبة القيمة المضافة والاسترداد ومفاتيح الترخيص يقدّمها {store}. البيانات التي تدخلها على صفحات الدفع لديهم تخضع لسياسة الخصوصية الخاصة بهم. نحن نستلم فقط بيانات الطلب الموضحة أعلاه.

# التغييرات والتواصل
قد نحدّث هذه السياسة مع تطوّر الموقع؛ التاريخ في الأعلى يعكس أحدث نسخة. للأسئلة أو الطلبات: استخدم صفحة التواصل في هذا الموقع.
`;

const TERMS_EN = `
# Using this site
By using DEEB BIM you agree to these terms. The site presents Revit, Dynamo and HVAC add-ins developed by {founder}, provides documentation and compatibility details, and links you to our external store to obtain a license. If you do not agree, please do not use the site.

# Product information
We work hard to keep descriptions, feature lists, workflow steps and compatibility notes accurate, but software and Autodesk Revit change. Information on this site is provided for evaluation and does not form part of a contract of sale. Always check the "Compatibility" and "Support & known limitations" sections before purchasing, and contact us if you are unsure.

# External checkout
Licenses are sold by **{store}**, which acts as the merchant of record. Prices, taxes, invoices, refunds and license keys are governed by the store's terms. Clicking a purchase button on this site creates an attribution identifier and redirects you to the store; it does not create an order. An order exists only when the store confirms it.

# Accounts
You may be asked to create a free account before being redirected to the store so that confirmed orders can be linked to you. You are responsible for keeping your credentials confidential and for activity under your account. We may suspend accounts used for abuse, fraud or automated scraping.

# Intellectual property
The add-ins, their names, documentation, screenshots, videos, the DEEB BIM mark and this website are the intellectual property of {founder}. Buying a license grants the usage rights described in the store's license terms; it does not transfer ownership or permit redistribution, reverse engineering or resale.

# Acceptable use
Do not attempt to bypass the purchase redirect, forge webhook notifications, probe or overload the service, submit unlawful or abusive content through the contact form, or use the site in a way that violates applicable law.

# Liability
The site is provided "as is". To the fullest extent permitted by law we exclude warranties of any kind and are not liable for indirect or consequential loss arising from the use of this site or reliance on its content. Nothing here limits liability that cannot be limited by law. Warranty and support for purchased add-ins are described on each product page and in the store's terms.

# Third-party links
Links to the external store, documentation hosts or video platforms lead to sites we do not control. Their content and policies are their own.

# Changes
We may update these terms; the date at the top reflects the current version. Continued use after a change means you accept the updated terms.

# Contact
Questions about these terms: use the contact page on this site.
`;

const TERMS_AR = `
# استخدام هذا الموقع
باستخدامك DEEB BIM فإنك توافق على هذه الشروط. يعرض الموقع إضافات Revit وDynamo وHVAC من تطوير {founder}، ويقدّم التوثيق وتفاصيل التوافق، ويحوّلك إلى متجرنا الخارجي للحصول على ترخيص. إن لم توافق، يُرجى عدم استخدام الموقع.

# معلومات المنتجات
نبذل جهدنا للحفاظ على دقة الأوصاف وقوائم المميزات وخطوات العمل وملاحظات التوافق، لكن البرامج وAutodesk Revit تتغير. المعلومات في هذا الموقع مقدَّمة لغرض التقييم ولا تشكّل جزءًا من عقد بيع. راجع دائمًا قسمي «التوافق» و«الدعم والقيود المعروفة» قبل الشراء، وتواصل معنا إن لم تكن متأكدًا.

# الدفع الخارجي
تُباع التراخيص عبر **{store}** بصفته البائع المسجَّل. الأسعار والضرائب والفواتير والاسترداد ومفاتيح الترخيص تخضع لشروط المتجر. الضغط على زر الشراء في هذا الموقع يُنشئ معرّف ربط ويحوّلك إلى المتجر؛ ولا يُنشئ طلبًا. الطلب يوجد فقط عندما يؤكده المتجر.

# الحسابات
قد يُطلب منك إنشاء حساب مجاني قبل تحويلك إلى المتجر حتى تُربط الطلبات المؤكَّدة بك. أنت مسؤول عن سرية بيانات الدخول وعن أي نشاط على حسابك. قد نوقف الحسابات المستخدمة في إساءة الاستخدام أو الاحتيال أو الجمع الآلي للبيانات.

# الملكية الفكرية
الإضافات وأسماؤها وتوثيقها ولقطات الشاشة والفيديوهات وعلامة DEEB BIM وهذا الموقع ملكية فكرية لـ {founder}. شراء ترخيص يمنحك حقوق الاستخدام الموضحة في شروط ترخيص المتجر؛ ولا ينقل الملكية ولا يسمح بإعادة التوزيع أو الهندسة العكسية أو إعادة البيع.

# الاستخدام المقبول
لا تحاول تجاوز مسار الشراء، أو تزوير إشعارات الـ webhook، أو فحص الخدمة أو إثقالها، أو إرسال محتوى غير قانوني أو مسيء عبر نموذج التواصل، أو استخدام الموقع بطريقة تخالف القانون المعمول به.

# المسؤولية
يُقدَّم الموقع «كما هو». إلى أقصى حد يسمح به القانون نستبعد الضمانات من أي نوع ولسنا مسؤولين عن أي خسارة غير مباشرة أو تبعية ناتجة عن استخدام هذا الموقع أو الاعتماد على محتواه. لا شيء هنا يحدّ من مسؤولية لا يمكن الحد منها قانونًا. الضمان والدعم للإضافات المشتراة موضحان في صفحة كل منتج وفي شروط المتجر.

# روابط الأطراف الأخرى
الروابط إلى المتجر الخارجي أو مواقع التوثيق أو منصات الفيديو تقود إلى مواقع لا نتحكم فيها. محتواها وسياساتها تخصّها.

# التغييرات
قد نحدّث هذه الشروط؛ التاريخ في الأعلى يعكس النسخة الحالية. استمرارك في الاستخدام بعد أي تغيير يعني قبولك للشروط المحدّثة.

# التواصل
للأسئلة حول هذه الشروط: استخدم صفحة التواصل في هذا الموقع.
`;

function slugifyHeading(text: string, used: Set<string>, fallbackIndex: number): string {
  const base =
    text
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || `section-${fallbackIndex}`;
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

/** Add ids to <h2> headings and build a table of contents. */
export function withHeadingIds(html: string): { html: string; toc: { id: string; label: string }[] } {
  const toc: { id: string; label: string }[] = [];
  const used = new Set<string>();
  let i = 0;
  const out = html.replace(/<h2>(.*?)<\/h2>/g, (_m, inner: string) => {
    const label = inner.replace(/<[^>]+>/g, "");
    const id = slugifyHeading(label, used, ++i);
    toc.push({ id, label });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

function fill(md: string, vars: Record<string, string>): string {
  return md.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
}

export function getLegal(kind: LegalKind, locale: Locale, settings: SiteSettings, titles: { privacy: string; terms: string }): LegalDoc {
  const ar = locale === "ar";
  const custom = kind === "privacy" ? (ar ? settings.legal.privacyAr : settings.legal.privacyEn) : ar ? settings.legal.termsAr : settings.legal.termsEn;
  const fallback = kind === "privacy" ? (ar ? PRIVACY_AR : PRIVACY_EN) : ar ? TERMS_AR : TERMS_EN;
  const founder = ar && settings.about.founderNameAr ? settings.about.founderNameAr : settings.about.founderName;
  const vars = { founder, store: settings.commerce.marketplaceName || "Lemon Squeezy" };
  const md = custom.trim() ? custom : fill(fallback, vars);
  const { html, toc } = withHeadingIds(renderMarkdown(md));
  return { title: kind === "privacy" ? titles.privacy : titles.terms, updatedAt: settings.legal.updatedAt, html, toc };
}
