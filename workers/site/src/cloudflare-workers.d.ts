declare module "cloudflare:workers" {
  export class DurableObject<Env = unknown> {
    constructor(ctx: DurableObjectState, env: Env);
    ctx: DurableObjectState;
    env: Env;
  }
}

interface DurableObjectId {
  toString(): string;
}

interface ContainerTcpPort {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface ContainerHandle {
  running: boolean;
  start(options?: Record<string, unknown>): void;
  getTcpPort(port: number): ContainerTcpPort;
  setInactivityTimeout?(durationMs: number): Promise<void> | void;
  monitor(): Promise<void>;
}

interface DurableObjectState {
  id: DurableObjectId;
  container?: ContainerHandle;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
  waitUntil(promise: Promise<unknown>): void;
}
