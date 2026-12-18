export default function RdmaHero() {
  return (
    <figure className="border border-border bg-muted p-4 sm:p-6">
      <figcaption className="type-label-md text-muted-foreground">S3 with direct data transfer</figcaption>
      <div className="type-headline-md mt-4">Applications to RustFS</div>
      <div className="mt-6 grid gap-3">
        <div className="border border-border bg-card p-4">
          <div className="type-label-md text-muted-foreground">Applications</div>
          <div className="mt-2 text-sm font-semibold">S3 clients</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="border border-border bg-card p-4">
            <div className="type-label-md">S3</div>
            <p className="type-body-md mt-2 text-muted-foreground">Store and retrieve objects</p>
          </div>
          <div className="bg-brand p-4 text-brand-foreground">
            <div className="type-label-md">Direct transfer</div>
            <p className="type-body-md mt-2">Large object data</p>
          </div>
        </div>
        <div className="border border-border bg-card p-4">
          <div className="type-label-md text-muted-foreground">RustFS</div>
          <div className="mt-2 text-sm font-semibold">Object storage</div>
        </div>
      </div>
    </figure>
  );
}
