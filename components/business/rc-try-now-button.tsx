"use client";

import { useRouter } from "next/navigation";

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

export default function RcTryNowButton() {
  const router = useRouter();

  return (
    <AlertDialog>
      <AlertDialogTrigger className="inline-flex h-10 items-center gap-2 bg-[#0062FF] px-4 text-sm font-medium text-white hover:bg-[#014FDD]">
        Try Now
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-xl">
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
          <AlertDialogAction onClick={() => router.push("/rc-console/")}>Open console</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
