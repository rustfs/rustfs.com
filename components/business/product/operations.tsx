"use client";

import { useState } from "react";
import { telemetry as t } from "./copy";
import s from "./experience.module.css";

const nodes = [
  {
    name: "node-01",
    capacity: 64,
    usage: [37, 38, 38, 39, 40, 41, 43, 43, 44, 44, 44, 45, 45],
    drives: 8,
  },
  {
    name: "node-02",
    capacity: 64,
    usage: [51, 51, 52, 52, 53, 54, 54, 55, 55, 57, 58, 59, 60],
    drives: 8,
  },
  {
    name: "node-03",
    capacity: 64,
    usage: [32, 32, 33, 34, 34, 35, 36, 36, 37, 37, 37, 37, 38],
    drives: 7,
  },
];
const diskCount = 8;

export default function Operations() {
  const [index, setIndex] = useState(1);
  const node = nodes[index];
  const last = node.usage[node.usage.length - 1];
  const percentage = Math.round((last / node.capacity) * 100);
  const points = node.usage.map(
    (v, i) => (i * 480) / (node.usage.length - 1) + "," + (105 - (v / node.capacity) * 100),
  );
  const status = node.drives < diskCount ? t.degraded : percentage >= 90 ? t.pressure : t.normal;
  return (
    <div className={s.telemetry} data-example="ops">
      <div className={s.metricHead}>
        <span>{t.label}</span>
        <div className={s.switches} role="group" aria-label={t.select}>
          {nodes.map((n, i) => (
            <button key={n.name} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
              <code>{n.name}</code>
            </button>
          ))}
        </div>
      </div>
      <div className={s.plotHead}>
        <div>
          <small>{t.used}</small>
          <b className="type-numeral">
            {percentage}
            <em>%</em>
          </b>
        </div>
        <output>{status}</output>
      </div>
      <div
        className={s.plot}
        role="img"
        aria-label={t.history + " · " + node.usage[0] + " → " + last + " TiB"}
      >
        <div className={s.plotScale} aria-hidden="true">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>
        <svg viewBox="0 0 480 112" preserveAspectRatio="none" aria-hidden="true">
          <path className={s.plotGrid} d="M0 5H480 M0 55H480 M0 105H480" />
          <polygon className={s.plotArea} points={"0,105 " + points.join(" ") + " 480,105"} />
          <polyline className={s.plotLine} points={points.join(" ")} />
        </svg>
        <div>
          <span>06:00</span>
          <span>09:00</span>
          <span>12:00 UTC</span>
        </div>
      </div>
      <div className={s.metricFoot}>
        <span>
          {t.capacity}
          <b>
            {last} / {node.capacity} TiB
          </b>
        </span>
        <span>
          {t.drives}
          <b>
            {node.drives} / {diskCount}{" "}
            <i aria-hidden="true">
              {Array.from({ length: diskCount }, (_, i) => (
                <u data-up={i < node.drives} key={i} />
              ))}
            </i>
          </b>
        </span>
      </div>
    </div>
  );
}
