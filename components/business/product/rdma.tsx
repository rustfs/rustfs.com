"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";
import { sameConcurrency } from "@/data/rdma-performance";
import { rdmaLab as t } from "./copy";
import s from "./experience.module.css";

const maxThroughput = Math.max(
  ...sameConcurrency.flatMap((run) => [Number(run.rdmaGiBps), Number(run.httpGiBps)]),
);
const scale = Math.ceil(maxThroughput / 2) * 2;

export default function RdmaLab() {
  const [index, setIndex] = useState(1);
  const id = useId();
  const run = sameConcurrency[index];
  return (
    <div className={s.lab} data-example="rdma">
      <div className={s.labHeader}>
        <label htmlFor={id}>{t.run}</label>
        <span className="relative inline-flex min-w-0 max-w-full items-center">
          <select id={id} value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {sameConcurrency.map((row, i) => (
              <option key={row.operation + row.sizeMiB} value={i}>
                {row.operation} · {row.sizeMiB} MiB · {row.concurrency} {t.unit}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            aria-hidden="true"
            className="pointer-events-none absolute end-3 size-4"
            strokeWidth={1.5}
          />
        </span>
      </div>
      <div className={s.labReadout} aria-live="polite">
        <div className={s.dialTitle}>{t.label}</div>
        <div className={`type-numeral ${s.ratio}`}>
          {run.ratio.replace("x", "")}
          <span>×</span>
        </div>
        <div className={s.benchAxis}>
          <span>0</span>
          <span>{scale / 2}</span>
          <span>{scale} GiB/s</span>
        </div>
        {(
          [
            ["RDMA", run.rdmaGiBps],
            ["HTTP", run.httpGiBps],
          ] as const
        ).map(([name, value]) => (
          <div className={s.benchLine} key={name}>
            <div>
              <span>{name}</span>
              <b>{value} GiB/s</b>
            </div>
            <div className={s.barTrack}>
              <i data-rdma={name === "RDMA"} style={{ width: (Number(value) / scale) * 100 + "%" }} />
            </div>
          </div>
        ))}
      </div>
      <div className={s.labNote}>
        {t.note} <a href="#laboratory-performance">{t.full}</a>
      </div>
    </div>
  );
}
