'use client'

import { trackDownloadClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { ArrowDownToLineIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

export function TrackedDownloadLink(props: Omit<ComponentProps<typeof Link>, "href" | "onClick">) {
  const pathname = usePathname();

  return (
    <Link
      {...props}
      href="/download/"
      onClick={event => trackDownloadClick("/download/", event.currentTarget.textContent.trim(), pathname || "/")}
    />
  )
}

export default function DownloadLink({ className }: {
  className?: string | string[]
}) {
  return (
    <TrackedDownloadLink
      data-block-hover="cta"
      className={cn('motion-button group inline-flex h-12 items-center justify-center px-6 py-0 text-sm font-semibold leading-none focus-visible:outline-2 focus-visible:outline-offset-2 bg-[#0062FF] text-white transition-colors hover:bg-[#014FDD] hover:text-white active:bg-[#014FDD] active:text-white focus-visible:outline-[#0062FF]', className)}
    >
      <span className="mr-2">{'Download'}</span>
      <ArrowDownToLineIcon className="motion-arrow size-4 flex-none" strokeWidth={2.5} />
    </TrackedDownloadLink>
  )
}
