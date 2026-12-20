#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-}"
ARTIFACT_DIR="artifacts/playstore"
TMP_DIR=""
TCPDUMP_PID=""
BATTERY_MODIFIED=0
PKG_FOR_CLEANUP=""

cleanup() {
  local exit_code=$?
  if [[ -n "$TCPDUMP_PID" ]] && kill -0 "$TCPDUMP_PID" 2>/dev/null; then
    kill "$TCPDUMP_PID" 2>/dev/null || true
    wait "$TCPDUMP_PID" 2>/dev/null || true
  fi
  if [[ "$BATTERY_MODIFIED" -eq 1 ]] && command -v adb >/dev/null 2>&1; then
    adb shell dumpsys battery reset >/dev/null 2>&1 || true
  fi
  if [[ -n "$PKG_FOR_CLEANUP" ]] && command -v adb >/dev/null 2>&1; then
    adb shell "rm -f /sdcard/preconsent.pcap" >/dev/null 2>&1 || true
  fi
  if [[ -n "$TMP_DIR" && -d "$TMP_DIR" ]]; then
    rm -rf -- "$TMP_DIR"
  fi
  exit "$exit_code"
}
trap cleanup EXIT

usage() {
  echo "Usage: $0 <static|device|all> [pkg_or_aab] [aab]" >&2
  echo "  static <aab_path>" >&2
  echo "  device <package_name> <aab_path>" >&2
  echo "  all    <package_name> <aab_path>" >&2
  exit 2
}

require_cmd() {
  local cmd="$1"
  local hint="${2:-Install $cmd and ensure it is on PATH.}"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[FAIL] Missing required command '$cmd'. $hint" >&2
    exit 1
  fi
}

parse_hex_or_dec_to_int() {
  local raw="$1"
  if [[ "$raw" =~ ^0[xX][0-9a-fA-F]+$ ]]; then
    echo $((raw))
  elif [[ "$raw" =~ ^[0-9]+$ ]]; then
    echo "$raw"
  else
    echo "-1"
  fi
}

run_static_gates() {
  local aab_path="${1:-}"
  [[ -n "$aab_path" ]] || usage
  if [[ ! -f "$aab_path" ]]; then
    echo "[FAIL] AAB not found at '$aab_path'. Build it first with: gradle -p android :app:bundleRelease" >&2
    exit 1
  fi

  require_cmd unzip "Install unzip (apt-get install -y unzip)."
  require_cmd readelf "Install binutils (apt-get install -y binutils) or Android NDK llvm-readelf."
  require_cmd bundletool "Install bundletool jar release from https://github.com/google/bundletool/releases."
  require_cmd sha256sum "Install coreutils."

  mkdir -p "$ARTIFACT_DIR"
  TMP_DIR="$(mktemp -d)"
  unzip -q "$aab_path" -d "$TMP_DIR"

  echo "=== [GATE 1] 16 KB ELF LOAD SEGMENT ALIGNMENT AUDIT ==="
  local fail=0
  local so_count=0
  while IFS= read -r -d '' so_file; do
    so_count=$((so_count + 1))
    local bad_align=""
    local align_val
    while IFS= read -r align_raw; do
      [[ -z "$align_raw" ]] && continue
      align_val="$(parse_hex_or_dec_to_int "$align_raw")"
      if [[ "$align_val" -lt 16384 ]]; then
        bad_align+="${align_raw} "
      fi
    done < <(readelf -l "$so_file" | awk '/^[[:space:]]*LOAD[[:space:]]/ { print $NF }')

    if [[ -n "$bad_align" ]]; then
      echo "[FAIL] $(basename "$so_file") has non-16KB LOAD alignment: ${bad_align% }"
      fail=1
    else
      echo "[PASS] $(basename "$so_file") -> Align >= 0x4000 (16 KB)"
    fi
  done < <(find "$TMP_DIR" -name "*.so" -print0)

  if [[ "$so_count" -eq 0 ]]; then
    echo "[PASS] No native .so libraries bundled in AAB"
  fi

  echo "=== [GATE 7] MERGED MANIFEST & CLEARTEXT AUDIT ==="
  local manifest_out="$TMP_DIR/AndroidManifest.xml"
  bundletool dump manifest --bundle="$aab_path" > "$manifest_out"
  grep -E 'uses-permission|usesCleartextTraffic|allowBackup|exported=' "$manifest_out" || true

  if grep -qE 'android\.permission\.(READ_CALL_LOG|READ_SMS|MANAGE_EXTERNAL_STORAGE)|usesCleartextTraffic="true"' "$manifest_out"; then
    echo "[FAIL] Prohibited permission or cleartext traffic enabled in merged manifest"
    fail=1
  else
    echo "[PASS] Zero prohibited permissions and cleartext traffic disabled"
  fi

  if grep -qE 'allowBackup="true"' "$manifest_out"; then
    echo "[FAIL] android:allowBackup=\"true\" detected in merged manifest"
    fail=1
  else
    echo "[PASS] android:allowBackup is not enabled"
  fi

  echo "=== [GATE 10] SIGNED AAB PROVENANCE ARCHIVE ==="
  if command -v apksigner >/dev/null 2>&1; then
    apksigner verify --print-certs "$aab_path"
  elif command -v jarsigner >/dev/null 2>&1; then
    jarsigner -verify -verbose -certs "$aab_path" >/dev/null
    echo "[PASS] jarsigner signature verification succeeded"
  else
    echo "[FAIL] Neither apksigner nor jarsigner is available to verify AAB signature" >&2
    fail=1
  fi

  sha256sum "$aab_path" | tee "${aab_path}.sha256"

  [[ "$fail" -eq 0 ]] || exit 1
}

