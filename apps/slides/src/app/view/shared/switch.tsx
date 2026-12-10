export function Switch({
  checked,
  onChange,
  label,
  hint,
  wide = false,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label: string;
  readonly hint?: string;
  readonly wide?: boolean;
}) {
  return (
    <label
      className={`no-drag group flex cursor-default items-center gap-3 ${wide ? 'w-full justify-between' : ''}`}
    >
      <span className={`flex flex-col ${wide ? 'text-left' : 'text-right'}`}>
        <span className="text-[13px] font-medium text-ink">{label}</span>
        {hint && <span className="text-[11.5px] text-ink-faint">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors duration-200 ease-out ${checked ? 'bg-spot' : 'bg-[oklch(0.32_0.006_270)]'}`}
      >
        <span
          className={`absolute top-[3px] left-[3px] size-4 rounded-full bg-white shadow-[0_1px_3px_oklch(0_0_0/0.4)] transition-transform duration-200 ease-[var(--ease-drawer)] ${checked ? 'translate-x-4' : ''}`}
        />
      </button>
    </label>
  );
}
