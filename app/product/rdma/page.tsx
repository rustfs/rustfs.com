import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import RdmaLab from "@/components/business/product/rdma";
import { labSetup, peakThroughput, sameConcurrency } from "@/data/rdma-performance";

const fourMiBGet = sameConcurrency.find((row) => row.sizeMiB === 4 && row.operation === "GET");
const peak256Get = peakThroughput.find((row) => row.sizeMiB === 256);
const ratioLabels = sameConcurrency.map((row) => row.ratio);
const lowestRatio = ratioLabels.reduce((lowest, ratio) =>
  Number(ratio.replace("x", "")) < Number(lowest.replace("x", "")) ? ratio : lowest,
);
const highestRatio = ratioLabels.reduce((highest, ratio) =>
  Number(ratio.replace("x", "")) > Number(highest.replace("x", "")) ? ratio : highest,
);

if (fourMiBGet === undefined || peak256Get === undefined) {
  throw new Error("Expected RDMA laboratory rows are missing from data/rdma-performance.ts");
}

const title = "S3 Over RDMA | Optional One-Sided RDMA Data Path | RustFS";
const description =
  "S3 HTTPS handles SigV4 authentication and object selection. Optional Linux Cargo features move object bytes with one-sided RDMA (NIXL/UCX or cuObject).";

export const metadata: Metadata = {
  alternates: { canonical: "product/rdma/" },
  title,
  description,
  keywords: [
    "RustFS",
    "S3 Over RDMA",
    "RDMA",
    "NIXL",
    "UCX",
    "cuObject",
    "S3 HTTPS",
    "object storage",
  ],
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "RustFS",
    locale: "en_US",
    url: "/product/rdma/",
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
    creator: SITE_CONFIG.twitterHandle,
    title,
    description,
  },
};

