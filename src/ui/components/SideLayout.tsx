import type { ReactNode } from "react";

export type SideLayoutProps = {
  children: ReactNode;
  /** Optional content for the left showcase (empty for now). */
  showcase?: ReactNode;
  className?: string;
};

/** Right-third form panel with left showcase reserved for shared display. */
export function SideLayout({ children, showcase, className }: SideLayoutProps) {
  return (
    <div className={["side-layout", className].filter(Boolean).join(" ")}>
      <div className="side-layout__showcase">{showcase}</div>
      <div className="side-layout__divider" aria-hidden="true" />
      <div className="side-layout__panel">{children}</div>
    </div>
  );
}
