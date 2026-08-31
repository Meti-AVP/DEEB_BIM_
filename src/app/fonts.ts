import localFont from "next/font/local";

/**
 * Thmanyah typeface family (Arabic + Latin) — bundled locally.
 * Sans  → UI/body · Serif Display → hero & section headings · Serif Text → long-form.
 */
export const thmanyahSans = localFont({
  src: [
    { path: "../fonts/thmanyahsans-Light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/thmanyahsans-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/thmanyahsans-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/thmanyahsans-Bold.woff2", weight: "700", style: "normal" },
    { path: "../fonts/thmanyahsans-Black.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-thmanyah-sans",
  display: "swap",
  preload: true,
});

export const thmanyahDisplay = localFont({
  src: [
    { path: "../fonts/thmanyahserifdisplay-Light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/thmanyahserifdisplay-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/thmanyahserifdisplay-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/thmanyahserifdisplay-Bold.woff2", weight: "700", style: "normal" },
    { path: "../fonts/thmanyahserifdisplay-Black.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-thmanyah-display",
  display: "swap",
  preload: true,
});

export const thmanyahText = localFont({
  src: [
    { path: "../fonts/thmanyahseriftext-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/thmanyahseriftext-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/thmanyahseriftext-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-thmanyah-text",
  display: "swap",
  preload: false,
});

export const fontClassNames = `${thmanyahSans.variable} ${thmanyahDisplay.variable} ${thmanyahText.variable}`;
