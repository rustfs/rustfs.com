export const labels = {
  product: "Product",
  index: "On this page",
  contact: "Contact RustFS",
  contactHref: "/contact-us/",
  reference: "Deployment notes",
  restore: "Restore all drives",
  online: "Online",
  offline: "Offline",
} as const;

export const stories = {
  expansion: {
    headline: ["Storage pool expansion"],
    summary:
      "Scale out S3-compatible object storage by adding pools to your RustFS cluster. Choose hot expansion for uninterrupted reads and writes or cold expansion for a planned restart.",
    guide: null,
    next: "Read the pool expansion guide",
    href: "/blog/pool-expansion-cold-and-hot-expansion/",
  },
  replication: {
    headline: ["Bucket and site replication"],
    summary:
      "Bucket rules select which object versions are copied to a destination. Site replication keeps data and supported configuration in sync across deployments.",
    guide: "Replication scopes",
    next: "Bucket replication guide",
    href: "https://docs.rustfs.com/en/administration/data/bucket/replication",
  },
  protocol: {
    headline: ["Multi-protocol object access"],
    summary:
      "S3 clients connect directly to RustFS. WebDAV, Swift, and FTPS expose dedicated endpoints, and the MCP server connects through the S3 API.",
    guide: "Protocol reference",
    next: "S3 protocol guide",
    href: "https://docs.rustfs.com/en/administration/protocols/s3",
  },
  rdma: {
    headline: ["RDMA object transfers"],
    summary:
      "Signed S3 requests use HTTPS. With an RDMA transport enabled in the enterprise kernel, RustFS transfers object data directly to or from registered client memory.",
    guide: "Transports and lab results",
    next: "RDMA deployment support",
    href: "/contact-us/",
  },
  data: {
    headline: ["On-demand migration"],
    summary:
      "When a requested object is missing locally, RustFS reads it from the source and stores a copy. Later reads use the local object.",
    guide: "Migration, lifecycle, and tables",
    next: "On-demand migration guide",
    href: "https://docs.rustfs.com/en/administration/data/bucket/on-demand-migration",
  },
  scale: {
    headline: ["Erasure coding and recovery"],
    summary:
      "With EC 4+2, each stripe spans four data shards and two parity shards. Any four surviving shards can reconstruct the original data.",
    guide: "Cluster architecture",
    next: "Erasure coding calculator",
    href: "/erasure-code-calculator/",
  },
  security: {
    headline: ["Identity and access policies"],
    summary:
      "An identity policy controls which S3 actions a caller can perform on a resource. This example grants read access to objects in the reports bucket.",
    guide: "Security controls",
    next: "Identity policy reference",
    href: "https://docs.rustfs.com/en/security-compliance/iam",
  },
  ops: {
    headline: ["Cluster observability"],
    summary:
      "Node metrics show where capacity is running low and which disks are offline. The sample cluster shows six hours of usage for three nodes.",
    guide: "Cluster operations",
    next: "RustFS CLI downloads",
    href: "/download/cli/",
  },
} as const;

export const replica = {
  primary: "Source",
  target: "Destination",
  west: "Virginia",
  east: "Frankfurt",
  rule: "Example bucket rule",
  version: "Versioning enabled at both sites",
  select: "Object key",
  match: "Version v3 replicated to destination",
  skip: "Outside the prefix. The version stays local.",
} as const;

export const protocols = {
  label: "Request inspector",
  select: "Client protocol",
  request: "Client request",
  route: "Request path",
  state: "Availability",
  service: "Object storage",
  names: [
    "Main S3 listener",
    "WebDAV gateway",
    "Swift API + Keystone",
    "Explicit FTPS gateway",
    "MCP server → S3",
  ],
  states: [
    "Primary API",
    "Built-in gateway, opt-in",
    "Optional build with Keystone",
    "FTPS enabled when TLS is configured",
    "Separate service with S3 credentials",
  ],
} as const;

export const rdmaLab = {
  label: "RDMA / HTTP throughput at matched concurrency",
  run: "Lab run",
  note: "Nov 18–19, 2026 · 2 clients, 2 servers, 6 SSDs, EC:3. Server builds and run durations differed.",
  full: "Full lab results",
  unit: "concurrent",
} as const;

export const manifest = {
  label: "On-demand migration",
  objects: "Object manifest",
  source: "Source",
  local: "RustFS",
  localCount: "objects stored locally",
  open: "Read object",
  again: "Read again",
  reset: "Reset example",
  missing: "Source only",
  available: "Local copy",
  start: "No read requests yet.",
  fetched: "Read miss. Fetched from source and stored locally.",
  hit: "Local hit. Served directly from RustFS.",
} as const;

export const quorum = {
  stripe: "EC 4+2",
  read: "Object readable",
  lost: "Read quorum lost",
  surviving: "Shards online",
  decoded: "Decoded bytes · hex",
  threshold: "Any 4 surviving shards can reconstruct this stripe.",
  toggle: "Toggle drive",
} as const;

export const policy = {
  label: "Policy evaluation",
  identity: "Identity",
  action: "Request action",
  allow: "Allowed",
  deny: "Denied",
  match: "Action and resource match the allow statement.",
  noMatch: "No statement grants this action.",
  scope: "Example identity policy",
} as const;

export const telemetry = {
  label: "Sample cluster",
  select: "Cluster node",
  used: "Capacity used",
  history: "Used capacity · 6 hours",
  drives: "Disks online",
  capacity: "Used / total",
  pressure: "Capacity pressure",
  normal: "Healthy",
  degraded: "Disk offline",
} as const;
