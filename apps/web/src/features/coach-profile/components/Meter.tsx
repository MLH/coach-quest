type MeterTone = "stamina" | "experience";

const TONE: Record<MeterTone, { from: string; to: string; text: string }> = {
  stamina: { from: "from-mlh-green", to: "to-mlh-green/60", text: "text-mlh-green" },
  experience: { from: "from-mlh-yellow", to: "to-mlh-orange", text: "text-mlh-yellow" },
};

interface MeterProps {
  tone: MeterTone;
  label: string;
  value: number;
  max: number;
  valueLabel: string;
  caption: string;
}

export function Meter({ tone, label, value, max, valueLabel, caption }: MeterProps) {
  const palette = TONE[tone];
  const ratio = Math.max(0, Math.min(1, max === 0 ? 0 : value / max));
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold tracking-[0.12em] text-ink-muted uppercase">{label}</span>
        <span className={`font-bold ${palette.text}`}>{valueLabel}</span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-mlh-navy/80 ring-1 ring-inset ring-line/70"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r ${palette.from} ${palette.to}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] text-ink-faint">{caption}</p>
    </div>
  );
}
