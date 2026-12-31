'use client'

import { trackDownloadClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { productNavigation, resourceNavigation, type NavigationItem, type ProductNavigationGroup } from "@/data/navigation";
import { homeAnnouncement } from "@/data/announcement";
import { Disclosure, DisclosureButton, DisclosurePanel, Popover, Transition, useClose } from '@headlessui/react';
import { ArrowRightIcon, ArrowUpRightIcon, ChevronDownIcon, DownloadIcon, XIcon } from "lucide-react";
import { useReducedMotion } from 'motion/react';
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import LinkGitHub from "./buttons/link-github";
import AgentModeButton from "./agent-mode-button";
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

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
  };
}

function getHash() {
  return window.location.hash;
}

function getServerHash() {
  return "";
}

function normalizePath(path: string) {
  return path.replace(/\/+$/, "") || "/";
}

function NavigationCard({ item, mobile = false }: { item: NavigationItem; mobile?: boolean }) {
  const current = usePathname() === item.href;
  const closeMenu = useClose();
  const Icon = item.icon;
  const cardClassName = "bg-popover p-4 hover:bg-muted focus-within:bg-muted motion-safe:transition-colors xl:p-6";
  const heading = (
    <a
      onClick={() => closeMenu()}
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "group/card block flex-1 text-sm tracking-normal hover:text-(--nav-link) aria-[current=page]:text-(--nav-link)",
        !item.features?.length && (mobile ? "border-b border-border" : cardClassName),
        menuLinkClassName,
      )}
    >
      <span className="flex min-h-11 items-center gap-3 font-semibold lg:min-h-8">
        {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-(--nav-link)" strokeWidth={1.75} />}
        {item.title}
        <ArrowRightIcon aria-hidden="true" className="hidden size-4 shrink-0 opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 motion-safe:transition-opacity xl:block" />
      </span>
      {!mobile && item.description && (
        <span className="ml-8 mt-2 block py-1 text-muted-foreground">{item.description}</span>
      )}
    </a>
  );
  if (!item.features?.length) return heading;

  const links = (
    <ul className="ml-8 pb-3 text-sm tracking-normal text-muted-foreground lg:mt-2 lg:pb-0">
      {item.features.map(feature => (
        <li key={feature.href}>
          <a onClick={() => closeMenu()} href={feature.href} className={cn("block py-2 hover:text-(--nav-link) lg:py-1", menuLinkClassName)}>
            {feature.title}
          </a>
          {feature.items?.map(child => (
            <a key={child.href} onClick={() => closeMenu()} href={child.href} className={cn("block border-l border-border py-1 pl-3 hover:text-(--nav-link)", menuLinkClassName)}>
              {child.title}
            </a>
          ))}
        </li>
      ))}
    </ul>
  );

  if (mobile) {
    return (
      <Disclosure as="div" defaultOpen={current} className="border-b border-border">
        <div className="flex items-center">
          {heading}
          <DisclosureButton aria-label={`${item.title} features`} className="group grid size-11 place-items-center text-muted-foreground">
            <ChevronDownIcon aria-hidden="true" className="size-4 group-aria-expanded:rotate-180 motion-safe:transition-transform" />
          </DisclosureButton>
        </div>
        <DisclosurePanel>{links}</DisclosurePanel>
      </Disclosure>
    );
  }

  return (
    <div className={cardClassName}>
      {heading}
      {links}
    </div>
  );
}

