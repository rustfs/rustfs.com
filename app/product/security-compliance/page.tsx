import { localizedAlternates } from "@/lib/localized-routes";
import Security from "@/components/business/product/security";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import ProductJourney from "@/components/business/product/product-journey";
import {
  BadgeCheckIcon, ClipboardListIcon, FileClockIcon, FileKeyIcon, FingerprintIcon,
  KeyRoundIcon, KeySquareIcon, LockKeyholeIcon, ScrollTextIcon,
  ShieldCheckIcon, ShieldEllipsisIcon, ShieldUserIcon, UserRoundCogIcon, WebhookIcon,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: localizedAlternates("product/security-compliance/"),
  title: "Security & Compliance | RustFS",
  description: "RustFS provides IAM, STS, SSE/KMS, OIDC, audit logging, and mTLS controls to configure before production. Describes product controls, not SOC 2, ISO, or HIPAA certification.",
  keywords: [
    "RustFS",
    "security compliance",
    "IAM",
    "STS",
    "SSE",
    "KMS",
    "OIDC",
    "mTLS",
    "audit logging",
    "Kafka",
    "Pulsar",
  ],
};

const sections: FeaturePageSection[] = [
  {
    title: "Identity and access management",
    description: "RustFS includes built-in IAM. Because root credentials set in the server environment bypass IAM policy evaluation, create dedicated users, groups, and least-privilege policies for production.",
    items: [
      {
        title: "Granular policy-based access control",
        icon: ShieldUserIcon,
        description: "Model least-privilege permissions across users, groups, roles, buckets, and operational workflows.",
      },
      {
        title: "Dynamic STS temporary credentials",
        icon: FileClockIcon,
        description: "Issue token-based temporary credentials to reduce long-term secret exposure and simplify controlled delegation.",
      },
    ],
  },
  {
    id: "worm-object-protection",
    title: "WORM object protection",
    description: "Use Object Lock for write-once, read-many (WORM) protection of individual object versions. Bucket versioning is required.",
    items: [
      {
        title: "Retention modes",
        icon: ShieldEllipsisIcon,
        description: "Configure retention on individual versions or set a bucket default. Governance mode permits an explicitly requested bypass by authorized users; compliance mode cannot be bypassed or shortened before expiry.",
        href: "https://docs.rustfs.com/en/administration/data/object/object-lock",
      },
      {
        title: "Legal hold",
        icon: LockKeyholeIcon,
        description: "Protect a version without a predefined expiration date. A legal hold blocks deletion until it is removed, and governance bypass does not override it.",
      },
      {
        title: "Version-aware protection",
        icon: FileKeyIcon,
        description: "Object Lock alone does not protect every object: apply retention or legal hold to the versions that need it. New writes create separate versions; a delete marker can hide a key without removing its protected version.",
      },
    ],
  },
  {
    title: "Data encryption",
    description: "Protect object data at rest and keep key ownership aligned with enterprise security requirements.",
    items: [
      {
        title: "SSE-S3, SSE-KMS, and SSE-C",
        icon: KeyRoundIcon,
        description: "Server-side encryption modes require explicit configuration—encryption is not enabled by default. SSE-S3 uses your configured KMS to wrap per-object keys.",
        href: "https://docs.rustfs.com/en/security-compliance/encryption",
      },
      {
        title: "Opt-in KMS integration",
        icon: KeySquareIcon,
        description: "SSE-KMS supports a local key backend, HashiCorp Vault KV2, or Vault Transit. KMS remains disabled until RUSTFS_KMS_ENABLE is set and a backend is configured.",
        href: "https://docs.rustfs.com/en/security-compliance/encryption",
      },
    ],
  },
  {
    title: "Security audit",
    description: "Audit logs support incident investigation once you configure a delivery target. Audit logging is disabled by default and does not constitute a compliance certification.",
    items: [
      {
        title: "Request-level audit records",
        icon: ScrollTextIcon,
        description: "Once an audit target is enabled, RustFS streams S3 request activity to external systems for review. Audit delivery is disabled until configured.",
        href: "https://docs.rustfs.com/en/security-compliance/audit-logs",
      },
      {
        title: "Configurable audit targets",
        icon: WebhookIcon,
        description: "Audit delivery is disabled by default. Supported target types include webhooks, Kafka, and Pulsar.",
        href: "https://docs.rustfs.com/en/security-compliance/audit-logs",
      },
    ],
  },
  {
    title: "Authentication",
    description: "Integrate RustFS into enterprise identity systems without turning login and operator access into custom glue code.",
    items: [
      {
        title: "OIDC for Console SSO",
        icon: FingerprintIcon,
        description: "Console SSO requires an OIDC provider, confidential client, callback URL, and claim-to-policy mapping, and remains inactive until configured.",
        href: "https://docs.rustfs.com/en/security-compliance/oidc",
      },
      {
        title: "Provider setup required",
        icon: UserRoundCogIcon,
        description: "Follow the provider guide for your identity system. RustFS policies still authorize S3 and admin operations after the provider authenticates the user.",
      },
    ],
  },
  {
    title: "mTLS",
    description: "Protect service-to-service traffic with mutual identity verification and certificate automation.",
    items: [
      {
        title: "Opt-in mutual TLS (mTLS)",
        icon: ShieldCheckIcon,
        description: "Mutual TLS is disabled until RUSTFS_SERVER_MTLS_ENABLE is set and client certificates are provisioned. On Kubernetes, you can enable mTLS through the Helm chart.",
        href: "https://docs.rustfs.com/en/installation/cloud-native/helm-chart/mtls",
      },
      {
        title: "cert-manager on Kubernetes",
        icon: BadgeCheckIcon,
        description: "The Helm chart can use cert-manager to issue and renew Ingress and mTLS certificates when you enable that configuration. Install cert-manager first.",
        href: "https://docs.rustfs.com/en/installation/cloud-native/helm-chart/cert-manager",
      },
    ],
  },
];

