type MeterKind = "xp" | "stamina" | "training";

const LABEL: Record<MeterKind, string> = {
  xp: "Experience",
  stamina: "Stamina",
  training: "Training",
};

interface MeterProps {
  kind: MeterKind;
  value: number;
  max?: number;
  valueLabel: string;
  caption?: string;
}

export function Meter({ kind, value, max = 100, valueLabel, caption }: MeterProps) {
  const clamped = Math.max(0, Math.min(value, max));
  const pct = max === 0 ? 0 : Math.round((clamped / max) * 100);
  return (
    <div>
      <div
        className={`meter meter--${kind}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-label={LABEL[kind]}
      >
        <div className="meter__fill" style={{ width: `${pct}%` }} />
        <span className="meter__label">{valueLabel}</span>
      </div>
      {caption ? <p className="meter__caption">{caption}</p> : null}
    </div>
  );
}
