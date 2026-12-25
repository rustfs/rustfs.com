import { ArrowRightIcon, HardDriveIcon, ServerIcon } from "lucide-react";

const entries = ["1", "2", "…", "N"];

export default function DropInReplacement() {
  return (
    <figure className="w-full border border-border bg-muted/40 p-4 sm:p-6">
      <figcaption className="type-label-md text-muted-foreground">In-place cluster migration · example</figcaption>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {["MinIO", "RustFS"].map((service, index) => (
          <div key={service} className="contents">
            {index === 1 && <ArrowRightIcon aria-label="Replace service" className="size-4 text-brand" />}
            <div className="min-w-0 border border-border bg-background p-2 sm:p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {index === 0 ? "Before" : "After"}
              </p>
              <p className="mt-1 text-xs font-semibold sm:text-sm">{service} cluster</p>
              <div className="mt-3 grid grid-cols-2 gap-1">
                {entries.map(node => (
                  <div key={node} className="flex min-w-0 items-center justify-center gap-1 border border-brand/40 bg-brand/5 px-1 py-2 text-center text-[10px] font-semibold text-brand sm:text-xs">
                    {node !== "…" && <ServerIcon aria-hidden="true" className="size-3 shrink-0" />}
                    {node === "…" ? node : `Node ${node}`}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <svg aria-hidden="true" viewBox="0 0 400 48" preserveAspectRatio="none" className="block h-12 w-full text-brand">
        <path d="M100 0 V20 H200" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
        <path d="M200 20 H300 V0 M200 20 V48" fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        <circle cx="200" cy="20" r="3" fill="currentColor" />
      </svg>
      <div className="border border-border bg-background p-3">
        <p className="text-xs font-semibold">Same data drives · reused after replacement</p>
        <div className="mt-3 grid grid-cols-4 gap-1">
          {entries.map(drive => (
            <div key={drive} className="flex min-w-0 items-center justify-center gap-1 border border-border bg-muted px-1 py-2 text-center text-[10px] text-muted-foreground sm:text-xs">
              {drive !== "…" && <HardDriveIcon aria-hidden="true" className="size-3 shrink-0" />}
              {drive === "…" ? drive : `Disk ${drive}`}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