export default function SecurityCompliancePage() {
  return (
    <FeaturePage
      demo={<Security />}
      title="Security & Compliance"
      sections={sections}
      variant="security"
      overview={
        <ProductJourney
          label="Security layers"
          title="Configure protection around your data"
          description="Combine access policies and object protection with separately configured encryption, transport, and audit controls."
          steps={[
            { title: "Control access", description: "Create users and least-privilege policies for workloads.", icon: ShieldCheckIcon },
            { title: "Protect versions", description: "Apply retention or legal holds to versions that need protection.", icon: LockKeyholeIcon },
            { title: "Configure and review", description: "Enable required encryption, TLS, and audit delivery.", icon: ClipboardListIcon },
          ]}
          note="Object Lock requires bucket versioning. Encryption, mTLS, and audit delivery require separate configuration; these controls are not a compliance certification."
        />
      }
      benefits={
        <ProductBenefits title="Why enterprises choose RustFS security controls" items={[
          {
            title: "Limit access by role",
            description: "Grant teams only the S3 actions they need on specific buckets or objects. Use temporary credentials for tasks that require short-term access.",
          },
          {
            title: "Control encryption keys",
            description: "Configure server-side encryption for stored objects and choose how to manage keys. Integrate a supported key management service when your policies require it.",
          },
          {
            title: "Trace storage activity",
            description: "Enable audit delivery to send S3 request records to your monitoring systems. Review who accessed an object when investigating an incident.",
          },
        ]} />
      }
      resources={[
        { title: "Security checklist", href: "https://docs.rustfs.com/en/installation/requirement/checklists/security-checklists", description: "Review configuration before exposing a cluster." },
        { title: "Object Lock guide", href: "https://docs.rustfs.com/en/administration/data/object/object-lock", description: "Learn about retention modes and legal holds." },
        { title: "Replication", href: "/product/replication/", description: "Plan remote copies and recovery workflows." },
      ]}
    />
  );
}
