import { DurableObject } from "cloudflare:workers";

import { RunnerRequests, type RcConsoleEnv } from "./rc-console.ts";

export const RC_CONTAINER_PORT = 8080;
const CONTAINER_READY_ATTEMPTS = 50;
const CONTAINER_READY_DELAY_MS = 200;
const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000;

function json(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function waitForContainer(container: NonNullable<DurableObjectState["container"]>): Promise<void> {
  const port = container.getTcpPort(RC_CONTAINER_PORT);
  let lastError: unknown;

  for (let attempt = 0; attempt < CONTAINER_READY_ATTEMPTS; attempt += 1) {
    try {
      const response = await port.fetch("http://container/health");
      if (response.ok) {
        await response.body?.cancel();
        return;
      }
      lastError = new Error(`Health check returned ${response.status}`);
      await response.body?.cancel();
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, CONTAINER_READY_DELAY_MS));
  }

  throw lastError instanceof Error ? lastError : new Error("rc runner container did not become ready");
}

export class RcRunnerContainer extends DurableObject<RcConsoleEnv> {
  private starting: Promise<void> | undefined;
  private readonly requests = new RunnerRequests();

  async fetch(request: Request): Promise<Response> {
    return this.requests.handle(request, (forwarded) => this.forward(forwarded));
  }

  private async forward(request: Request): Promise<Response> {
    const container = this.ctx.container;
    if (!container) {
      return json(503, { ok: false, error: "rc runner container is not available" });
    }

    this.starting ??= this.startContainer(container).finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    return container.getTcpPort(RC_CONTAINER_PORT).fetch(request);
  }

  private async startContainer(container: NonNullable<DurableObjectState["container"]>): Promise<void> {
    if (!container.running) {
      container.start({ enableInternet: true });
    }
    if (container.setInactivityTimeout) {
      await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);
    }
    await waitForContainer(container);
  }
}
