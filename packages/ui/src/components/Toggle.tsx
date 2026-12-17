interface ToggleProps {
  on: boolean;
  onChange?: (on: boolean) => void;
  label: string;
  /** Settings rows already supply a visible label. */
  showLabel?: boolean;
  disabled?: boolean;
  hint?: string;
}

export function Toggle({ on, onChange, label, showLabel, disabled, hint }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={hint}
      disabled={disabled || !onChange}
      onClick={() => onChange?.(!on)}
      className="flex min-h-[36px] min-w-[44px] items-center justify-center gap-[8px] rounded-[10px] text-left text-[12px] font-medium text-ui-text disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-[44px]"
    >
      <span aria-hidden className={`flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-[2px] forced-colors:outline motion-safe:transition-colors ${on ? "bg-ui-accent" : "bg-ui-text-3"}`}>
        <span className={`h-[18px] w-[18px] rounded-full bg-ui-bg shadow-sm forced-colors:bg-[ButtonText] forced-colors:[forced-color-adjust:none] motion-safe:transition-transform ${on ? "translate-x-[16px]" : ""}`} />
      </span>
      {showLabel && label}
    </button>
  );
}