const sections: FeaturePageSection[] = [
  {
    id: "s3-over-rdma",
    title: "S3 HTTPS and RDMA",
    description: "Signed S3 requests stay on HTTPS. Object bytes move with server-initiated one-sided RDMA.",
    items: [
      {
        title: "Signed S3 control plane",
        description: (
          <>
            RustFS uses HTTPS for SigV4 authentication, authorization, object selection, and the storage result.
            The main listener is <code className="type-code">RUSTFS_ADDRESS</code>, default :9000.
          </>
        ),
      },
      {
        title: "Server-initiated transfers",
        description:
          "The client registers a memory buffer. RustFS reads that buffer for PUT and UploadPart, and writes into it for GET. Object bytes bypass the HTTP body.",
      },
      {
        title: "Apache-2.0, off until enabled",
        description:
          "NIXL/UCX and cuObject ship in the Apache-2.0 repository as optional Linux Cargo features. They are left out of the default feature set, and each runtime switch stays off until you turn it on.",
      },
    ],
  },
  {
    id: "last-hop-transports",
    title: "Last-hop transports",
    description: "A deployment uses one last-hop transport for object bytes. Both options are Linux-only and excluded from the default build.",
    items: [
      {
        title: "NIXL/UCX",
        description: (
          <>
            Build with <code className="type-code">--features nixl</code>. <code className="type-code">RUSTFS_NIXL_ENABLE</code> defaults
            to false. The server issues one-sided UCX reads and writes. Internode shard traffic can use NIXL separately
            with <code className="type-code">RUSTFS_INTERNODE_DATA_TRANSPORT=nixl</code>.
          </>
        ),
      },
      {
        title: "cuObject",
        description: (
          <>
            Build with <code className="type-code">--features cuobject</code>. This needs NVIDIA <code className="type-code">libcuobjserver</code>.{" "}
            <code className="type-code">RUSTFS_CUOBJECT_ENABLE</code> defaults to false. cuObject is GPUDirect Storage for Objects, not classic POSIX GDS (cuFile / nvidia-fs), and it is not used between nodes.
          </>
        ),
      },
      {
        title: "One transport per build",
        description:
          "When a build enables both features, NIXL serves the RDMA requests. Shared pipeline settings that keep the cuObject name, such as inflight writes and GET fan-out, still apply to that path.",
      },
    ],
  },
  {
    id: "io-flow",
    title: "I/O flow",
    description: "The client last hop, traffic between RustFS nodes, and backend block storage are separate paths.",
    items: [
      {
        title: "Optional client last hop",
        description:
          "Object PUT, UploadPart, and GET can use NIXL/UCX or cuObject. Both stay disabled until the feature is compiled and the runtime switch is on.",
      },
      {
        title: "Control plane on HTTPS",
        description:
          "Authentication, sessions, locks, metadata, and object selection stay on HTTPS or gRPC. Window notifications and acknowledgments use the native transport channel.",
      },
      {
        title: "Backend NVMe stays separate",
        description:
          "Block devices can use NVMe over RDMA. PUT writes erasure-coded shards, and GET reconstructs the object from those shards before returning it. That backend path is independent of the S3-over-RDMA last hop.",
      },
    ],
  },
  {
    id: "laboratory-performance",
    title: "Lab benchmarks",
    description: `${labSetup} These figures are not a production SLA.`,
    items: [
      {
        title: "Matched concurrency",
        description: `At the concurrencies compared in this run, RDMA throughput was ${lowestRatio} to ${highestRatio} the HTTP result. The chart above selects each measured row, including a ${fourMiBGet.sizeMiB} MiB GET at concurrency ${fourMiBGet.concurrency} (${fourMiBGet.rdmaGiBps} GiB/s RDMA, ${fourMiBGet.httpGiBps} GiB/s HTTP, P99 ${fourMiBGet.rdmaP99Ms} ms / ${fourMiBGet.httpP99Ms} ms, ${fourMiBGet.ratio}).`,
      },
      {
        title: "Highest valid GET",
        description: `The highest valid RDMA GET in the lab table is ${peak256Get.getRdmaGiBps} GiB/s for ${peak256Get.sizeMiB} MiB objects. HTTP was not measured for that size, so that HTTP cell is omitted.`,
      },
      {
        title: "Peaks and fixed concurrency",
        description:
          "The chart above uses the matched-concurrency rows. A size can have a higher peak than the row shown at one concurrency.",
      },
    ],
  },
];

export default function RdmaProductPage() {
  return (
    <FeaturePage
      demo={<RdmaLab />}
      title="S3 Over RDMA"
      description="Object payloads move with one-sided RDMA after S3 HTTPS completes SigV4 authentication, authorization, and object selection. Build the Linux NIXL/UCX transport with --features nixl, or cuObject with --features cuobject. Neither feature is in the default set. RUSTFS_NIXL_ENABLE and RUSTFS_CUOBJECT_ENABLE default to false."
      sections={sections}
      variant="rdma"
      benefits={
        <ProductBenefits title="Why enterprises choose S3 over RDMA" items={[
          {
            title: "Move large objects directly",
            description: "On supported hardware, RustFS transfers object data to or from registered client memory. Large payloads bypass the HTTP body.",
          },
          {
            title: "Keep S3 access controls",
            description: "Signed S3 requests still travel over HTTPS. RustFS authenticates the caller and checks access to the object before transferring data.",
          },
          {
            title: "Enable a Linux transport",
            description: (
              <>
                Compile <code className="type-code">--features nixl</code> or <code className="type-code">--features cuobject</code> from
                the Apache-2.0 source. Both are left out of the default feature set and stay off at runtime until you enable them.
              </>
            ),
          },
        ]} />
      }
    >
      <p className="type-body-md border-t border-border pt-6 text-muted-foreground">
        KV-cache buckets reuse this NIXL path. See{" "}
        <Link className="text-(--link) underline underline-offset-4" href="/product/data-management/#kv-bucket">
          KV Bucket (Alpha)
        </Link>{" "}
        on the data management page.
      </p>
    </FeaturePage>
  );
}
