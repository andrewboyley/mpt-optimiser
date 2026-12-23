#!/usr/bin/env bash
# Installs the pinned lychee release after verifying its SHA-256 checksum.
set -euo pipefail

version=0.24.2
sha256=1f4e0ef7f6554a6ed33dd7ac144fb2e1bbed98598e7af973042fc5cd43951c9a
asset=lychee-x86_64-unknown-linux-gnu
dest=${LYCHEE_INSTALL_DIR:-$HOME/.local/bin}

if "$dest/lychee" --version 2>/dev/null | grep -qF "$version"; then
  exit 0
fi

if [ "$(uname -sm)" != "Linux x86_64" ]; then
  echo "Only Linux x86_64 is supported; install lychee ${version} from https://github.com/lycheeverse/lychee/releases" >&2
  exit 1
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/$asset.tar.gz" "https://github.com/lycheeverse/lychee/releases/download/lychee-v${version}/${asset}.tar.gz"
echo "${sha256}  $tmp/$asset.tar.gz" | sha256sum -c -
tar -xzf "$tmp/$asset.tar.gz" -C "$tmp"
mkdir -p "$dest"
install -m 755 "$tmp/$asset/lychee" "$dest/lychee"
"$dest/lychee" --version
