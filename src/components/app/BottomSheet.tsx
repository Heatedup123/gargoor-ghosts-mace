import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  tall = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | undefined;
  children: ReactNode;
  tall?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-deep/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-md flex-col rounded-t-[1.75rem] border border-b-0 bg-background shadow-2xl outline-hidden data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-10 ${tall ? "h-[88dvh]" : "max-h-[90dvh]"}`}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border" />
          <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-5 pt-3 pb-3">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-xl font-semibold">{title}</Dialog.Title>
              {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
            </div>
            <Dialog.Close aria-label="Close" className="grid size-9 place-items-center rounded-full bg-secondary text-secondary-foreground">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
