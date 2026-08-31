import type { ReactNode, TdHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Responsive table shell: real table ≥768px, stacked cards below (see admin.css). */
export function TableWrap({ children, className, caption }: { children: ReactNode; className?: string; caption?: string }) {
  return (
    <div className={cn("md:table-wrap md:overflow-x-auto", className)}>
      <table className="admin-table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className, num }: { children?: ReactNode; className?: string; num?: boolean }) {
  return (
    <th scope="col" className={cn(num && "cell-num", className)}>
      {children}
    </th>
  );
}

export function Td({ label, children, className, num, actions, hideMobile, ...rest }: { label?: string; children?: ReactNode; num?: boolean; actions?: boolean; hideMobile?: boolean } & TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td data-label={label} className={cn(num && "cell-num", actions && "cell-actions", hideMobile && "cell-hide-mobile", className)} {...rest}>
      {children}
    </td>
  );
}
