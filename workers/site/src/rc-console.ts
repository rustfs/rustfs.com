export const RC_API_PREFIX = "/api/rc";

export interface RcRunnerBinding {
  getByName(name: string): {
    fetch(request: Request): Promise<Response>;
  };
}

export interface RcConsoleEnv {
  RC_RUNNER?: RcRunnerBinding;
}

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

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const data = await request.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("JSON object required");
  }
  return data as Record<string, unknown>;
}

export async function handleRcConsoleRequest(
  request: Request,
  env: RcConsoleEnv,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isRcApiPath(url.pathname)) {
    return null;
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (!env.RC_RUNNER) {
    return json(503, {
      ok: false,
      error: "The rc console runner is not configured on this deployment.",
    });
  }

  const runner = env.RC_RUNNER.getByName("rc-console");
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
      return runner.fetch(
        new Request(`https://rc-runner${containerPath}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: payload.sessionId,
            command: payload.command,
          }),
        }),
      );
    }

    return runner.fetch(
      new Request(`https://rc-runner${containerPath}`, {
        method: request.method === "HEAD" ? "GET" : request.method,
      }),
    );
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
