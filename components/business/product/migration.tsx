"use client";

import { Check, FileText, HardDriveDownload, Minus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { manifest as t } from "./copy";
import s from "./experience.module.css";

const objects = [
  "reports/annual.csv",
  "models/weights.bin",
  "events/batch.parquet",
  "images/cover.webp",
];
const initial = [objects[2]];

export default function Migration() {
  const [local, setLocal] = useState(initial);
  const [selected, setSelected] = useState(objects[0]);
  const [status, setStatus] = useState<"start" | "fetched" | "hit">("start");
  function read() {
    if (local.includes(selected)) {
      setStatus("hit");
      return;
    }
    setLocal([...local, selected]);
    setStatus("fetched");
  }
  function reset() {
    setLocal(initial);
    setSelected(objects[0]);
    setStatus("start");
  }
  return (
    <div className={s.manifest} data-example="data" role="group" aria-label={t.label}>
      <div className={s.manifestHead}>
        <HardDriveDownload aria-hidden="true" />
        <b>{t.objects}</b>
        <button type="button" onClick={reset} aria-label={t.reset} title={t.reset}>
          <RotateCcw />
        </button>
      </div>
      <div>
        <div className={s.manifestColumns}>
          <span>datasets/</span>
          <span>{t.source}</span>
          <span>{t.local}</span>
        </div>
        {objects.map((key) => (
          <button
            type="button"
            key={key}
            className={s.objectRow}
            aria-pressed={selected === key}
            aria-label={key + " · " + (local.includes(key) ? t.available : t.missing)}
            onClick={() => {
              setSelected(key);
              setStatus("start");
            }}
          >
            <span>
              <FileText />
              {key}
            </span>
            <Check />
            {local.includes(key) ? <Check className={s.localMark} /> : <Minus />}
          </button>
        ))}
      </div>
      <div className={s.localMap} aria-hidden="true">
        {objects.map((k) => (
          <i key={k} data-stored={local.includes(k)} />
        ))}
      </div>
      <div className={s.readAction}>
        <span>
          <b>
            {local.length} / {objects.length}
          </b>{" "}
          {t.localCount}
        </span>
        <button type="button" onClick={read}>
          {status === "start" ? t.open : t.again}
          <HardDriveDownload />
        </button>
      </div>
      <output className={s.manifestStatus}>{t[status]}</output>
    </div>
  );
}
