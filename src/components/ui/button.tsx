import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const button = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white hover:bg-brand-2 shadow-sm',
        accent: 'bg-accent text-white hover:bg-[#0c5f59] shadow-sm',
        outline: 'border border-line-2 bg-panel text-ink hover:bg-canvas',
        ghost: 'text-ink-2 hover:bg-canvas',
        danger: 'bg-rose-700 text-white hover:bg-rose-800 shadow-sm',
        dangerOutline: 'border border-rose-300 bg-panel text-rose-700 hover:bg-rose-50',
        link: 'text-accent underline-offset-4 hover:underline px-0 h-auto',
      },
      size: { sm: 'h-8 px-2.5', md: 'h-9 px-3.5', lg: 'h-10 px-4 text-sm', icon: 'h-8 w-8' },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
);
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} type={asChild ? undefined : type ?? 'button'} className={cn(button({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';
