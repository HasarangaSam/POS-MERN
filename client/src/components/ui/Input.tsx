import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

export type InputProps = ComponentPropsWithoutRef<'input'> & {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-msg`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="font-medium text-fg">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          'h-10 rounded-sm border bg-surface px-3 text-fg placeholder:text-fg-subtle',
          'focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-surface-muted',
          error ? 'border-danger-600' : 'border-border',
          className,
        )}
        {...rest}
      />
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger-600' : 'text-fg-muted')}>
          {message}
        </p>
      )}
    </div>
  );
});
