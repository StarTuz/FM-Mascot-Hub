#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path/to/mascot.bundle> [output_preview.png]"
  exit 1
fi

BUNDLE_PATH="$(realpath "$1")"
BUNDLE_STEM="$(basename "$BUNDLE_PATH" .bundle)"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR/UnityMascotBuilder"
OUT_DIR="$SCRIPT_DIR/bundles"
OUT_PNG="${2:-$OUT_DIR/${BUNDLE_STEM}_unity_preview.png}"
LOG_FILE="$OUT_DIR/${BUNDLE_STEM}_unity_preview.log"
UNITY_BIN="${UNITY_BIN:-$HOME/Unity/Hub/Editor/6000.0.51f1/Editor/Unity}"

if [[ ! -x "$UNITY_BIN" ]]; then
  echo "ERROR: Unity Editor not found at $UNITY_BIN"
  exit 1
fi

mkdir -p "$OUT_DIR"

echo "=== 1. Binary Contract Check (Win64 / LZ4HC / DXBC / URP / 16 Rig Nodes) ==="
python3 "$SCRIPT_DIR/verify_bundle.py" "$BUNDLE_PATH"

# Provide isolated libxml2.so.2 compat dir on Arch/rolling Linux if needed
if ! ldconfig -p 2>/dev/null | grep -q "libxml2.so.2"; then
  COMPAT_LIB="$PROJECT_DIR/compat_lib"
  mkdir -p "$COMPAT_LIB"
  if [[ ! -e "$COMPAT_LIB/libxml2.so.2" ]]; then
    for cand in /opt/android-sdk/ndk/*/toolchains/llvm/prebuilt/linux-x86_64/lib/libxml2.so.2; do
      if [[ -f "$cand" ]]; then
        ln -sf "$cand" "$COMPAT_LIB/libxml2.so.2"
        break
      fi
    done
  fi
  export LD_LIBRARY_PATH="$COMPAT_LIB:${LD_LIBRARY_PATH:-}"
fi

echo "=== 2. Unity 6000.0.51f1 AssetBundle.LoadFromFile() + 4-Angle URP Render ==="
# Run without -nographics so Unity renders actual GPU/URP pixels into RenderTexture
RUN_PREFIX=()
if [[ -z "${DISPLAY:-}" ]]; then
  if command -v xvfb-run >/dev/null 2>&1; then
    RUN_PREFIX=(xvfb-run -a -s "-screen 0 1280x720x24")
  fi
fi

"${RUN_PREFIX[@]}" "$UNITY_BIN" \
  -batchmode \
  -quit \
  -projectPath "$PROJECT_DIR" \
  -executeMethod FMMascotBundlePreviewer.PreviewFromCLI \
  -bundlePath "$BUNDLE_PATH" \
  -outPng "$OUT_PNG" \
  -logFile "$LOG_FILE"

echo "=== Preview Audit Log ==="
grep -E "\[FMMascotPreview\]|error CS|Exception" "$LOG_FILE" || true
echo "Preview PNG: $OUT_PNG"