function ProductNavigationCard({ group, mobile = false }: { group: ProductNavigationGroup; mobile?: boolean }) {
  const closeMenu = useClose();
  const pathname = usePathname();
  const hash = useSyncExternalStore(subscribeToHash, getHash, getServerHash);
  const hasMatchingFragment = hash !== "" && productNavigation.some(({ links }) =>
    links.some(link => {
      const [path, fragment] = link.href.split("#", 2);
      return fragment && normalizePath(path) === normalizePath(pathname) && `#${fragment}` === hash;
    })
  );
  const Icon = group.icon;
  const heading = (
    <span className="flex min-h-11 items-center gap-3 text-left text-sm font-semibold tracking-normal lg:min-h-8">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-(--nav-link)" strokeWidth={1.75} />
      {group.title}
    </span>
  );
  const links = (
    <ul className="ml-8 pb-3 text-sm font-medium tracking-normal text-foreground lg:mt-2 lg:pb-0">
      {group.links.map(link => {
        const [path, fragment] = link.href.split("#", 2);
        const samePath = normalizePath(path) === normalizePath(pathname);
        const current = samePath && (fragment ? `#${fragment}` === hash : !hasMatchingFragment);
        return (
          <li key={link.href}>
            <a
              href={link.href}
              onClick={() => closeMenu()}
              aria-current={current ? (fragment ? "location" : "page") : undefined}
              className={cn("block py-2 hover:text-(--nav-link) aria-[current=page]:text-(--nav-link) aria-[current=location]:text-(--nav-link) lg:py-1", menuLinkClassName)}
            >
              {link.title}
              {link.description && <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">{link.description}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );

  if (mobile) {
    return (
      <Disclosure as="div" className="border-b border-border">
        <DisclosureButton className="group flex w-full items-center justify-between gap-3">
          {heading}
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-aria-expanded:rotate-180 motion-safe:transition-transform" />
        </DisclosureButton>
        <DisclosurePanel>{links}</DisclosurePanel>
      </Disclosure>
    );
  }

  return (
    <div className="bg-popover p-4 xl:p-6">
      {heading}
      {links}
    </div>
  );
}

function NavigationMenu({ label, items, product = false }: { label: string; items?: NavigationItem[]; product?: boolean }) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  return (
    <Popover ref={popoverRef} className="static">
      {({ close, open }) => (
        <>
          <ClosePopoverOnOutsideClick close={close} open={open} popoverRef={popoverRef} />
          <Popover.Button data-block-hover="compact" className="group inline-flex h-10 items-center gap-1.5 whitespace-nowrap px-2 text-base font-semibold hover:text-(--nav-link) aria-expanded:text-(--nav-link) motion-safe:transition-colors">
            <span>{label}</span>
            <ChevronDownIcon aria-hidden="true" className="size-3.5 group-aria-expanded:rotate-180 motion-safe:transition-transform" />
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
              className="absolute inset-x-0 top-full z-50 mt-4 max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain border border-t-2 border-border border-t-[#0062FF] bg-popover text-popover-foreground shadow-[0_24px_48px_-16px_rgba(11,14,20,0.28)] xl:mt-5"
            >
              {product && (
                <a href="/product/" onClick={() => close()} className={cn("flex items-center justify-between gap-4 border-b border-border bg-popover px-6 py-4 text-sm font-semibold hover:text-(--nav-link)", menuLinkClassName)}>
                  Product Overview
                  <ArrowRightIcon aria-hidden="true" className="size-4 text-(--nav-link)" />
                </a>
              )}
              <div className={cn("grid gap-px bg-border", product ? "grid-cols-3 xl:grid-cols-5" : "grid-cols-3")}>
                {product
                  ? productNavigation.map(group => <ProductNavigationCard key={group.title} group={group} />)
                  : items?.map(item => <NavigationCard key={item.href} item={item} />)}
              </div>
              {product && (
                <div className="flex items-center gap-8 border-t border-border bg-muted px-6 py-4">
                  <span className="type-label-md mr-auto flex items-center gap-3 text-muted-foreground">
                    <span aria-hidden="true" className="size-2 bg-[#0062FF]" /> Tools &amp; guides
                  </span>
                  {resourceNavigation.filter(item => item.productShortcut).map(item => (
                    <a key={item.href} href={item.href} onClick={() => close()} className={cn("flex items-center gap-2 text-sm font-medium hover:text-(--nav-link)", menuLinkClassName)}>
                      {item.title}
                      <ArrowUpRightIcon className="size-4 text-(--nav-link)" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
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
    },
    {
      label: 'Pricing',
      url: '/pricing/',
    },
    {
      label: 'Trust',
      url: 'https://trust.rustfs.com',
    },
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background [--nav-link:#014FDD] dark:[--nav-link:#5C99FF]">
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
              <span className="font-bold">{homeAnnouncement.message}</span>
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
          <div className="flex items-center lg:gap-x-6 xl:gap-x-12">
            <Link href="/" aria-label="Go to homepage">
              <Logo className="h-5 w-auto" />
            </Link>
            <div className="hidden lg:flex lg:items-center lg:gap-x-1 xl:gap-x-4">
              <NavigationMenu label="Product" product />
              <NavigationMenu label="Resources" items={resourceNavigation} />
              {navs.map((item, index) => {
                return (
                  <a
                    key={index}
                    data-block-hover="compact"
                    className="inline-flex h-10 items-center whitespace-nowrap px-2 text-base font-semibold hover:text-(--nav-link) motion-safe:transition-colors"
                    href={item.url}
                  >
                    {item.label}
                  </a>
                )
              })}
            </div>
          </div>
          <div className="flex items-center gap-x-1 xl:gap-x-3">
            <div className="hidden items-center gap-x-1.5 lg:flex">
              <LinkGitHub className="group inline-flex" showStars />
            </div>
            <ThemeToggle />
            <a
              href="/download/"
              data-block-hover="cta"
              className="ml-2 hidden h-10 items-center gap-2 bg-[#0062FF] px-4 text-sm font-medium text-white hover:bg-[#014FDD] motion-safe:transition-colors sm:inline-flex"
              onClick={() => trackDownloadClick("/download/", "Download", "header")}
            >
              Download <DownloadIcon className="size-4" aria-hidden="true" />
            </a>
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
                    className="absolute inset-x-0 top-full mt-4 flex max-h-[calc(100dvh-11rem)] origin-top flex-col overflow-y-auto overscroll-contain border border-t-2 border-border border-t-[#0062FF] bg-popover p-4 text-popover-foreground shadow-xl"
                  >
                    <div className="type-label-md mb-2 flex items-center justify-between text-muted-foreground">
                      Product
                      <a href="/download/" className="inline-flex h-10 items-center gap-2 bg-[#0062FF] px-4 font-sans text-sm font-medium text-white normal-case tracking-normal sm:hidden" onClick={() => trackDownloadClick("/download/", "Download", "header")}>
                        Download <DownloadIcon className="size-4" aria-hidden="true" />
                      </a>
                    </div>
                    <a href="/product/" className={cn("flex min-h-11 items-center justify-between border-b border-border text-sm font-semibold hover:text-(--nav-link)", menuLinkClassName)}>
                      Product Overview
                      <ArrowRightIcon aria-hidden="true" className="size-4 text-(--nav-link)" />
                    </a>
                    {productNavigation.map((group) => (
                      <ProductNavigationCard key={group.title} group={group} mobile />
                    ))}
                    <div className="type-label-md mt-6 pb-2 text-muted-foreground">Resources</div>
                    {resourceNavigation.map((item) => (
                      <NavigationCard key={item.href} item={item} mobile />
                    ))}
                    <div className="type-label-md mt-6 pb-2 text-muted-foreground">Links</div>
                    {navs.map((item, index) => (
                      <a
                        key={index}
                        className="block w-full py-2 text-sm hover:text-(--nav-link)"
                        href={item.url}
                      >
                        {item.label}
                      </a>
                    ))}
                    <AgentModeButton mobile />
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
