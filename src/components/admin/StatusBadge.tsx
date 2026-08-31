import type { Dictionary } from "@/i18n/dictionaries/en";
import type { MatchStatus, MessageStatus, PurchaseStatus, ReleaseStatus } from "@/db/schema";
import { cn } from "@/lib/utils";

type Kind =
  | { kind: "purchase"; value: PurchaseStatus }
  | { kind: "match"; value: MatchStatus }
  | { kind: "message"; value: MessageStatus }
  | { kind: "product"; value: "draft" | "published" }
  | { kind: "release"; value: ReleaseStatus }
  | { kind: "outcome"; value: string };

function resolve(dict: Dictionary, k: Kind): { label: string; cls: string; dot?: boolean } {
  const a = dict.admin;
  switch (k.kind) {
    case "purchase": {
      const label = dict.status[k.value] ?? k.value;
      const cls = k.value === "active" ? "badge-success" : k.value === "pending" ? "badge-warn" : k.value === "refunded" || k.value === "revoked" ? "badge-danger" : "badge-muted";
      return { label, cls, dot: true };
    }
    case "match": {
      const map: Record<MatchStatus, [string, string]> = {
        click: [a.purchases.matchClick, "badge-cyan"],
        email: [a.purchases.matchEmail, "badge"],
        manual: [a.purchases.matchManual, "badge-muted"],
        unmatched: [a.purchases.matchNone, "badge-warn"],
      };
      const [label, cls] = map[k.value];
      return { label, cls };
    }
    case "message": {
      const map: Record<MessageStatus, [string, string]> = { new: [a.messages.new, "badge-cyan"], read: [a.messages.read, "badge-muted"], archived: [a.messages.archived, "badge-muted"] };
      const [label, cls] = map[k.value];
      return { label, cls, dot: k.value === "new" };
    }
    case "product":
      return k.value === "published" ? { label: dict.common.published, cls: "badge-success", dot: true } : { label: dict.common.draft, cls: "badge-muted" };
    case "release": {
      const map: Record<ReleaseStatus, [string, string]> = { stable: [dict.catalog.stable, "badge-success"], beta: [dict.catalog.beta, "badge-cyan"], coming_soon: [dict.catalog.comingSoon, "badge-ember"] };
      const [label, cls] = map[k.value];
      return { label, cls };
    }
    case "outcome":
      return { label: k.value, cls: k.value === "ok" || k.value === "accepted" ? "badge-success" : "badge-danger" };
  }
}

export function StatusBadge({ dict, className, ...k }: Kind & { dict: Dictionary; className?: string }) {
  const r = resolve(dict, k);
  return (
    <span className={cn("badge", r.cls, className)}>
      {r.dot ? <span className="dot" aria-hidden="true" /> : null}
      {r.label}
    </span>
  );
}
