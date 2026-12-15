import type { ReactNode } from "react";

export type PanelOwner = "zoho" | "app";

export function SourceChip({ owner }: { owner: PanelOwner }) {
  const isZoho = owner === "zoho";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
        isZoho
          ? "border-mlh-blue/60 bg-mlh-blue/20 text-ink"
          : "border-mlh-yellow/60 bg-mlh-yellow/15 text-mlh-yellow"
      }`}
      title={isZoho ? "Read-only: synced from Zoho" : "Owned by Coach Quest, editable here"}
    >
      {isZoho ? "Zoho" : "Editable"}
    </span>
  );
}

interface ProfilePanelProps {
  title: string;
  description?: string;
  owner: PanelOwner;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ProfilePanel({ title, description, owner, action, children, className = "" }: ProfilePanelProps) {
  return (
    <section className={`rounded-card border border-line/80 bg-surface-raised/60 p-5 backdrop-blur-sm ${className}`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[11px] font-bold tracking-[0.16em] text-ink-muted uppercase">{title}</h2>
          {description ? <p className="mt-1 text-xs text-ink-faint">{description}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          <SourceChip owner={owner} />
        </div>
      </header>
      {children}
    </section>
  );
}
