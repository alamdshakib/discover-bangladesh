import { Command as CommandPrimitive } from 'cmdk';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils.js';

export function Command({ className, ...props }) {
  return (
    <CommandPrimitive
      className={cn(
        'flex h-full w-full flex-col overflow-hidden rounded-2xl bg-[#FAF5EC] text-ink dark:bg-[#111113] dark:text-stone-100',
        className
      )}
      {...props}
    />
  );
}

export function CommandDialog({
  open,
  onOpenChange,
  title = 'Spotlight Command Palette',
  children,
  className,
  contentProps,
  ...props
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} {...props}>
      <DialogPrimitive.Portal container={typeof document !== 'undefined' ? document.body : undefined}>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[104] bg-black/50 backdrop-blur-sm animate-[fade-in_160ms_ease-out]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'fixed top-[10vh] left-1/2 z-[105] w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-[#FAF5EC] shadow-[0_28px_80px_-24px_rgba(46,36,26,0.35)] outline-none dark:border-white/[0.1] dark:bg-[#111113] dark:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)]',
            className
          )}
          {...contentProps}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function CommandInput({ className, rightSlot, ...props }) {
  return (
    <div className="flex h-14 items-center gap-2.5 border-b border-line px-4 dark:border-white/[0.09] sm:px-5">
      <Search className="h-4 w-4 shrink-0 text-mist dark:text-zinc-400" strokeWidth={1.85} aria-hidden="true" />
      <CommandPrimitive.Input
        className={cn(
          'flex h-full w-full min-w-0 bg-transparent text-sm font-medium text-ink placeholder:text-mist focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-base dark:text-stone-100 dark:placeholder:text-zinc-500',
          className
        )}
        {...props}
      />
      {rightSlot}
    </div>
  );
}

export function CommandList({ className, ...props }) {
  return (
    <CommandPrimitive.List
      className={cn('max-h-[60svh] overflow-y-auto overscroll-contain p-2 sm:p-2.5', className)}
      {...props}
    />
  );
}

export function CommandEmpty({ className, ...props }) {
  return (
    <CommandPrimitive.Empty
      className={cn('px-4 py-10 text-center text-sm text-ink-soft dark:text-zinc-400', className)}
      {...props}
    />
  );
}

export function CommandGroup({ className, ...props }) {
  return (
    <CommandPrimitive.Group
      className={cn(
        'overflow-hidden py-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-mist dark:[&_[cmdk-group-heading]]:text-zinc-400',
        className
      )}
      {...props}
    />
  );
}

export function CommandSeparator({ className, ...props }) {
  return (
    <CommandPrimitive.Separator
      className={cn('-mx-1 my-1.5 h-px bg-line dark:bg-white/[0.08]', className)}
      {...props}
    />
  );
}

export function CommandItem({ className, ...props }) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'relative flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 outline-none select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-ink data-[selected=true]:text-[#FAF5EC] dark:data-[selected=true]:bg-stone-100 dark:data-[selected=true]:text-[#0A0A0B]',
        className
      )}
      {...props}
    />
  );
}

export function CommandShortcut({ className, ...props }) {
  return (
    <kbd
      className={cn(
        'ml-auto inline-flex items-center rounded-md border border-line bg-[#EAE0D0] px-1.5 py-0.5 font-mono text-[10px] font-medium text-mist dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300',
        className
      )}
      {...props}
    />
  );
}
