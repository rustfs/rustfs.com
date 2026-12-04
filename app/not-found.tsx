import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found | RustFS",
  description: "The page you are looking for could not be found on RustFS.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-xl text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-brand">
          404 · Not Found
        </p>
        <h1 className="mt-4 type-display-md text-foreground">
          Page not found
        </h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">
          The page you requested does not exist or may have moved. Use the links below to get back on track.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-11 items-center border border-brand bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand/90"
          >
            Back to homepage
          </Link>
          <Link
            href="/download/"
            className="inline-flex h-11 items-center border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted/50"
          >
            Download RustFS
          </Link>
          <a
            href="https://docs.rustfs.com/en"
            className="inline-flex h-11 items-center border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted/50"
          >
            Documentation
          </a>
          <Link
            href="/blog/"
            className="inline-flex h-11 items-center border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted/50"
          >
            Blog
          </Link>
        </div>
      </div>
    </main>
  );
}
