// The client tabs and the static Markdown export must show the same examples.
export const dockerTrial = [
  'test -n "$RUSTFS_ACCESS_KEY" && test -n "$RUSTFS_SECRET_KEY" &&',
  'export RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY &&',
  'docker volume create rustfs-data &&',
  'docker run -d --name rustfs -e RUSTFS_ACCESS_KEY -e RUSTFS_SECRET_KEY -e RUSTFS_CONSOLE_ENABLE=true -p 127.0.0.1:9000:9000 -p 127.0.0.1:9001:9001 -v rustfs-data:/data rustfs/rustfs:latest /data &&',
  'docker logs --tail 50 rustfs',
];

export const helmTrial = [
  'helm repo add rustfs https://charts.rustfs.com',
  'helm repo update',
  'helm install rustfs rustfs/rustfs --namespace rustfs --create-namespace',
];
