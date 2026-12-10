'use client'

import { trackDownloadClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { productNavigation, resourceNavigation, type NavigationItem } from "@/data/navigation";
import { homeAnnouncement } from "@/data/announcement";
import { Popover, Transition } from '@headlessui/react';
import { ChevronDownIcon, XIcon } from "lucide-react";
import { useReducedMotion } from 'motion/react';
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type RefObject } from 'react';
import LinkGitHub from "./buttons/link-github";
import LinkTwitter from "./buttons/link-twitter";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

function ClosePopoverOnOutsideClick({
  close,
  open,
  popoverRef,
}: {
  close: () => void;
  open: boolean;
  popoverRef: RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target;

      if (target instanceof Node && !popoverRef.current?.contains(target)) {
        close();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick, true);
    document.addEventListener('touchstart', handleOutsideClick, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick, true);
      document.removeEventListener('touchstart', handleOutsideClick, true);
    };
  }, [close, open, popoverRef]);

  return null;
}

const menuLinkClassName =
  "rounded-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function ProductFeatureMenu({ item }: { item: NavigationItem }) {
  return (
    <div className="p-3">
      <a
        href={item.href}
        className={cn("block text-sm font-semibold text-foreground hover:text-brand", menuLinkClassName)}
      >
        {item.title}
      </a>
      {item.features?.length ? (
        <ul className="mt-2 space-y-2">
          {item.features.map((feature) => (
            <li key={feature.title}>
              <a
                href={feature.href}
                className={cn(
                  "block text-xs font-medium leading-5 text-foreground/85 hover:text-brand",
                  menuLinkClassName,
                )}
              >
                {feature.title}
              </a>
              {feature.items?.length ? (
                <ul className="mt-1 space-y-0.5 border-l border-border pl-3">
                  {feature.items.map((child) => (
                    <li key={child.title}>
                      <a
                        href={child.href}
                        className={cn(
                          "block text-xs leading-5 text-muted-foreground hover:text-brand",
                          menuLinkClassName,
                        )}
                      >
                        {child.title}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function NavigationMenu({ label, items, wide = false }: { label: string; items: NavigationItem[]; wide?: boolean }) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const hasFeatures = items.some((item) => item.features?.length);

  return (
    <Popover ref={popoverRef} className="relative">
      {({ close, open }) => (
        <>
          <ClosePopoverOnOutsideClick close={close} open={open} popoverRef={popoverRef} />
          <Popover.Button data-block-hover="compact" className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-1 text-base text-primary transition-colors hover:text-brand motion-reduce:transition-none">
            <span>{label}</span>
            <ChevronDownIcon className="size-3" />
          </Popover.Button>
          <Transition
            as={Fragment}
            enter={reduceMotion ? '' : 'duration-150 ease-out'}
            enterFrom={reduceMotion ? '' : 'opacity-0 translate-y-1'}
            enterTo={reduceMotion ? '' : 'opacity-100 translate-y-0'}
            leave={reduceMotion ? '' : 'duration-100 ease-in'}
            leaveFrom={reduceMotion ? '' : 'opacity-100 translate-y-0'}
            leaveTo={reduceMotion ? '' : 'opacity-0 translate-y-1'}
          >
            <Popover.Panel
              className={cn(
                "absolute left-0 top-full z-50 mt-3 overflow-y-auto border border-border bg-popover p-2 text-popover-foreground shadow-xl",
                hasFeatures
                  ? "max-h-[calc(100dvh-10rem)] w-[min(44rem,calc(100vw-2rem))] xl:w-[58rem]"
                  : wide
                    ? "max-h-[calc(100dvh-6rem)] w-[34rem] lg:w-[42rem]"
                    : "max-h-[calc(100dvh-6rem)] w-96",
              )}
            >
              <div
                className={cn(
                  "space-y-1",
                  hasFeatures && "grid grid-cols-2 items-start gap-x-4 gap-y-2 space-y-0 xl:grid-cols-3",
                  !hasFeatures && wide && "grid grid-cols-2 gap-1 space-y-0",
                )}
              >
                {items.map((item) =>
                  item.features?.length ? (
                    <ProductFeatureMenu key={item.title} item={item} />
                  ) : (
                    <a key={item.title} href={item.href} className={cn("block p-3 hover:bg-muted/60", menuLinkClassName)}>
                      <span className="text-sm font-semibold text-foreground">{item.title}</span>
                      {item.description && (
                        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.description}</span>
                      )}
                    </a>
                  ),
                )}
              </div>
            </Popover.Panel>
          </Transition>
        </>
      )}
    </Popover>
  );
}

export default function AppHeader() {
  const pathname = usePathname()
  const reduceMotion = useReducedMotion()
  const [isAnnouncementDismissed, setIsAnnouncementDismissed] = useState(false)
  const showHomeAnnouncement = pathname === '/' && homeAnnouncement.enabled
  const navs = [
    {
      label: 'Integrations',
      url: '/integration/',
      classes: '',
    },
    {
      label: 'Download',
      url: `/download/`,
      classes: '',
    },
    {
      label: 'Pricing',
      url: '/pricing/',
      classes: '',
    },
    {
      label: 'Contact',
      url: '/contact-us/',
      classes: '',
    },
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95">
      {showHomeAnnouncement && !isAnnouncementDismissed ? (
        <div className="relative bg-foreground text-background">
          <Link
            href={homeAnnouncement.href}
            className="group relative flex min-h-11 items-center justify-center overflow-hidden px-10 py-2 text-center text-[12px] leading-[18px] transition-colors hover:bg-foreground/90 sm:px-12 sm:text-sm sm:leading-7 motion-reduce:transition-none"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-1/3 bg-brand/35 [clip-path:polygon(26%_0,100%_0,100%_100%,0_100%)]"
            />
            <span className="relative inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 sm:gap-x-3">
              <span className="inline-flex h-5 items-center border border-background/35 px-2 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.16em]">
                {homeAnnouncement.badge}
              </span>
              <span>{homeAnnouncement.message}</span>
              <span className="font-semibold underline decoration-background/45 underline-offset-4">
                {homeAnnouncement.linkText} <span className="motion-arrow inline-block">→</span>
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setIsAnnouncementDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 p-1 text-background/75 transition-colors hover:bg-background/10 hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 xl:py-5">
        <nav className="relative z-50 flex justify-between">
          <div className="flex items-center lg:gap-x-8 xl:gap-x-12">
            <Link href="/" aria-label="Go to homepage">
              <Logo className="h-5 w-auto" />
            </Link>
            <div className="hidden lg:flex lg:items-center lg:gap-x-3 xl:gap-x-4">
              <NavigationMenu label="Product" items={productNavigation} wide />
              <NavigationMenu label="Resources" items={resourceNavigation} wide />
              {navs.map((item, index) => {
                return (
                  <a
                    key={index}
                    data-block-hover="compact"
                    className={cn(`inline-block whitespace-nowrap px-2 py-1 text-base text-primary transition-colors hover:text-brand motion-reduce:transition-none`, item.classes)}
                    href={item.url}
                    onClick={() => {
                      if (item.label === "Download") {
                        trackDownloadClick("/download/", item.label, "header");
                      }
                    }}
                  >
                    {item.label}
                  </a>
                )
              })}
            </div>
          </div>
          <div className="flex items-center gap-x-2 lg:gap-x-5">
            <div className="hidden items-center gap-x-5 lg:flex">
              <LinkGitHub showText={true} className="group inline-flex" />
              <LinkTwitter className="group inline-flex" />
            </div>
            <ThemeToggle />
            <div className="-mr-1 lg:hidden">
              <Popover>
                <Popover.Button className="relative z-10 flex h-8 w-8 items-center justify-center focus:not-data-focus:outline-hidden" aria-label="Toggle navigation">
                  {({ open }) => (
                    <svg aria-hidden="true" className="h-3.5 w-3.5 overflow-visible stroke-foreground/70" fill="none" strokeWidth="2" strokeLinecap="round">
                      <path d="M0 1H14M0 7H14M0 13H14" className={`origin-center transition motion-reduce:transition-none ${open ? 'scale-90 opacity-0' : ''}`} />
                      <path d="M2 2L12 12M12 2L2 12" className={`origin-center transition motion-reduce:transition-none ${open ? '' : 'scale-90 opacity-0'}`} />
                    </svg>
                  )}
                </Popover.Button>
                <Transition
                  as={Fragment}
                  enter={reduceMotion ? '' : 'duration-150 ease-out'}
                  enterFrom={reduceMotion ? '' : 'opacity-0 scale-95'}
                  enterTo={reduceMotion ? '' : 'opacity-100 scale-100'}
                  leave={reduceMotion ? '' : 'duration-100 ease-in'}
                  leaveFrom={reduceMotion ? '' : 'opacity-100 scale-100'}
                  leaveTo={reduceMotion ? '' : 'opacity-0 scale-95'}
                >
                  <Popover.Panel
                    focus
                    className="absolute inset-x-0 top-full mt-4 flex max-h-[calc(100dvh-16rem)] origin-top flex-col overflow-y-auto overscroll-contain bg-popover p-4 text-lg tracking-tight text-popover-foreground shadow-xl ring-1 ring-border/60 sm:max-h-[calc(100dvh-12rem)]"
                  >
                    <div className="px-2 pb-2 text-xs font-semibold uppercase text-muted-foreground">Product</div>
                    {productNavigation.map((item) => (
                      <div key={item.title} className="pb-2">
                        <a className="block w-full p-2 text-base font-semibold hover:bg-muted/50" href={item.href}>{item.title}</a>
                        {item.features?.map((feature) => (
                          <div key={feature.title} className="pl-4">
                            <a className="block px-2 py-1 text-sm text-foreground/85 hover:bg-muted/50" href={feature.href}>{feature.title}</a>
                            {feature.items?.map((child) => (
                              <a key={child.title} className="block px-4 py-1 text-sm text-muted-foreground hover:bg-muted/50" href={child.href}>{child.title}</a>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                    <div className="mt-3 px-2 pb-2 text-xs font-semibold uppercase text-muted-foreground">Resources</div>
                    {resourceNavigation.map((item) => (
                      <a key={item.title} className="block w-full p-2 text-base hover:bg-muted/50" href={item.href}>{item.title}</a>
                    ))}
                    <div className="mt-3 px-2 pb-2 text-xs font-semibold uppercase text-muted-foreground">Links</div>
                    {navs.map((item, index) => (
                      <a
                        key={index}
                        className="block w-full p-2 text-base hover:bg-muted/50"
                        href={item.url}
                        onClick={() => {
                          if (item.label === "Download") {
                            trackDownloadClick("/download/", item.label, "header");
                          }
                        }}
                      >
                        {item.label}
                      </a>
                    ))}
                  </Popover.Panel>
                </Transition>
              </Popover>
            </div>
          </div>
        </nav>
      </div>
    </header>
  )
}
