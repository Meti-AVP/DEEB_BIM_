export type VideoInfo =
  | { kind: "youtube"; id: string; embed: string; poster: string; host: string }
  | { kind: "vimeo"; id: string; embed: string; poster: null; host: string }
  | { kind: "link"; href: string; host: string };

/** Detect YouTube / Vimeo URLs for a privacy-friendly click-to-load embed; anything else becomes a plain link. */
export function parseVideo(url: string): VideoInfo | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname.startsWith("/embed/") || u.pathname.startsWith("/shorts/")) id = u.pathname.split("/")[2] ?? "";
    else id = u.searchParams.get("v") ?? "";
    if (/^[\w-]{6,20}$/.test(id)) {
      return {
        kind: "youtube",
        id,
        embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
        poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        host: "YouTube",
      };
    }
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/(\d{5,})/);
    if (m) {
      return { kind: "vimeo", id: m[1], embed: `https://player.vimeo.com/video/${m[1]}?autoplay=1&dnt=1`, poster: null, host: "Vimeo" };
    }
  }
  return { kind: "link", href: url, host };
}
