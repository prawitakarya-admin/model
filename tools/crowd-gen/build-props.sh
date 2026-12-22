#!/usr/bin/env bash
# Compile the 7 Sculta props (strict manifold) and compress to public/models/props/ (Meshopt + quantize).
# Run from repo root: bash tools/crowd-gen/build-props.sh
set -euo pipefail
OUT=public/models/props; TMP=$(mktemp -d); mkdir -p "$OUT"
for f in tools/crowd-gen/props/*.sculta; do
  n=$(basename "$f" .sculta)
  sculta eval --strict --scene --out "$TMP/$n.glb" "$f" > /dev/null
  gltf-transform meshopt "$TMP/$n.glb" "$OUT/$n.glb" --level medium > /dev/null
  echo "$n $(stat -c %s "$OUT/$n.glb") bytes"
done
