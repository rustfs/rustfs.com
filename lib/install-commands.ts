// The client tabs and the static Markdown export must show the same examples.
export const dockerTrial = [
  'docker volume create rustfs-data',
  'docker run -d --name rustfs -p 127.0.0.1:9000:9000 -p 127.0.0.1:9001:9001 -v rustfs-data:/data rustfs/rustfs:latest /data',
  'docker logs --tail 50 rustfs',
];

export const helmTrial = [
  'helm repo add rustfs https://charts.rustfs.com',
  'helm repo update',
  'helm install rustfs rustfs/rustfs --namespace rustfs --create-namespace',
];
