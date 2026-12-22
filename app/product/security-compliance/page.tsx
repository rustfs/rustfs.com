import Security from "@/components/business/product/security";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "product/security-compliance/" },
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
        description: "Model least-privilege permissions across users, groups, roles, buckets, and operational workflows.",
      },
      {
        title: "Dynamic STS temporary credentials",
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
        description: "Configure retention on individual versions or set a bucket default. Governance mode permits an explicitly requested bypass by authorized users; compliance mode cannot be bypassed or shortened before expiry.",
        href: "https://docs.rustfs.com/en/administration/data/object/object-lock",
      },
      {
        title: "Legal hold",
        description: "Protect a version without a predefined expiration date. A legal hold blocks deletion until it is removed, and governance bypass does not override it.",
      },
      {
        title: "Version-aware protection",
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
        description: "Server-side encryption modes require explicit configuration—encryption is not enabled by default. SSE-S3 uses your configured KMS to wrap per-object keys.",
        href: "https://docs.rustfs.com/en/security-compliance/encryption",
      },
      {
        title: "Opt-in KMS integration",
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
        description: "Once an audit target is enabled, RustFS streams S3 request activity to external systems for review. Audit delivery is disabled until configured.",
        href: "https://docs.rustfs.com/en/security-compliance/audit-logs",
      },
      {
        title: "Configurable audit targets",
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
        description: "Console SSO requires an OIDC provider, confidential client, callback URL, and claim-to-policy mapping, and remains inactive until configured.",
        href: "https://docs.rustfs.com/en/security-compliance/oidc",
      },
      {
        title: "Provider setup required",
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
        description: "Mutual TLS is disabled until RUSTFS_SERVER_MTLS_ENABLE is set and client certificates are provisioned. On Kubernetes, you can enable mTLS through the Helm chart.",
        href: "https://docs.rustfs.com/en/installation/cloud-native/helm-chart/mtls",
      },
      {
        title: "cert-manager on Kubernetes",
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
      description={
        <>
          Follow the <a className="text-(--link) underline underline-offset-4" href="https://docs.rustfs.com/en/installation/requirement/checklists/security-checklists">security checklist</a> before
          exposing a cluster. Rotate default credentials, define IAM policies, enable TLS, and configure encryption and audit targets as needed.
        </>
      }
      sections={sections}
      variant="security"
      highlightsTitle="Production configuration"
      highlights={[
        {
          title: "Least privilege",
          description: "IAM can model least privilege. Root credentials bypass identity policies until you create users and attach policies.",
        },
        {
          title: "Separate controls",
          description: "Access, encryption, audit delivery, and TLS are configured separately. Enabling one does not enable the others.",
        },
        {
          title: "Not a certification",
          description: "These controls can support internal and external security reviews, but RustFS does not claim SOC 2, ISO, or HIPAA certification.",
        },
      ]}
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
    />
  );
}
