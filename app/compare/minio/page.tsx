import type { Metadata } from "next";
import Link from "next/link";
import { SITE_CONFIG } from "@/app.config";
import { localizedAlternates } from "@/lib/localized-routes";

const path = "/compare/minio/";
const url = SITE_CONFIG.primaryDomain + path;
const title = "MinIO Alternative for Self-Hosted S3 Storage | RustFS";
const description = "Compare RustFS with MinIO Community Server for self-hosted S3 storage. Check licensing, tested API coverage, migration options and rollback requirements.";
const images = [SITE_CONFIG.ogImagePath];

export const metadata: Metadata = {
  title, description,
  alternates: localizedAlternates(url),
  openGraph: { title, description, url, type: "website", locale: "en_US", images },
  twitter: { title, description, card: "summary_large_image", images },
};

const comparison = [
  ["Project and license", "The MinIO Community Server repository was archived on April 25, 2026. Its source is licensed under AGPLv3. This comparison covers that repository only.", "RustFS is distributed under Apache 2.0. Compare the release you plan to deploy and the support your team needs."],
  ["Application APIs", "List the SDK versions, endpoint style, signed URLs, multipart operations, and retention policies your clients actually use.", "Check the tested and excluded operations in the S3 matrix. Replay a representative workflow with the same SDK and compare responses and error handling."],
  ["Data and identity", "Inventory object versions, delete markers, encryption, bucket policies, identities and notifications before moving any data.", "A copy of current objects alone leaves gaps. Plan and verify the transfer of required history and settings separately. Recheck access with application identities."],
  ["Operating costs", "Measure peak throughput, tail latency and storage headroom on your current hardware. Include backup and restore time.", "Repeat with the same clients, object sizes, concurrency and redundancy. Budget for parallel capacity, data transfer and rollback time during cutover."],
];

const options = [
  ["Start with an isolated S3 copy", "Keep the source available. Copy a test prefix, compare checksums and metadata, then verify reads, writes and restore behavior. Record how you will stop or reconcile writes at cutover.", "Follow the S3 copy guide", "/blog/migrating-from-minio-to-rustfs-a-technical-guide/"],
  ["Evaluate on-demand migration for large buckets", "If the source can stay online, test reads on cache misses and a background backfill. Verify what happens when objects change at the source and when the source is unavailable.", "Check the on-demand workflow", "https://docs.rustfs.com/en/administration/data/bucket/on-demand-migration"],
  ["Treat disk reuse as a separate compatibility decision", "RustFS 1.1.0 distinguishes default and full builds from m-compatible builds. Confirm the exact source release, layout, keys and target build. Test only on isolated copies. If any required feature or recovery path is unverified, defer cutover.", "Check the migration decision table", "https://docs.rustfs.com/en/reference/minio-migration"],
];

const sources = [
  ["MinIO Community Server", "https://github.com/minio/minio"],
  ["RustFS 1.1.0", "https://github.com/rustfs/rustfs/releases/tag/1.1.0"],
  ["RustFS license", "https://github.com/rustfs/rustfs/blob/1.1.0/LICENSE"],
  ["S3 compatibility matrix", "https://docs.rustfs.com/en/reference/s3-compatibility"],
  ["Build and disk compatibility", "https://github.com/rustfs/rustfs/blob/1.1.0/docs/architecture/minio-file-format-compat.md"],
  ["Benchmark reports", "https://trust.rustfs.com/#performance"],
];

const linkClass = "text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand";

export default function CompareMinioPage() {
  return (
    <main className="relative flex-1">
      <article className="mx-auto max-w-5xl px-4 py-16 text-foreground sm:px-6 sm:py-24 lg:px-8">
        <p className="type-label-md mb-5 text-brand">Reviewed January 1, 2027 · Self-hosted S3 storage</p>
        <h1 className="type-headline-lg wrap-anywhere sm:type-display-md">Evaluating RustFS as a MinIO alternative</h1>
        <p className="type-body-md mt-6 max-w-3xl text-muted-foreground">RustFS is an Apache 2.0 licensed, self-hosted object store written in Rust. If your application uses S3, start by testing it against a separate RustFS cluster. A working S3 client does not establish that an existing MinIO disk can be reused.</p>
        <div className="mt-10 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm leading-6">
            <caption className="mb-4 text-left font-semibold">Evaluation checklist for MinIO Community Server and RustFS 1.1.0</caption>
            <thead className="bg-muted">
              <tr>
                <th scope="col" className="p-3">Area</th>
                <th scope="col" className="w-2/5 p-3">MinIO deployment</th>
                <th scope="col" className="w-2/5 p-3">RustFS trial</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map(([area, source, target]) => (
                <tr key={area} className="border-b border-border align-top">
                  <th scope="row" className="p-3">{area}</th>
                  <td className="p-3">{source}</td>
                  <td className="p-3">{target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2 className="mt-12 text-2xl font-semibold">Which migration path fits your deployment?</h2>
        {options.map(([name, detail, text, href]) => (
          <section key={name} className="mt-6 space-y-2">
            <h3 className="text-lg font-semibold">{name}</h3>
            <p className="leading-7 text-muted-foreground">{detail}</p>
            <Link className={linkClass} href={href}>{text}</Link>
          </section>
        ))}
        <h2 className="mt-12 text-2xl font-semibold">Check the evidence</h2>
        <ul className="my-6 flex flex-wrap gap-4 text-sm">
          {sources.map(([name, href]) => <li key={name}><a className={linkClass} href={href}>{name}</a></li>)}
        </ul>
        <p className="border-t border-border pt-6">
          <Link className={linkClass} href="https://docs.rustfs.com/en/installation/container/docker">Try RustFS with Docker</Link>
          {" · "}
          <Link className={linkClass} href="/contact-us/">Discuss a migration</Link>
        </p>
        <p className="mt-6 text-xs text-muted-foreground">MinIO is a registered trademark of MinIO, Inc. RustFS is independent of MinIO, Inc.</p>
      </article>
    </main>
  );
}