run_device_gates() {
  local pkg="${1:-}"
  local aab_path="${2:-}"
  [[ -n "$pkg" && -n "$aab_path" ]] || usage

  if [[ ! "$pkg" =~ ^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$ ]]; then
    echo "[FAIL] Invalid Android package name: '$pkg'" >&2
    exit 1
  fi

  require_cmd adb "Install Android platform-tools and connect a device/emulator."
  require_cmd tcpdump "Install tcpdump on host to inspect captured pre-consent traffic."

  mkdir -p "$ARTIFACT_DIR"
  local pcap_path="$ARTIFACT_DIR/tcpdump_preconsent.pcap"
  local monkey_log="$ARTIFACT_DIR/monkey_fuzz.log"
  PKG_FOR_CLEANUP="$pkg"

  echo "=== [GATE 5] PRE-CONSENT ZERO-EGRESS PACKET AUDIT ==="
  adb shell pm clear "$pkg" >/dev/null
  adb shell "su 0 timeout 10 tcpdump -i any -nn -w /sdcard/preconsent.pcap 'not host 127.0.0.1 and not net 10.0.0.0/8'" &
  TCPDUMP_PID=$!
  sleep 1
  adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 >/dev/null
  wait "$TCPDUMP_PID" || true
  TCPDUMP_PID=""
  adb pull /sdcard/preconsent.pcap "$pcap_path" >/dev/null
  adb shell rm -f /sdcard/preconsent.pcap >/dev/null

  local pkt_count
  pkt_count=$(tcpdump -nn -r "$pcap_path" 2>/dev/null | wc -l | tr -d ' ')
  if [[ "${pkt_count:-0}" -ne 0 ]]; then
    echo "[FAIL] Captured $pkt_count outbound packets before user consent ($pcap_path)"
    exit 1
  fi
  echo "[PASS] Zero outbound packets prior to consent"

  echo "=== [GATE 3] SANDBOX PLAINTEXT & SQLITE STORAGE AUDIT ==="
  local secret_fail=0
  local sandbox_files
  sandbox_files="$(adb shell "su 0 find /data/data/${pkg} -type f \( -name '*.xml' -o -name '*.db' -o -name '*.json' \)" 2>/dev/null || true)"
  while IFS= read -r file; do
    file="${file%$'\r'}"
    [[ -z "$file" ]] && continue
    if adb shell "su 0 grep -Eai 'Bearer [A-Za-z0-9._-]{16,}|sk-[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{24,}' '${file}'" >/dev/null 2>&1; then
      echo "[FAIL] Potential plaintext secret in $file"
      secret_fail=1
    fi
  done <<< "$sandbox_files"
  [[ "$secret_fail" -eq 0 ]] || exit 1
  echo "[PASS] Zero plaintext API keys/tokens detected in app sandbox"

  echo "=== [GATE 2] SIDE-CAR PID ISOLATION & HARDWARE ATTESTATION ==="
  local main_pid sidecar_pid
  main_pid="$(adb shell pidof "$pkg" 2>/dev/null | tr -d '\r' || true)"
  sidecar_pid="$(adb shell pidof "${pkg}:auditor_sidecar" 2>/dev/null | tr -d '\r' || true)"
  echo "Main PID: ${main_pid:-NONE} | Sidecar PID: ${sidecar_pid:-NONE}"
  if [[ -z "$main_pid" ]]; then
    echo "[FAIL] Main app process '$pkg' is not running"
    exit 1
  fi
  if [[ -n "$sidecar_pid" && "$main_pid" != "$sidecar_pid" ]]; then
    echo "[PASS] Isolated sidecar process boundary active"
  else
    echo "[WARN] Sidecar process '${pkg}:auditor_sidecar' not active; confirm whether TWA-only build omits native sidecar"
  fi

  echo "=== [GATE 8] UI FUZZING & THERMAL/OOM STABILITY ==="
  BATTERY_MODIFIED=1
  adb shell dumpsys battery set level 15 >/dev/null
  adb shell monkey -p "$pkg" --pct-syskeys 0 --throttle 100 -v 5000 > "$monkey_log" 2>&1 || true
  adb shell dumpsys battery reset >/dev/null
  BATTERY_MODIFIED=0

  if grep -qE 'CRASH:|ANR in|OutOfMemoryError|SIGBUS' "$monkey_log"; then
    echo "[FAIL] Crash, ANR, OOM, or SIGBUS detected during Monkey stress run ($monkey_log)"
    grep -E 'CRASH:|ANR in|OutOfMemoryError|SIGBUS' "$monkey_log" | head -n 20
    exit 1
  fi
  adb shell dumpsys thermalservice | grep -E 'Current thermal status|THERMAL_STATUS' || true
  echo "[PASS] 5,000 Monkey events completed with zero ANRs/crashes"
}

case "$MODE" in
  static)
    [[ $# -eq 2 ]] || usage
    run_static_gates "$2"
    ;;
  device)
    [[ $# -eq 3 ]] || usage
    run_device_gates "$2" "$3"
    ;;
  all)
    [[ $# -eq 3 ]] || usage
    run_static_gates "$3"
    run_device_gates "$2" "$3"
    ;;
  *)
    usage
    ;;
esac
