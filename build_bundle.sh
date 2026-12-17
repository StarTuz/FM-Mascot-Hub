#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path/to/mascot.glb> [bundle_name]"
  exit 1
fi

GLB_PATH="$(realpath "$1")"
DEFAULT_NAME="$(basename "$GLB_PATH" .glb | tr '[:upper:]' '[:lower:]')"
BUNDLE_NAME="${2:-$DEFAULT_NAME}"
BUNDLE_NAME="${BUNDLE_NAME%.bundle}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR/UnityMascotBuilder"
OUT_DIR="$SCRIPT_DIR/bundles"
LOG_FILE="$OUT_DIR/${BUNDLE_NAME}_unity_build.log"
UNITY_BIN="${UNITY_BIN:-$HOME/Unity/Hub/Editor/6000.0.51f1/Editor/Unity}"

if [[ ! -x "$UNITY_BIN" ]]; then
  echo "ERROR: Unity Editor not found at $UNITY_BIN"
  exit 1
fi

mkdir -p "$OUT_DIR"

# Arch/rolling Linux ships libxml2.so.16; Unity 6000.0.51f1 expects libxml2.so.2.
# Provide an isolated compat dir containing only libxml2.so.2 if not present in /usr/lib.
if ! ldconfig -p 2>/dev/null | grep -q "libxml2.so.2"; then
  COMPAT_LIB="$PROJECT_DIR/compat_lib"
  mkdir -p "$COMPAT_LIB"
  if [[ ! -e "$COMPAT_LIB/libxml2.so.2" ]]; then
    for cand in \
      /opt/android-sdk/ndk/*/toolchains/llvm/prebuilt/linux-x86_64/lib/libxml2.so.2; do
      if [[ -f "$cand" ]]; then
        ln -sf "$cand" "$COMPAT_LIB/libxml2.so.2"
        break
      fi
    done
  fi
  export LD_LIBRARY_PATH="$COMPAT_LIB:${LD_LIBRARY_PATH:-}"
fi

echo "=== Building ${BUNDLE_NAME}.bundle via Unity 6000.0.51f1 ==="
"$UNITY_BIN" \
  -batchmode \
  -nographics \
  -quit \
  -projectPath "$PROJECT_DIR" \
  -executeMethod FMMascotBundleBuilder.BuildFromCLI \
  -glbPath "$GLB_PATH" \
  -outDir "$OUT_DIR" \
  -bundleName "$BUNDLE_NAME" \
  -logFile "$LOG_FILE"

echo "=== Build log summary ==="
grep -E "\[FMMascotBuilder\]|error CS|Exception" "$LOG_FILE" || true

echo "=== Verifying ${OUT_DIR}/${BUNDLE_NAME}.bundle ==="
python3 "$SCRIPT_DIR/verify_bundle.py" "$OUT_DIR/${BUNDLE_NAME}.bundle"
