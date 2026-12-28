export const RC_API_PREFIX = "/api/rc";
export const DEFAULT_RC_RUNNER_URL = "https://rustfs-rc-runner.devmaster.workers.dev";

export interface RcConsoleEnv {
  RC_RUNNER_URL?: string;
}

const MAX_RC_BODY_BYTES = 16_384;
const BODY_TIMEOUT_MS = 5_000;
const MAX_RUNNER_REQUESTS = 16;

function json(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isRcApiPath(pathname: string): boolean {
  return pathname === RC_API_PREFIX || pathname.startsWith(`${RC_API_PREFIX}/`);
}

async function readBoundedBody(request: Request): Promise<Uint8Array<ArrayBuffer> | Response> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length > MAX_RC_BODY_BYTES) {
      return json(413, { ok: false, error: "Request body is too large." });
    }
  }

  if (!request.body) {
    return new Uint8Array();
  }

  const reader = request.body.getReader();
  const body = new Uint8Array(MAX_RC_BODY_BYTES);
  let total = 0;
  let expired = false;
  const deadline = setTimeout(() => {
    expired = true;
    void reader.cancel().catch(console.error);
  }, BODY_TIMEOUT_MS);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (expired) return json(408, { ok: false, error: "Request body timed out." });
      if (done) return body.subarray(0, total);
      if (total + value.byteLength > MAX_RC_BODY_BYTES) {
        void reader.cancel().catch(console.error);
        return json(413, { ok: false, error: "Request body is too large." });
      }
      body.set(value, total);
      total += value.byteLength;
    }
  } finally {
    clearTimeout(deadline);
    reader.releaseLock();
  }
}

export class RunnerRequests {
  private active = 0;

  async handle(request: Request, forward: (request: Request) => Promise<Response>): Promise<Response> {
    if (this.active >= MAX_RUNNER_REQUESTS) {
      return json(503, { ok: false, error: "The rc runner is busy. Try again later." });
    }
    this.active++;
    try {
      const url = new URL(request.url);
      const exec = url.pathname === "/exec" && request.method === "POST";
      const session = url.pathname === "/session" && request.method === "POST";
      const health = ["/health", "/version"].includes(url.pathname) && request.method === "GET";
      if (!exec && !session && !health) return json(404, { ok: false, error: "Not found" });

      const body = exec ? await readBoundedBody(request) : undefined;
      if (body instanceof Response) return body;
      // Rebuild the request so only a complete, fixed-length body reaches Python.
      url.protocol = "http:";
      url.host = "container";
      return await forward(new Request(url, {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body,
      }));
    } finally {
      this.active--;
    }
  }
}

function readJson(body: Uint8Array): Record<string, unknown> {
  const data = JSON.parse(new TextDecoder().decode(body));
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("JSON object required");
  }
  return data as Record<string, unknown>;
}

export async function handleRcConsoleRequest(
  request: Request,
  env: RcConsoleEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isRcApiPath(url.pathname)) {
    return null;
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  const runnerBase = (env.RC_RUNNER_URL || DEFAULT_RC_RUNNER_URL).replace(/\/+$/, "");
  const containerPath =
    url.pathname === `${RC_API_PREFIX}/session`
      ? "/session"
      : url.pathname === `${RC_API_PREFIX}/exec`
        ? "/exec"
        : url.pathname === `${RC_API_PREFIX}/version` || url.pathname === `${RC_API_PREFIX}/health`
          ? "/health"
          : null;

  if (!containerPath) {
    return json(404, { ok: false, error: "Not found" });
  }

  if (containerPath === "/health" && request.method !== "GET" && request.method !== "HEAD") {
    return json(405, { ok: false, error: "Method Not Allowed" });
  }
  if ((containerPath === "/session" || containerPath === "/exec") && request.method !== "POST") {
    return json(405, { ok: false, error: "Method Not Allowed" });
  }

  try {
    if (containerPath === "/exec") {
      const body = await readBoundedBody(request);
      if (body instanceof Response) return body;
      const payload = readJson(body);
      return await fetchImpl(`${runnerBase}${containerPath}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: payload.sessionId,
          command: payload.command,
        }),
      });
    }

    return await fetchImpl(`${runnerBase}${containerPath}`, {
      method: request.method === "HEAD" ? "GET" : request.method,
    });
  } catch (error) {
    console.error(JSON.stringify({
      event: "rc_console_runner_failed",
      error: error instanceof Error ? error.message : String(error),
    }));
    return json(502, {
      ok: false,
      error: "The rc console could not reach the command runner.",
    });
  }
}
