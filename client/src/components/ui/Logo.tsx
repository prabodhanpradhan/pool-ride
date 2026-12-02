type LogoProps = {
  /** Hide the wordmark and show only the symbol. */
  compact?: boolean;
  className?: string;
};

export function Logo({ compact = false, className }: LogoProps) {
  return (
    <span className={`logo ${className ?? ''}`}>
      <svg className="logo__mark" width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="var(--color-primary)" />
        <path
          d="M11 27.5V13.8c0-1 .8-1.8 1.8-1.8h7.4a6.6 6.6 0 0 1 0 13.2H16"
          fill="none"
          stroke="#fff"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="27.6" cy="27.4" r="3.2" fill="#fff" />
      </svg>
      {!compact && (
        <span className="logo__word">
          Pool<span>Ride</span>
        </span>
      )}
    </span>
  );
}
