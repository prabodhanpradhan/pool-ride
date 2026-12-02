import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="page-loader">
      <Spinner label={label} />
    </div>
  );
}

type AlertProps = {
  tone?: 'info' | 'error' | 'success' | 'warning';
  children: ReactNode;
};

const alertIcons: Record<NonNullable<AlertProps['tone']>, IconName> = {
  info: 'info',
  error: 'alert',
  success: 'checkCircle',
  warning: 'alert',
};

export function Alert({ tone = 'info', children }: AlertProps) {
  return (
    <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={alertIcons[tone]} size={20} />
      <div>{children}</div>
    </div>
  );
}

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
};

export function EmptyState({ icon = 'route', title, children, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon">
        <Icon name={icon} size={32} />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

type StepperProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  step?: number;
  label: string;
  size?: 'md' | 'lg';
  format?: (value: number) => ReactNode;
};

/** Minus / value / plus control, as used for seats and prices. */
export function Stepper({ value, min, max, onChange, step = 1, label, size = 'md', format }: StepperProps) {
  return (
    <div className={`stepper stepper--${size}`} role="group" aria-label={label}>
      <button
        type="button"
        className="stepper__btn"
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
      >
        <Icon name="minus" size={size === 'lg' ? 26 : 20} strokeWidth={2.5} />
      </button>
      <span className="stepper__value" aria-live="polite">
        {format ? format(value) : value}
      </span>
      <button
        type="button"
        className="stepper__btn"
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        <Icon name="plus" size={size === 'lg' ? 26 : 20} strokeWidth={2.5} />
      </button>
    </div>
  );
}
