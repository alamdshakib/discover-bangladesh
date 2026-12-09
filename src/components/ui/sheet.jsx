import { Dialog as DialogPrimitive } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils.js';

export function Sheet(props) {
  return <DialogPrimitive.Root {...props} />;
}

export function SheetTrigger(props) {
  return <DialogPrimitive.Trigger {...props} />;
}

export function SheetClose(props) {
  return <DialogPrimitive.Close {...props} />;
}

export function SheetPortal(props) {
  return <DialogPrimitive.Portal {...props} />;
}

export function SheetOverlay({ className, ...props }) {
  return (
    <DialogPrimitive.Overlay
      className={cn(
        'fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px] animate-[fade-in_200ms_ease-out]',
        className
      )}
      {...props}
    />
  );
}

export function SheetContent({
  className,
  children,
  side = 'right',
  showCloseButton = false,
  nonModalBackdrop = false,
  onCloseBackdrop,
  ...props
}) {
  const sideClasses =
    side === 'left'
      ? 'inset-y-0 left-0 border-r'
      : side === 'top'
        ? 'inset-x-0 top-0 border-b'
        : side === 'bottom'
          ? 'inset-x-0 bottom-0 border-t'
          : 'inset-y-0 right-0 border-l';

  return (
    <SheetPortal>
      {nonModalBackdrop ? (
        <div
          aria-hidden="true"
          onClick={onCloseBackdrop}
          className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px] animate-[fade-in_200ms_ease-out]"
        />
      ) : (
        <SheetOverlay />
      )}
      <DialogPrimitive.Content
        onInteractOutside={(e) => {
          if (e.target instanceof Element && e.target.closest('[data-presentation-dock]')) {
            e.preventDefault();
          }
        }}
        className={cn(
          'sheet-starting-enter fixed z-[75] flex h-full w-full max-w-md flex-col border-hairline-editorial bg-[#FAF9F6] shadow-[-20px_0_60px_-24px_rgba(17,17,17,0.35)] outline-none dark:bg-[#0A0A0B] dark:shadow-[-20px_0_60px_-24px_rgba(0,0,0,0.9)]',
          sideClasses,
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            aria-label="Close sheet"
            className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink transition-colors hover:bg-canvas dark:border-white/10 dark:bg-[#111113] dark:text-stone-100"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </SheetPortal>
  );
}

export function SheetHeader({ className, ...props }) {
  return <div className={cn('flex flex-col gap-1', className)} {...props} />;
}

export function SheetFooter({ className, ...props }) {
  return <div className={cn('mt-auto flex flex-col gap-2', className)} {...props} />;
}

export function SheetTitle({ className, ...props }) {
  return (
    <DialogPrimitive.Title
      className={cn('font-display text-xl font-bold tracking-tight text-ink dark:text-stone-100', className)}
      {...props}
    />
  );
}

export function SheetDescription({ className, ...props }) {
  return (
    <DialogPrimitive.Description
      className={cn('text-xs text-ink-soft dark:text-zinc-400', className)}
      {...props}
    />
  );
}
