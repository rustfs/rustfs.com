"use client";

import { Check, Fingerprint, X } from "lucide-react";
import { useState } from "react";
import { policy as t } from "./copy";
import s from "./experience.module.css";

const actions = ["GetObject", "PutObject", "DeleteObject"] as const;
const grant = "GetObject";

export default function Security() {
  const [action, setAction] = useState<(typeof actions)[number]>("GetObject");
  const allowed = action === grant;
  return (
    <div className={s.policy} data-example="security" role="group" aria-label={t.label}>
      <div className={s.policyIdentity}>
        <Fingerprint aria-hidden="true" />
        <div>
          <small>{t.identity}</small>
          <code>report-reader</code>
        </div>
      </div>
      <div className={s.policySheet}>
        <div>
          <small>{t.scope}</small>
          <pre>
            <span>Effect</span>
            {"   Allow\n"}
            <span>Action</span>
            {"   s3:" + grant + "\n"}
            <span>Resource</span>
            {" arn:aws:s3:::reports/*"}
          </pre>
        </div>
        <div className={s.stamp} data-allowed={allowed} aria-live="polite">
          {allowed ? <Check /> : <X />}
          <b>{allowed ? t.allow : t.deny}</b>
        </div>
      </div>
      <div className={s.policyRequest}>
        <small>{t.action}</small>
        <div className={s.switches} role="group" aria-label={t.action}>
          {actions.map((a) => (
            <button key={a} type="button" aria-pressed={action === a} onClick={() => setAction(a)}>
              <code>{a}</code>
            </button>
          ))}
        </div>
        <code>reports/annual.csv</code>
      </div>
      <output className={s.policyResult}>{allowed ? t.match : t.noMatch}</output>
    </div>
  );
}
