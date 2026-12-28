#!/bin/sh
set -eu

dest="${1:-/usr/local/bin/rc}"
tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

latest_url="$(curl -fsSLI -o /dev/null -w '%{url_effective}' https://github.com/rustfs/cli/releases/latest)"
tag="${latest_url##*/}"

case "$tag" in
  v[0-9]*.[0-9]*.[0-9]*) ;;
  *)
    echo "Could not resolve the latest rustfs/cli release tag from ${latest_url}" >&2
    exit 1
    ;;
esac

asset="rustfs-cli-linux-amd64-${tag}.tar.gz"
curl -fsSL -o "${tmpdir}/${asset}" "https://github.com/rustfs/cli/releases/download/${tag}/${asset}"
tar -xzf "${tmpdir}/${asset}" -C "$tmpdir" rc
install -m 0755 "${tmpdir}/rc" "$dest"
"$dest" --version
