import {
  Activity, BookOpen, BrainCircuit, Cable, Calculator, Database, FileSliders,
  Library, Newspaper, PanelsTopLeft, ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavigationFeature {
  title: string;
  href: string;
  items?: {
    title: string;
    href: string;
  }[];
}

export interface NavigationItem {
  title: string;
  href: string;
  icon?: LucideIcon;
  productShortcut?: boolean;
  description?: string;
  features?: NavigationFeature[];
}

export interface ProductNavigationGroup {
  title: string;
  icon: LucideIcon;
  description: string;
  links: { title: string; href: string; description?: string }[];
}

export const productNavigation: ProductNavigationGroup[] = [
  {
    title: "Data Management",
    icon: Database,
    description: "Manage and protect data, migrate workloads, and expand storage capacity.",
    links: [
      { title: "Bucket & Object", href: "/product/data-management/#s3" },
      { title: "Tiered Storage", href: "/product/data-management/#tiered-storage" },
      { title: "Data Resilience", href: "/product/data-resilience/" },
      { title: "Pool Expansion", href: "/product/pool-expansion/" },
      { title: "Replication", href: "/product/replication/" },
      { title: "Migration", href: "/product/object-storage-migration/" },
      { title: "S3 Tables (Preview)", href: "/product/data-management/#s3-tables" },
    ],
  },
  {
    title: "Security & Compliance",
    icon: ShieldCheck,
    description: "Configure access, object protection, encryption, and audit controls.",
    links: [
      { title: "Identity & Access", href: "/product/security-compliance/#identity-and-access-management" },
      { title: "WORM Object Lock", href: "/product/security-compliance/#worm-object-protection" },
      { title: "Data Encryption", href: "/product/security-compliance/#data-encryption" },
      { title: "Security Audit", href: "/product/security-compliance/#security-audit" },
      { title: "OIDC", href: "/product/security-compliance/#authentication" },
    ],
  },
  {
    title: "Operations & Observability",
    icon: Activity,
    description: "Manage clusters and monitor storage operations.",
    links: [
      { title: "Console Administration", href: "/product/cluster-operations/#console-operations" },
      { title: "OpenTelemetry Built-in", href: "/product/cluster-observability/#otel-support" },
      { title: "Multi-Tenant Support", href: "/product/cluster-operations/#multi-tenant-management" },
      { title: "Cluster Insights", href: "/product/cluster-observability/#cluster-insights" },
      { title: "Native CLI", href: "/product/cluster-operations/#rustfs-client-cli" },
    ],
  },
  {
    title: "Protocols",
    icon: Cable,
    description: "Connect applications and tools through S3 and supported protocols.",
    links: [
      { title: "S3", href: "/product/multiple-protocol-access/#s3-api-compatibility" },
      { title: "WebDAV", href: "/product/multiple-protocol-access/#webdav" },
      { title: "Swift API", href: "/product/multiple-protocol-access/#swift-api" },
      { title: "FTP & FTPS", href: "/product/multiple-protocol-access/#ftp-ftps" },
    ],
  },
  {
    title: "AI & Agents",
    icon: BrainCircuit,
    description: "Connect AI workloads and agents to RustFS storage.",
    links: [
      { title: "S3 Over RDMA", href: "/product/rdma/" },
      { title: "MCP", href: "/product/multiple-protocol-access/#mcp" },
      { title: "KV Cache Buckets (Alpha)", href: "/product/rdma/#kv-bucket" },
    ],
  },
];

export const resourceNavigation: NavigationItem[] = [
  {
    title: "EC Calculator",
    icon: Calculator,
    productShortcut: true,
    href: "/erasure-code-calculator/",
    description: "Calculate erasure-coding layouts for durability and storage efficiency.",
  },
  {
    title: "Config Generator",
    icon: FileSliders,
    productShortcut: true,
    href: "/rustfs-config-generator/",
    description: "Generate a ready-to-use /etc/default/rustfs configuration file.",
  },
  {
    title: "Multi-Tenant Management",
    icon: PanelsTopLeft,
    href: "/product/operational-observability/#multi-tenant-management",
    description: "Operator-driven elastic scaling, MNMD provisioning, and tenant isolation.",
  },
  {
    title: "Documentation",
    icon: BookOpen,
    productShortcut: true,
    href: "https://docs.rustfs.com/en",
    description: "Deploy, configure, and operate RustFS, from quickstarts to API references.",
  },
  {
    title: "Blog",
    icon: Newspaper,
    href: "/blog/",
    description: "Production practices, engineering deep dives, and release notes.",
  },
  {
    title: "Knowledge Center",
    icon: Library,
    href: "/knowledge-center/",
    description: "Object storage and RustFS concepts explained from first principles.",
  },
];

export const footerNavigation = [
  {
    title: "Product",
    links: [
      { title: "Product Overview", href: "/product/" },
      { title: "Replication", href: "/product/replication/" },
      { title: "S3 Compatibility", href: "/product/multiple-protocol-access/#s3-api-compatibility" },
      { title: "S3 Tables (Preview)", href: "/product/data-management/#s3-tables" },
      { title: "On-Demand Migration", href: "/product/object-storage-migration/#on-demand-migration" },
      { title: "Multi-Protocol Access", href: "/product/multiple-protocol-access/" },
      { title: "S3 Over RDMA", href: "/product/rdma/" },
      { title: "Data Management", href: "/product/data-management/" },
      { title: "Data Resilience", href: "/product/data-resilience/" },
      { title: "Pool Expansion", href: "/product/pool-expansion/" },
      { title: "Operations & Observability", href: "/product/operational-observability/" },
      { title: "Multi-Tenant Management", href: "/product/operational-observability/#multi-tenant-management" },
      { title: "Security & Compliance", href: "/product/security-compliance/" },

    ],
  },
  {
    title: "Resources",
    links: [
      { title: "Download RustFS", href: "/download/" },
      { title: "Download rc (CLI)", href: "/download/cli/" },
      { title: "Blog", href: "/blog/" },
      { title: "Knowledge Center", href: "/knowledge-center/" },
      { title: "EC Calculator", href: "/erasure-code-calculator/" },
      { title: "Config Generator", href: "/rustfs-config-generator/" },
      { title: "Documentation", href: "https://docs.rustfs.com/en" },
    ],
  },
  {
    title: "Company",
    links: [
      { title: "About", href: "/about/" },
      { title: "Legal", href: "https://github.com/rustfs/rustfs/blob/main/LICENSE" },
      { title: "Privacy Policy", href: "/privacy-policy/" },
      { title: "Cookie Policy", href: "/cookie-policy/" },
      { title: "Contact", href: "/contact-us/" },
    ],
  },
];
