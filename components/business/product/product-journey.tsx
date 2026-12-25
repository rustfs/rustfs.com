import { ArrowRightIcon, type LucideIcon } from "lucide-react";

export default function ProductJourney({
  label,
  title,
  description,
  steps,
  note,
}: {
  label: string;
  title: string;
  description: string;
  steps: { title: string; description: string; icon: LucideIcon }[];
  note: string;
}) {
  return (
    <section className="border-t border-border py-12 lg:py-16">
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="type-label-md text-brand">{label}</p>
          <h2 className="type-headline-sm mt-4 sm:type-headline-md">{title}</h2>
          <p className="type-body-md mt-4 max-w-xl text-muted-foreground">{description}</p>
        </div>
        <div>
          <ol className="grid gap-px border border-border bg-border sm:grid-cols-3">
            {steps.map(({ title: stepTitle, description: stepDescription, icon: Icon }, index) => (
              <li key={stepTitle} className="relative bg-background p-5">
                <div className="flex items-center justify-between">
                  <Icon aria-hidden="true" className="size-5 text-brand" />
                  <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                </div>
                <h3 className="mt-7 font-semibold">{stepTitle}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{stepDescription}</p>
                {index < steps.length - 1 && <ArrowRightIcon aria-hidden="true" className="absolute -bottom-2 right-5 z-10 size-4 bg-background text-brand sm:-right-2 sm:bottom-auto sm:top-6" />}
              </li>
            ))}
          </ol>
          <p className="border-x border-b border-border bg-muted px-5 py-4 text-sm leading-6 text-muted-foreground">{note}</p>
        </div>
      </div>
    </section>
  );
}
