import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { errorMessage } from '@/lib/api';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover',
  secondary: 'bg-surface text-fg border border-border-strong hover:bg-surface-2',
  ghost: 'text-fg hover:bg-surface-2',
  danger: 'bg-danger text-white hover:opacity-90',
};

export function Button({
  variant = 'primary',
  busy,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      className={cn(
        'inline-flex min-h-touch items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold',
        'transition-colors focus-visible:outline-none focus-visible:shadow-focus disabled:opacity-50',
        VARIANTS[variant],
        className,
      )}
    >
      {busy && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        aria-invalid={!!error || undefined}
        aria-describedby={hint || error ? `${id}-help` : undefined}
        className="min-h-touch rounded-lg border border-input bg-surface px-3 text-base text-fg placeholder:text-fg-subtle focus:outline-none focus-visible:shadow-focus"
      />
      {(hint || error) && (
        <p id={`${id}-help`} className={cn('text-sm', error ? 'text-danger' : 'text-fg-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-border bg-surface p-4 shadow-xs', className)}>
      {children}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 p-8 text-fg-muted">
      <Loader2 aria-hidden className="size-5 animate-spin" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-lg bg-danger-subtle p-3 text-sm text-danger-fg"
    >
      <p>{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="self-start font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="p-8 text-center text-fg-muted">{children}</p>;
}

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
      <h1 className="font-display text-2xl font-bold text-fg">{title}</h1>
      {action}
    </header>
  );
}

const TONES = {
  neutral: 'bg-surface-2 text-fg-muted',
  info: 'bg-info-subtle text-info-fg',
  success: 'bg-success-subtle text-success-fg',
  warning: 'bg-warning-subtle text-warning-fg',
  danger: 'bg-danger-subtle text-danger-fg',
} as const;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

/** A 0–9 keypad for PINs and amounts; large targets for wet hands. */
export function Keypad({
  onKey,
  onBack,
  disabled,
}: {
  onKey: (digit: string) => void;
  onBack: () => void;
  disabled?: boolean;
}) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const cls =
    'min-h-touch-lg rounded-xl bg-surface-2 text-2xl font-semibold text-fg active:bg-border disabled:opacity-50';
  return (
    <div className="grid grid-cols-3 gap-3">
      {keys.map((k) => (
        <button key={k} type="button" className={cls} disabled={disabled} onClick={() => onKey(k)}>
          {k}
        </button>
      ))}
      <span />
      <button type="button" className={cls} disabled={disabled} onClick={() => onKey('0')}>
        0
      </button>
      <button
        type="button"
        className={cn(cls, 'text-base')}
        disabled={disabled}
        onClick={onBack}
        aria-label="Delete last digit"
      >
        ⌫
      </button>
    </div>
  );
}
