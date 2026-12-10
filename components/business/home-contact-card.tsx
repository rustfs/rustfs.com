import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import HomeSectionHeader from "./home-section-header";

export default function HomeContactCard() {
  return (
    <section
      id="contact"
      className="relative overflow-hidden border-t border-border bg-background py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <HomeSectionHeader
          eyebrow="Contact"
          title="Contact Us"
          description="Get in touch with the RustFS team for deployment planning, migration support, and enterprise requirements."
        />

        <Link
          href="/contact-us/"
          data-block-hover="cta"
          aria-label="Open the RustFS contact page"
          className="motion-card group relative block overflow-hidden border border-brand bg-brand text-left text-brand-foreground transition-colors hover:bg-brand/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <div className="relative p-6 pr-24 sm:p-8 sm:pr-28 lg:p-10 lg:pr-32">
            <h3 className="relative w-full type-headline-sm sm:type-headline-lg text-brand-foreground">
              Talk to the RustFS team.
            </h3>
            <p className="relative mt-4 w-full text-sm leading-7 text-brand-foreground/75">
              Share your cluster topology, migration plan, or production support requirements.
            </p>
          </div>

          <span className="motion-arrow absolute right-6 top-1/2 grid size-10 -translate-y-1/2 place-items-center border border-brand-foreground/25 text-brand-foreground transition-colors group-hover:bg-brand-foreground group-hover:text-brand sm:right-8 lg:right-10">
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </span>
        </Link>
      </div>
    </section>
  );
}
