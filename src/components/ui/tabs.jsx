import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils.js';

export function Tabs({ className, ...props }) {
  return <TabsPrimitive.Root className={cn('flex flex-col', className)} {...props} />;
}

export function TabsList({ className, ...props }) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-line bg-[#EAE0D0] p-1 text-ink-soft transition-colors duration-200 dark:border-white/[0.09] dark:bg-[#111113] dark:text-zinc-400',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-ink data-[state=active]:text-[#FAF5EC] dark:focus-visible:outline-stone-100 dark:data-[state=active]:bg-stone-100 dark:data-[state=active]:text-[#0A0A0B]',
        className
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }) {
  return (
    <TabsPrimitive.Content
      className={cn('focus-visible:outline-none', className)}
      {...props}
    />
  );
}
