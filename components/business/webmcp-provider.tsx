'use client';

import { useEffect } from "react";

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args?: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: ModelContextTool) => void;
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
    const nav = navigator as NavigatorWithModelContext;
    if (!nav?.modelContext || typeof nav.modelContext.registerTool !== "function") {
      return;
    }

    try {
      nav.modelContext.registerTool({
        name: "get_rustfs_site_index",
        description:
          "Return the structured machine-readable directory of all RustFS website pages, Markdown URLs, and token counts.",
        inputSchema: { type: "object", properties: {} },
        async execute() {
          const res = await fetch("/agents/index.json");
          return res.ok ? await res.json() : { error: "Site index unavailable" };
        },
      });

      nav.modelContext.registerTool({
        name: "get_rustfs_page_markdown",
        description:
          "Fetch the clean Markdown mirror for any rustfs.com route (e.g. '/', '/product/rdma/', '/pricing/', '/download/').",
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
          return {
            route,
            markdownUrl: `https://rustfs.com${mdPath}`,
            status: res.status,
            markdown: res.ok ? await res.text() : "",
          };
        },
      });

      nav.modelContext.registerTool({
        name: "get_rustfs_llms_txt",
        description: "Fetch the canonical https://rustfs.com/llms.txt index.",
        inputSchema: { type: "object", properties: {} },
        async execute() {
          const res = await fetch("/llms.txt");
          return { url: "https://rustfs.com/llms.txt", content: res.ok ? await res.text() : "" };
        },
      });
    } catch {
      // Progressive enhancement only; ignore unsupported runtimes.
    }
  }, []);

  return null;
}
