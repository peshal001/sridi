import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-center text-xs font-medium leading-tight', {
  variants: {
    variant: {
      default: 'border-transparent bg-primary text-primary-foreground',
      gold: 'border-transparent bg-gold text-[#0b2b20]',
      'gold-soft': 'border-gold/40 bg-gold/10 text-gold-ink',
      secondary: 'border-transparent bg-secondary text-secondary-foreground',
      outline: 'border-border bg-white/90 text-foreground',
      success: 'border-transparent bg-emerald-100 text-emerald-900',
      warning: 'border-transparent bg-amber-100 text-amber-900',
      destructive: 'border-transparent bg-red-100 text-red-900',
    },
  },
  defaultVariants: { variant: 'default' },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
