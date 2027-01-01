import { localizedAlternates } from "@/lib/localized-routes";
import Protocols from "@/components/business/product/protocols";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import {
  BotIcon, BoxesIcon, FolderOpenIcon, GlobeIcon, KeyRoundIcon, LayersIcon,
  LockKeyholeIcon, MoveRightIcon, PlugZapIcon, RadioIcon, RadioTowerIcon,
  ShieldCheckIcon, WorkflowIcon,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: localizedAlternates("product/multiple-protocol-access/"),
  title: "Multi-Protocol Access | S3, Swift, WebDAV, FTP/FTPS & MCP | RustFS",
  description: "S3 is the primary RustFS API, with built-in opt-in WebDAV and FTP/FTPS gateways, an optional Swift build feature, and a separate MCP server. Configure your endpoint and validate required client operations.",
  keywords: [
    "RustFS",
    "multi-protocol access",
    "S3 API",
    "OpenStack Swift",
    "WebDAV",
    "FTP",
    "FTPS",
    "Model Context Protocol",
    "MCP AI",
    "data silos",
    "legacy modernization",
  ],
};

const sections: FeaturePageSection[] = [
  {
    title: "S3 API compatibility",
    description: "The primary object-storage API, covering common bucket, object, listing, multipart upload, and access-control workflows. It does not mirror every AWS S3 API edge case.",
    items: [
      {
        title: "Common S3 workflows",
        icon: WorkflowIcon,
        description: "Documented coverage includes bucket and object operations, listing, multipart upload, versioning, lifecycle, IAM, bucket policies, and server-side encryption workflows. Review the known differences before you depend on advanced behavior.",
        href: "https://docs.rustfs.com/en/reference/s3-compatibility",
      },
      {
        title: "Enabled on the main listener",
        icon: RadioTowerIcon,
        description: "The S3 API starts with the server. Clients still need an endpoint, region, credentials, and addressing style. Path-style is the default.",
      },
      {
        title: "S3 migration notes",
        icon: MoveRightIcon,
        description: "Use familiar S3 SDKs, point them at the RustFS endpoint, and validate the operations your application uses. Check the source version and target build before choosing a migration method.",
        href: "https://docs.rustfs.com/en/reference/minio-migration",
      },
      {
        title: "Virtual-hosted-style access",
        icon: GlobeIcon,
        description: "Path-style needs no extra DNS. Virtual-hosted-style URLs require RUSTFS_SERVER_DOMAINS, matching DNS, and a certificate that covers the bucket hostnames.",
        href: "https://docs.rustfs.com/en/administration/protocols/s3",
      },
    ],
  },
  {
    title: "WebDAV",
    description: "A built-in WebDAV gateway for file-oriented clients. The gateway is compiled into the standard binary and disabled until you enable it.",
    items: [
      {
        title: "Client access once enabled",
        icon: FolderOpenIcon,
        description: "Once enabled, WebDAV clients can list buckets and upload, download, rename, or delete objects. Directory listing uses PROPFIND. GET on a directory returns 405.",
        href: "https://docs.rustfs.com/en/administration/protocols/webdav",
      },
      {
        title: "Enable, then connect",
        icon: PlugZapIcon,
        description: "Set RUSTFS_WEBDAV_ENABLE, provide an access key and secret key, and configure HTTPS certificates for remote or production use. Basic authentication does not encrypt credentials by itself.",
      },
      {
        title: "HTTPS for production",
        icon: ShieldCheckIcon,
        description: "TLS for the WebDAV listener defaults to on and needs a certificate directory. Use HTTPS for every remote or production connection.",
      },
    ],
  },
  {
    title: "Swift API",
    description: "An optional OpenStack Swift-compatible API on the same HTTP endpoint as S3. It is not part of the default feature set.",
    items: [
      {
        title: "Optional build",
        icon: BoxesIcon,
        description: "Build RustFS with the swift feature. There is no separate Swift port. Keystone tokens are accepted in X-Auth-Token or X-Storage-Token.",
        href: "https://docs.rustfs.com/en/administration/protocols/swift",
      },
      {
        title: "Scoped coexistence",
        icon: LayersIcon,
        description: "When Swift is built and Keystone validation is configured, Swift containers map to project-isolated buckets. Validate your client. Account HEAD requests and non-JSON listings are not implemented.",
      },
    ],
  },
  {
    title: "FTP/FTPS",
    description: "Built-in FTP and FTPS gateways for clients that cannot move to S3 yet. Both listeners are disabled until you enable one.",
    items: [
      {
        title: "Enable a listener",
        icon: RadioIcon,
        description: "Turn on FTP or FTPS explicitly. Authenticate with a RustFS access key and secret key. Rename and append uploads are not supported.",
        href: "https://docs.rustfs.com/en/administration/protocols/ftps",
      },
      {
        title: "FTPS for production",
        icon: LockKeyholeIcon,
        description: "Use explicit FTPS with certificates, credentials, and passive-port rules for production. Bind plain FTP to an isolated test network only.",
      },
    ],
  },
  {
    title: "MCP",
    description: "A separate Model Context Protocol server for assistants that need a limited set of S3 tools. It is not enabled on the storage listener.",
    items: [
      {
        title: "Separate MCP server",
        icon: BotIcon,
        description: "The server exposes tools such as list buckets, list objects, upload, get, create bucket, and delete bucket. It is not a default protocol on the RustFS process.",
        href: "https://docs.rustfs.com/en/developer/mcp",
      },
      {
        title: "S3 credential requirements",
        icon: KeyRoundIcon,
        description: "Pass S3 credentials and the RustFS endpoint to your AI client. Check the docs to confirm the current rustfs-mcp repository path before compiling from source.",
      },
    ],
  },
];

export default function MultipleProtocolAccessPage() {
  return (
    <FeaturePage
      demo={<Protocols />}
      title="Multi-Protocol Access"
      sections={sections}
      variant="protocol"
      benefits={
        <ProductBenefits title="Why enterprises choose multi-protocol access" items={[
          {
            title: "Keep familiar S3 tools",
            description: "Point existing S3 clients and SDKs at RustFS. Validate the operations each application uses before moving its workloads.",
          },
          {
            title: "Connect file transfer clients",
            description: "Enable the built-in WebDAV or FTPS gateway for teams that use file transfer tools. They can access the object store without a separate gateway service.",
          },
          {
            title: "Adopt new clients in stages",
            description: "Add the optional Swift API for OpenStack workloads or connect AI tools through a separate MCP server while existing applications continue using S3.",
          },
        ]} />
      }
    />
  );
}
