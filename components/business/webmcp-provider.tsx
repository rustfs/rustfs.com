'use client';

import { SITE_CONFIG } from "@/app.config";
import { useEffect } from "react";

interface McpContentBlock {
  type: "text";
  text: string;
}

interface McpToolResult {
  content: McpContentBlock[];
}

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args?: Record<string, unknown>) => Promise<McpToolResult>;
}

interface ModelContextHost {
  registerTool?: (tool: ModelContextTool) => void | Promise<void>;
}

function getModelContext(): ModelContextHost | null {
  const docCtx = (document as Document & { modelContext?: ModelContextHost }).modelContext;
  if (docCtx && typeof docCtx.registerTool === "function") return docCtx;
  const navCtx = (navigator as Navigator & { modelContext?: ModelContextHost }).modelContext;
  if (navCtx && typeof navCtx.registerTool === "function") return navCtx;
  return null;
}

function asMcpResult(payload: unknown): McpToolResult {
  return {
    content: [
      {
        type: "text",
        text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function routeToMarkdownPath(route: string): string {
  const cleaned = route.trim();
  if (!cleaned || cleaned === "/") return "/index.md";
  const withoutTrailing = cleaned.replace(/\/+$/, "");
  const normalized = withoutTrailing.startsWith("/") ? withoutTrailing : `/${withoutTrailing}`;
  return `${normalized}/index.md`;
}

export default function WebMcpProvider() {
  useEffect(() => {
    const ctx = getModelContext();
    if (!ctx || typeof ctx.registerTool !== "function") {
      return;
    }

    const origin = window.location?.origin || SITE_CONFIG.primaryDomain;

    try {
      void ctx.registerTool({
        name: "get_rustfs_site_index",
        description:
          "Return the structured machine-readable directory of all RustFS website pages, Markdown URLs, and token counts.",
        inputSchema: { type: "object", properties: {} },
        async execute() {
          const res = await fetch("/agents/index.json");
          const data = res.ok ? await res.json() : { error: "Site index unavailable" };
          return asMcpResult(data);
        },
      });

      void ctx.registerTool({
        name: "get_rustfs_page_markdown",
        description:
          "Fetch the clean GFM Markdown mirror for any rustfs.com route (e.g. '/', '/product/rdma/', '/pricing/', '/erasure-code-calculator/', '/rustfs-config-generator/').",
        inputSchema: {
          type: "object",
          properties: {
            route: {
              type: "string",
              description: "Site pathname starting with '/' (defaults to '/').",
            },
          },
        },
        async execute(args) {
          const route = typeof args?.route === "string" ? args.route : "/";
          const mdPath = routeToMarkdownPath(route);
          const res = await fetch(mdPath);
          if (!res.ok) {
            return asMcpResult({ route, markdownUrl: `${origin}${mdPath}`, status: res.status });
          }
          return asMcpResult(await res.text());
        },
      });

      void ctx.registerTool({
        name: "get_rustfs_llms_txt",
        description: "Fetch the canonical llms.txt index for RustFS.",
        inputSchema: { type: "object", properties: {} },
        async execute() {
          const res = await fetch("/llms.txt");
          return asMcpResult(res.ok ? await res.text() : "Unavailable: /llms.txt");
        },
      });
    } catch {
      // Progressive enhancement only; ignore unsupported browser runtimes.
    }
  }, []);

  return null;
}
