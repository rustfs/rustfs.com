const destinations: Record<string, string> = {
  "#distributed-deployment": "/product/data-resilience/#erasure-coding",
  "#ec-configuration": "/product/data-resilience/#erasure-coding",
  "#elastic-scaling": "/product/pool-expansion/",
  "#node-healing": "/product/data-resilience/#self-healing",
};

export function legacyHighAvailabilityDestination(hash: string): string | undefined {
  return Object.hasOwn(destinations, hash) ? destinations[hash] : undefined;
}
