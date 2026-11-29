import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

const tones = {
  neutral: 'bg-surface-muted text-fg-muted',
  primary: 'bg-primary-50 text-primary-700',
  success: 'bg-success-50 text-success-700',
  warning: 'bg-warning-50 text-warning-700',
  danger: 'bg-danger-50 text-danger-700',
} as const;

export type BadgeProps = ComponentPropsWithoutRef<'span'> & { tone?: keyof typeof tones };

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
      {...rest}
    />
  );
}
