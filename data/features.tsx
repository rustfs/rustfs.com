import {
  BinaryIcon,
  CloudCogIcon,
  Code2Icon,
  DatabaseZapIcon,
  GitBranchIcon,
  NetworkIcon,
  ShieldCheckIcon,
  WorkflowIcon,
} from "lucide-react";

const features = [
  {
    "title": "Advanced Erasure Coding",
    "plane": "Data plane",
    "token": "RS(EC)",
    "description": "Flexible Reed-Solomon EC profiles balance durability and storage efficiency.",
    "icon": DatabaseZapIcon,
    "featureDescription": "Flexible Reed-Solomon erasure-coding profiles let you balance durability, storage overhead, and efficiency for each workload.",
  },
  {
    "title": "Distributed Deployment",
    "plane": "Cluster plane",
    "token": "MNMD",
    "description": "Run across nodes and drives for high availability and predictable scaling.",
    "icon": NetworkIcon,
    "featureDescription": "Deploy across multiple nodes and drives. RustFS distributes objects and request traffic across the cluster for high availability, automatic failover, and predictable performance scaling.",
  },
  {
    "title": "Dynamic Pool Orchestration",
    "plane": "Pool plane",
    "token": "rebalance()",
    "description": "Expand, rebalance, and decommission storage pools within erasure-coding quorum.",
    "icon": GitBranchIcon,
    "featureDescription": "Pool expansion, rebalancing, and decommissioning follow the cluster lifecycle runbook. Adding a pool requires a restart, and existing objects stay in place until rebalanced. Availability during a rolling restart depends on remaining quorum.",
  },
  {
    "title": "Multi-Protocol Access",
    "plane": "Access plane",
    "token": "S3",
    "description": "S3 is the primary API; Swift, FTP/FTPS, WebDAV, and MCP are available with additional setup.",
    "icon": WorkflowIcon,
    "featureDescription": "Applications use the S3 API on the main listener. Swift, FTP/FTPS, and WebDAV are additional access paths with their own build or configuration steps. MCP runs as a separate server configured against the S3 endpoint.",
  },
  {
    "title": "Defense-in-Depth Security",
    "plane": "Trust plane",
    "token": "IAM/KMS",
    "description": "Combine IAM, OIDC, STS, mTLS, KMS encryption, and audit logging.",
    "icon": ShieldCheckIcon,
    "featureDescription": "IAM, OIDC, STS, mTLS, SSE, and audit logging are configurable product controls—not SOC 2, ISO, or HIPAA certifications—and must be explicitly enabled before production use.",
  },
  {
    "title": "Operational Control & Telemetry",
    "plane": "Ops plane",
    "token": "otel.trace",
    "description": "Track capacity, cluster health, events, and OpenTelemetry signals from one control plane.",
    "icon": CloudCogIcon,
    "featureDescription": "Streamline operations with native OpenTelemetry integration, real-time event notifications, capacity metrics, bucket and object visibility, and node health monitoring.",
  },
  {
    "title": "Cloud-Native Deployment",
    "plane": "Runtime plane",
    "token": "helm install",
    "description": "Deploy with official Helm charts and a Kubernetes Operator for automated lifecycle management.",
    "icon": BinaryIcon,
    "featureDescription": "Provision, scale, and heal RustFS clusters using official Helm charts, Kubernetes Operator workflows, and cloud-native orchestration primitives.",
  },
  {
    "title": "AI & Agent-Native Infrastructure",
    "plane": "Agent plane",
    "token": "rc + MCP",
    "description": "Let AI agents and CI/CD pipelines query and manage storage resources.",
    "icon": Code2Icon,
    "featureDescription": "Built for agentic workflows, RustFS combines MCP support and the rc CLI so LLMs, automated agents, and CI/CD pipelines can query and manage storage resources.",
  }
];

export default features;
