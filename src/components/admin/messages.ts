import type { Dictionary } from "@/i18n/dictionaries/en";

/** Client-safe interpolation (mirrors tpl in @/i18n, which is server-only). */
export function tpl(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

/** Maps Server-Action message codes to localized strings. */
export function messageFor(dict: Dictionary, code: string | undefined, vars?: Record<string, string | number>): string | null {
  if (!code) return null;
  const a = dict.admin;
  const map: Record<string, string> = {
    saved: a.common.saved,
    created: a.products.created,
    deleted: a.products.deleted,
    published: a.productForm.statusPublished,
    unpublished: a.productForm.statusDraft,
    publishBlocked: a.productForm.publishBlocked,
    slugTaken: a.productForm.slugTaken,
    validation: a.products.validation,
    forbidden: a.ui.forbidden,
    error: a.common.error,
    notFound: a.ui.notFound,
    linked: a.purchases.linked,
    userNotFound: a.purchasesUi.userNotFound,
    alreadyLinked: a.purchasesUi.alreadyLinked,
    invalidJson: a.purchasesUi.invalidJson,
    notArray: a.purchasesUi.notArray,
    emptyArray: a.purchasesUi.emptyArray,
    tooMany: a.purchasesUi.tooMany,
    validated: a.purchasesUi.rowsValid,
    imported: a.purchasesUi.importDone,
    messageUpdated: a.messagesUi.updated,
    siteSaved: a.site.saved,
    testCreated: a.integrationUi.testCreated,
    testUpdated: a.integrationUi.testUpdated,
    profileSaved: a.settingsUi.profileSaved,
    passwordChanged: a.settingsUi.passwordChanged,
    wrongPassword: a.settingsUi.wrongPassword,
    passwordMismatch: a.settingsUi.passwordMismatch,
    adminAdded: a.settingsUi.adminAdded,
    adminRemoved: a.settingsUi.adminRemoved,
    cannotDemoteSelf: a.settingsUi.cannotDemoteSelf,
    mediaDeleted: a.media.deleted,
  };
  const text = map[code] ?? a.common.error;
  return vars ? tpl(text, vars) : text;
}

/** Field-level error → localized short label. */
export function fieldErrorFor(dict: Dictionary, err: string | undefined): string | null {
  if (!err) return null;
  const a = dict.admin;
  if (err === "taken") return a.productForm.slugTaken;
  if (err === "notFound") return a.purchasesUi.userNotFound;
  if (err === "linked") return a.purchasesUi.alreadyLinked;
  if (err === "wrong") return a.settingsUi.wrongPassword;
  if (err === "mismatch") return a.settingsUi.passwordMismatch;
  if (/too_big|max/i.test(err)) return a.ui.tooLong;
  if (/required|too_small|min|invalid_type|expected/i.test(err)) return a.ui.required;
  return a.ui.invalid;
}
