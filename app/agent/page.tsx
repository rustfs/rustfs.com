import type { Metadata } from "next";
import AgentViewClient from "@/components/business/agent-view-client";

export const metadata: Metadata = {
  title: "Agent Mode | RustFS — Machine-Readable Markdown, llms.txt & Discovery APIs",
  description:
    "Zero-noise Agent View for rustfs.com. Inspect per-page Markdown mirrors, llms.txt, llms-full.txt, RFC 9727 API Catalog, Agent Skills, and Accept: text/markdown content negotiation.",
  alternates: {
    canonical: "https://rustfs.com/agent/",
    types: {
      "text/markdown": "https://rustfs.com/index.md",
    },
  },
};

export default function AgentPage() {
  return <AgentViewClient />;
}
