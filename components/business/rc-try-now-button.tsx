"use client";

import { Dialog } from "radix-ui";
import { lazy, Suspense, useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const RcConsole = lazy(() => import("@/components/business/rc-console"));

export default function RcTryNowButton() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog>
      <AlertDialogTrigger ref={trigger} className="inline-flex h-10 items-center gap-2 bg-[#0062FF] px-4 text-sm font-medium text-white hover:bg-[#014FDD]">
        Try Now
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (open) event.preventDefault();
        }}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-xl"
      >
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle className="text-lg font-semibold">Before you open the rc console</AlertDialogTitle>
          <AlertDialogDescription className="text-left text-sm leading-6 text-muted-foreground">
            Do not use rc to delete other people&apos;s buckets. Only operate on objects or buckets you created yourself.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm leading-6 text-muted-foreground">
          The alias is already configured. Its name is <span className="font-mono text-foreground">rustfs</span>. You can
          use rc directly, for example <span className="font-mono text-foreground">rc ls rustfs</span>.
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => setOpen(true)}>Open console</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/30" />
          <Dialog.Content
            className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-2xl flex-col bg-background shadow-xl outline-none motion-safe:animate-in motion-safe:slide-in-from-right sm:w-[85vw] lg:w-1/2"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              trigger.current?.focus({ preventScroll: true });
            }}
          >
            <Suspense fallback={
              <div className="p-4 sm:p-6">
                <Dialog.Title className="type-headline-sm text-foreground">Try rc</Dialog.Title>
                <Dialog.Description role="status">Loading console…</Dialog.Description>
                <Dialog.Close className="mt-4 text-sm font-medium">Cancel</Dialog.Close>
              </div>
            }>
              <RcConsole />
            </Suspense>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AlertDialog>
  );
}
