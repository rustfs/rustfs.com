"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

interface SessionResponse {
  ok: boolean;
  sessionId?: string;
  version?: string;
  endpoint?: string;
  alias?: string;
  error?: string;
}

interface ExecResponse {
  ok: boolean;
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  error?: string;
  version?: string;
}

interface ConsoleLine {
  kind: "input" | "stdout" | "stderr" | "meta";
  text: string;
}

const PROMPT = "rustfs@rc-console:~$";

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

export default function RcConsole() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [version, setVersion] = useState("rc");
  const [lines, setLines] = useState<ConsoleLine[]>([
    { kind: "meta", text: "Starting the latest rc client against https://play.rustfs.com ..." },
  ]);
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function startSession() {
      try {
        const response = await fetch("/api/rc/session", { method: "POST" });
        const payload = await readJson<SessionResponse>(response);
        if (cancelled) return;
        if (!response.ok || !payload.ok || !payload.sessionId) {
          setLines([
            {
              kind: "stderr",
              text: payload.error || "The rc console could not start a session.",
            },
          ]);
          setBusy(false);
          return;
        }

        const nextVersion = payload.version || "rc";
        setSessionId(payload.sessionId);
        setVersion(nextVersion);
        setLines([
          { kind: "meta", text: `${nextVersion}` },
          { kind: "meta", text: `Alias ${payload.alias || "rustfs"} -> ${payload.endpoint || "https://play.rustfs.com"}` },
          { kind: "meta", text: "Shared public demo. Buckets and objects reset daily at 00:00 UTC. Do not upload confidential data." },
          { kind: "meta", text: "Do not delete other people's buckets. Only operate on objects or buckets you created yourself." },
          { kind: "meta", text: "Type rc --help, rc ls rustfs, or help." },
        ]);
      } catch {
        if (!cancelled) {
          setLines([{ kind: "stderr", text: "The rc console could not reach the command runner." }]);
        }
      } finally {
        if (!cancelled) {
          setBusy(false);
          inputRef.current?.focus();
        }
      }
    }

    void startSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, busy]);

  useEffect(() => {
    if (!busy) {
      inputRef.current?.focus();
    }
  }, [busy, lines]);

  async function runCommand(raw: string) {
    const next = raw.trim();
    setLines((current) => [...current, { kind: "input", text: `${PROMPT} ${raw}` }]);
    setCommand("");
    setHistoryIndex(null);

    if (!next) {
      return;
    }

    setHistory((current) => [...current.filter((item) => item !== next), next]);

    if (next === "clear") {
      setLines([]);
      return;
    }

    if (next === "help") {
      setLines((current) => [
        ...current,
        { kind: "stdout", text: "rc --help" },
        { kind: "stdout", text: "rc --version" },
        { kind: "stdout", text: "rc ls rustfs" },
        { kind: "stdout", text: "rc ping rustfs" },
        { kind: "stdout", text: "rc admin info cluster rustfs" },
        { kind: "stdout", text: "clear" },
      ]);
      return;
    }

    if (!sessionId) {
      setLines((current) => [
        ...current,
        { kind: "stderr", text: "No active rc session. Reload the page to start again." },
      ]);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/rc/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, command: next }),
      });
      const payload = await readJson<ExecResponse>(response);
      const nextLines: ConsoleLine[] = [];
      if (payload.stdout) {
        nextLines.push({ kind: "stdout", text: payload.stdout.replace(/\n$/, "") });
      }
      if (payload.stderr) {
        nextLines.push({ kind: "stderr", text: payload.stderr.replace(/\n$/, "") });
      }
      if (payload.error) {
        nextLines.push({ kind: "stderr", text: payload.error });
      }
      if (!payload.stdout && !payload.stderr && !payload.error) {
        if (!response.ok || payload.ok === false) {
          nextLines.push({
            kind: "stderr",
            text: `rc exited with code ${payload.exitCode ?? response.status}`,
          });
        }
      } else if (typeof payload.exitCode === "number" && payload.exitCode !== 0) {
        nextLines.push({ kind: "meta", text: `exit ${payload.exitCode}` });
      }
      setLines((current) => [...current, ...nextLines]);
      if (payload.version) {
        setVersion(payload.version);
      }
    } catch {
      setLines((current) => [
        ...current,
        { kind: "stderr", text: "The rc console could not reach the command runner." },
      ]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    void runCommand(command);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (history.length === 0) return;
      const nextIndex = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIndex);
      setCommand(history[nextIndex] ?? "");
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndex === null) return;
      const nextIndex = historyIndex + 1;
      if (nextIndex >= history.length) {
        setHistoryIndex(null);
        setCommand("");
        return;
      }
      setHistoryIndex(nextIndex);
      setCommand(history[nextIndex] ?? "");
    }
    if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      setLines([]);
    }
  }

  return (
    <section className="relative z-10 py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">RustFS client CLI</p>
            <h1 className="mt-2 type-headline-md text-foreground">Try rc</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              This console runs {version} against the public demo at https://play.rustfs.com.
              The rustfs alias is already configured.
            </p>
          </div>
          <Link
            href="/product/cluster-operations/#rustfs-client-cli"
            className="inline-flex h-10 items-center border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Back to Cluster Operations
          </Link>
        </div>

        <div
          className="border border-[#1A2030] bg-[#0B0E14] text-[#F4F6FA]"
          onClick={() => inputRef.current?.focus()}
        >
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            <span className="size-3 shrink-0 bg-[#FF5F57] [border-radius:9999px]" aria-hidden="true" />
            <span className="size-3 shrink-0 bg-[#FEBC2E] [border-radius:9999px]" aria-hidden="true" />
            <span className="size-3 shrink-0 bg-[#28C840] [border-radius:9999px]" aria-hidden="true" />
            <span className="ml-3 font-mono text-xs text-[#8B93A7]">{version} · play.rustfs.com</span>
          </div>
          <div ref={scrollRef} className="max-h-[32rem] min-h-[24rem] overflow-auto px-5 py-5 font-mono text-[13px] leading-7">
            <div role="log" aria-live="polite" aria-relevant="additions" aria-label="rc command output">
              {lines.map((line, index) => (
                <pre
                  key={`${index}-${line.kind}`}
                  className={
                    line.kind === "stderr"
                      ? "whitespace-pre-wrap text-[#FF8A80]"
                      : line.kind === "meta"
                        ? "whitespace-pre-wrap text-[#8B93A7]"
                        : "whitespace-pre-wrap text-[#F4F6FA]"
                  }
                >
                  {line.text}
                </pre>
              ))}
            </div>
            <form onSubmit={onSubmit} className="mt-1 flex items-center gap-2">
              <label className="sr-only" htmlFor="rc-console-input">
                rc command
              </label>
              <span className="shrink-0 text-[#7EB6FF]">{PROMPT}</span>
              <input
                id="rc-console-input"
                ref={inputRef}
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                onKeyDown={onKeyDown}
                readOnly={busy}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-[#F4F6FA] outline-none"
              />
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
