import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

export type SelectProps = ComponentPropsWithoutRef<'select'> & {
  label: string;
  /** Visually hide the label (it stays available to screen readers). */
  hideLabel?: boolean;
  error?: string | undefined;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hideLabel = false, error, id, className, children, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-msg`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className={cn('font-medium text-fg', hideLabel && 'sr-only')}>
        {label}
      </label>
      <select
        ref={ref}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        className={cn(
          'h-10 rounded-sm border bg-surface px-3 text-fg',
          'focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-surface-muted',
          error ? 'border-danger-600' : 'border-border',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      {error && (
        <p id={messageId} className="text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
});
