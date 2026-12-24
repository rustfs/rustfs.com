export const labels = {
  product: "Product",
  index: "On this page",
  contact: "Contact RustFS",
  contactHref: "/contact-us/",
  faq: "Frequently asked questions",
  restore: "Restore all drives",
  online: "Online",
  offline: "Offline",
} as const;

export const stories = {
  "cluster-operations": {
    headline: ["Cluster operations"],
    summary:
      "Manage RustFS clusters efficiently and flexibly with a feature-rich Web Console and the native rc command-line client.",
    guide: "Operate your cluster",
  },
  "cluster-observability": {
    headline: ["Cluster observability"],
    summary:
      "Monitor cluster activity with native OpenTelemetry support and a reference stack for Grafana, Prometheus, and Loki. Configure telemetry export to access logs and metrics.",
    guide: "Observe your cluster",
  },
  migration: {
    headline: ["Object storage migration"],
    summary:
      "Move data from other S3-compatible systems to RustFS to simplify migration and save time.",
    guide: "Migration approaches",
  },
  expansion: {
    headline: ["Storage pool expansion"],
    summary:
      "Add storage pools to your RustFS cluster, rebalance existing objects, and retire pools as your capacity needs change.",
    guide: null,
  },
  replication: {
    headline: ["Bucket and site replication"],
    summary:
      "Bucket rules select which object versions are copied to a destination. Site replication keeps data and supported configuration in sync across deployments.",
    guide: "Replication scopes",
  },
  protocol: {
    headline: ["Multi-protocol object access"],
    summary:
      "Use S3 by default. Enable WebDAV or FTPS for file transfers, build with Swift support for OpenStack, or connect a separate MCP server to the S3 endpoint.",
    guide: "Protocol reference",
  },
  rdma: {
    headline: ["S3 over RDMA"],
    summary:
      "Move large object data directly while applications continue to use S3. Turn the direct path on for the clients and networks that support it.",
    guide: "S3 and direct transfer",
  },
  data: {
    headline: ["Object data management"],
    summary:
      "Manage structured and unstructured data on one foundation. S3-compatible lifecycle management, erasure coding, multipart uploads, and configured tiering work alongside S3 Tables (Preview) and its built-in Apache Iceberg REST catalog for lakehouse workloads.",
    guide: "Data management capabilities",
  },
  resilience: {
    headline: ["Data resilience"],
    summary:
      "Protect object data with erasure coding and recover missing or inconsistent shards through healing. Plan redundancy and recovery around your cluster's failure domains.",
    guide: "Protect and recover data",
  },
  security: {
    headline: ["Protect access and object data"],
    summary:
      "Configure access policies, protect object versions, and enable encryption and audit delivery to fit your security requirements.",
    guide: "Security controls",
  },
  ops: {
    headline: ["Cluster observability"],
    summary:
      "Node metrics show where capacity is running low and which disks are offline. The sample cluster shows six hours of usage for three nodes.",
    guide: "Cluster operations",
  },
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
