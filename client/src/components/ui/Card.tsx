import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/cn';

const paddings = { sm: 'p-3', md: 'p-4', lg: 'p-6' } as const;

export type CardProps = ComponentPropsWithoutRef<'section'> & {
  padding?: keyof typeof paddings;
};

export function Card({ padding = 'md', className, ...rest }: CardProps) {
  return (
    <section
      className={cn(
        'rounded-md border border-border bg-surface shadow-card',
        paddings[padding],
        className,
      )}
      {...rest}
    />
  );
}
