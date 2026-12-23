import * as T from '@radix-ui/react-tabs';
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Tabs = T.Root;
export function TabsList({ className, ...p }: React.ComponentProps<typeof T.List>) { return <T.List className={cn('mb-4 flex flex-wrap gap-1 border-b border-line', className)} {...p} />; }
export function TabsTrigger({ className, ...p }: React.ComponentProps<typeof T.Trigger>) {
  return <T.Trigger className={cn('-mb-px cursor-pointer border-b-2 border-transparent px-3 py-2 text-[13px] font-medium text-muted hover:text-ink data-[state=active]:border-brand data-[state=active]:text-ink', className)} {...p} />;
}
export const TabsContent = T.Content;
