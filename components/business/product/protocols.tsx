"use client";

import { ArrowDown, ChevronRight, Terminal } from "lucide-react";
import { useState } from "react";
import { protocols as t } from "./copy";
import s from "./experience.module.css";

const clients = [
  {
    name: "S3",
    operation: "GetObject",
    request: ["Bucket   datasets", "Key      reports/annual.csv"],
    client: "AWS SDK",
  },
  {
    name: "WebDAV",
    operation: "PROPFIND",
    request: ["/datasets/reports/", "Depth: 1"],
    client: "WebDAV",
  },
  {
    name: "Swift",
    operation: "GET",
    request: ["/v1/AUTH_project/datasets", "Accept: application/json"],
    client: "OpenStack",
  },
  {
    name: "FTPS",
    operation: "RETR",
    request: ["reports/annual.csv", "AUTH TLS  /  PROT P"],
    client: "FTPS",
  },
  {
    name: "MCP",
    operation: "List buckets",
    request: ["MCP tool call", "S3 operation    ListBuckets"],
    client: "MCP client",
  },
] as const;

export default function Protocols() {
  const [index, setIndex] = useState(0);
  const entry = clients[index];
  return (
    <div className={s.console} data-example="protocol">
      <div className={s.consoleTitle}>
        <Terminal aria-hidden="true" />
        {t.label}
      </div>
      <div className={s.terminalLayout}>
        <div className={s.clientRail} role="group" aria-label={t.select}>
          {clients.map((item, i) => (
            <button key={item.name} onClick={() => setIndex(i)} type="button" aria-pressed={i === index}>
              {item.name}
              <ChevronRight aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className={s.command} aria-live="polite">
          <span className={s.terminalLabel}>{t.request}</span>
          <strong>{entry.operation}</strong>
          <pre>{entry.request.join("\n")}</pre>
          <span className={s.terminalLabel}>{t.state}</span>
          <p>{t.states[index]}</p>
        </div>
        <div className={s.protocolPath}>
          <small>{t.route}</small>
          <code>{entry.client}</code>
          <ArrowDown />
          <b>{t.names[index]}</b>
          <ArrowDown />
          <span>{t.service}</span>
        </div>
      </div>
    </div>
  );
}
