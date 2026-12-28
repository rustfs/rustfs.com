export const RC_API_PREFIX = "/api/rc";
export const DEFAULT_RC_RUNNER_URL = "https://rustfs-rc-runner.devmaster.workers.dev";

export interface RcConsoleEnv {
  RC_RUNNER_URL?: string;
}

const MAX_RC_BODY_BYTES = 16_384;

class PayloadTooLarge extends Error {}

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

async function readBoundedBody(request: Request): Promise<Uint8Array> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length > MAX_RC_BODY_BYTES) {
      throw new PayloadTooLarge();
    }
  }

  if (!request.body) {
    return new Uint8Array();
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > MAX_RC_BODY_BYTES) {
      await reader.cancel();
      throw new PayloadTooLarge();
    }
    chunks.push(value);
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await readBoundedBody(request);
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
      const payload = await readJson(request);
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
    if (error instanceof PayloadTooLarge) {
      return json(413, { ok: false, error: "Request body is too large." });
    }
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
