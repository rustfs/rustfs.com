"use client";

import { Check, CornerDownLeft } from "lucide-react";
import { useState } from "react";
import { replica as t } from "./copy";
import s from "./experience.module.css";

const keys = ["logs/events.jsonl", "tmp/events.jsonl"] as const;
const prefix = "logs/";

export default function Replication() {
  const [key, setKey] = useState<string>(keys[0]);
  const matches = key.startsWith(prefix);
  return (
    <div className={s.atlas} data-example="replication">
      <div className={s.atlasHead}>
        <span>{t.rule}</span>
        <code>{prefix}*</code>
      </div>
      <div className={s.map} data-match={matches}>
        <div aria-hidden="true" className={s.land} />
        <svg viewBox="0 0 720 290" aria-hidden="true" className={s.routes}>
          <path className={s.guideLine} d="M190 101V38H420V70" />
          {matches && <path className={s.routeLine} d="M190 101V38H420V70" pathLength="1" />}
          {matches && <path className={s.arrowhead} d="m305 33 8 5 -8 5z" />}
          <rect x="179" y="90" width="22" height="22" className={s.mapHalo} />
          <rect x="185.5" y="96.5" width="9" height="9" className={s.mapPin} />
          <rect x="409" y="59" width="22" height="22" className={s.mapHalo} />
          <rect x="415.5" y="65.5" width="9" height="9" className={matches ? s.mapPin : s.inactivePin} />
        </svg>
        <span className={s.origin}>
          <small>{t.primary}</small>
          {t.west}
        </span>
        <span className={s.destination}>
          <small>{t.target}</small>
          {t.east}
        </span>
      </div>
      <div className={s.mapFoot}>
        <div role="group" aria-label={t.select} className={s.switches}>
          {keys.map((k) => (
            <button type="button" aria-pressed={key === k} key={k} onClick={() => setKey(k)}>
              <code>{k}</code>
            </button>
          ))}
        </div>
        <output>
          {matches ? <Check /> : <CornerDownLeft />}
          {matches ? t.match : t.skip}
        </output>
      </div>
      <div className={s.atlasLegend}>
        <i aria-hidden="true" />
        {t.version}
      </div>
    </div>
  );
}
