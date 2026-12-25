const legacyDestinations: Record<string, string> = {
  "#on-demand-migration": "/product/object-storage-migration/#on-demand-migration",
  "#kv-bucket": "/product/rdma/#kv-bucket",
};

export function legacyDataManagementDestination(hash: string): string | undefined {
  return Object.hasOwn(legacyDestinations, hash) ? legacyDestinations[hash] : undefined;
}
