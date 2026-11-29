"use client";

import { Power, RotateCcw } from "lucide-react";
import { useState } from "react";
import {
  DATA,
  DRIVES,
  LABELS,
  encodeStripe,
  finishOperation,
  startOperation,
} from "../shard-sculpture/workload";
import { labels, quorum as t } from "./copy";
import s from "./experience.module.css";

const stripe = encodeStripe(0);
function hex(byte: number) {
  return byte.toString(16).padStart(2, "0").toUpperCase();
}

export default function Availability() {
  const [offline, setOffline] = useState<number[]>([2]);
  const count = DRIVES - offline.length;
  const surviving = stripe.map((byte, index) => (offline.includes(index) ? null : byte));
  const decoded =
    count >= DATA
      ? surviving.slice(0, DATA).map((byte, index) => {
          if (byte !== null) return hex(byte);
          const healed = finishOperation(startOperation("HEAL", 0, surviving, index));
          return hex(healed[index]!);
        })
      : null;
  function toggle(drive: number) {
    setOffline((prev) => (prev.includes(drive) ? prev.filter((n) => n !== drive) : [...prev, drive]));
  }
  return (
    <div className={s.rack} data-example="scale">
      <div className={s.rackReadout}>
        <div>
          <span>{t.stripe}</span>
          <b className="type-numeral">
            {count}
            <em> / {DRIVES}</em>
          </b>
          <small>{t.surviving}</small>
        </div>
        <output data-readable={count >= DATA}>{count >= DATA ? t.read : t.lost}</output>
      </div>
      <div className={s.blades} role="group" aria-label={t.toggle}>
        {LABELS.map((label, i) => {
          const online = !offline.includes(i);
          return (
            <button
              className={s.blade}
              data-parity={i >= DATA}
              data-online={online}
              key={label}
              type="button"
              aria-pressed={online}
              aria-label={t.toggle + " " + label + " · " + (online ? labels.online : labels.offline)}
              onClick={() => toggle(i)}
            >
              <span className={s.bladeBody}>
                <i className={s.vent} />
                <strong>{label}</strong>
                <code>{online ? hex(stripe[i]!) : "——"}</code>
                <Power className={s.power} />
              </span>
              <small>{online ? labels.online : labels.offline}</small>
            </button>
          );
        })}
      </div>
      <div className={s.rackFoot}>
        <div className={s.decode}>
          <span>{t.threshold}</span>
          <div>
            {t.decoded}
            <code>{decoded?.join(" ") ?? "—"}</code>
          </div>
        </div>
        <button type="button" onClick={() => setOffline([])} disabled={!offline.length}>
          <RotateCcw />
          {labels.restore}
        </button>
      </div>
    </div>
  );
}
