#!/usr/bin/env bash
# Build every character in specs.py, then compress into public/models/people/ (Meshopt + quantize + resample).
# Run from repo root: bash tools/crowd-gen/build-chars.sh <ybot.glb>
set -euo pipefail
YBOT=${1:?path to the Y-Bot animation GLB}; W=${WORK:-/tmp/crowd-gen}; mkdir -p "$W/out" public/models/people
python3 tools/crowd-gen/rig.py "$YBOT" "$W/base.blend" > "$W/rig.log" 2>&1
IDS=$(python3 -c "import sys; sys.path.insert(0,'tools/crowd-gen'); from specs import CHARS; print(' '.join(CHARS))")
printf '%s\n' $IDS | xargs -P "${JOBS:-4}" -I{} sh -c "python3 tools/crowd-gen/chars.py '$W/base.blend' '$W/out' {} > '$W/out/{}.log' 2>&1 && echo built {}"
for id in $IDS; do
  gltf-transform resample "$W/out/$id.glb" "$W/out/$id.r.glb" --tolerance 0.0001 > /dev/null
  gltf-transform meshopt "$W/out/$id.r.glb" "public/models/people/$id.glb" --level medium > /dev/null
done
ls -l public/models/people/*.glb | awk '{s+=$5; print $5, $9} END {print s, "total bytes"}'
