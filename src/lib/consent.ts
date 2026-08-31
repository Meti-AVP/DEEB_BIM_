/** Cookie holding the visitor's analytics choice. Shared by server (layout, API) and client (banner, tracker). */
export const CONSENT_COOKIE = "deeb_consent";
export type ConsentChoice = "essential" | "all";
