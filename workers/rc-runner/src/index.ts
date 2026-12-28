export { RcRunnerContainer } from "../../site/src/rc-runner-container.ts";

interface Env {
  RC_RUNNER: {
    getByName(name: string): {
      fetch(request: Request): Promise<Response>;
    };
  };
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    return env.RC_RUNNER.getByName("rc-console").fetch(request);
  },
};

export default worker;
