interface EditableTextProps {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}

export function EditableText({ label, value, editing, onChange, placeholder, multiline = false, rows = 3 }: EditableTextProps) {
  if (!editing) {
    return (
      <p className={`text-sm leading-relaxed ${value ? "text-ink" : "text-ink-faint italic"}`}>
        {value || placeholder || "Not set"}
      </p>
    );
  }
  const shared = {
    value,
    placeholder,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    className:
      "focus-ring w-full rounded-lg border border-line bg-mlh-navy/60 px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint",
  };
  return multiline ? (
    <textarea aria-label={label} rows={rows} {...shared} />
  ) : (
    <input aria-label={label} {...shared} />
  );
}
