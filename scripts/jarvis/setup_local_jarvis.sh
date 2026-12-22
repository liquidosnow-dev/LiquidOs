#!/usr/bin/env bash
set -euo pipefail

# Zero-cost local setup for the Jarvis / Brutal Truth Engine stack
# (Ollama + abliterated Qwen3 8B + optional Whisper STT + local TTS).
# Runs strictly against local loopback (127.0.0.1:11434) with $0.00 API cost.

JARVIS_MODEL="${JARVIS_MODEL:-huihui_ai/qwen3-abliterated:8b}"
OLLAMA_HOST_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434}"

case "$OLLAMA_HOST_URL" in
  http://127.0.0.1*|http://localhost*|http://\[::1\]*|https://127.0.0.1*|https://localhost*)
    ;;
  *)
    echo "[ERROR] Refusing non-loopback OLLAMA_BASE_URL: $OLLAMA_HOST_URL" >&2
    exit 1
    ;;
esac

echo "=== [1/5] Checking Ollama runtime ==="
if ! command -v ollama >/dev/null 2>&1; then
  echo "Ollama is not installed."
  echo "Install it from: https://ollama.com/download"
  echo "  macOS/Linux: curl -fsSL https://ollama.com/install.sh | sh"
  exit 1
fi
echo "[OK] ollama found at $(command -v ollama)"

echo "=== [2/5] Checking local Ollama server ($OLLAMA_HOST_URL) ==="
if ! curl -fsS --max-time 2 "${OLLAMA_HOST_URL%/}/api/tags" >/dev/null 2>&1; then
  echo "Ollama server is not reachable yet. Start it in another terminal:"
  echo "  ollama serve"
  echo "Then re-run this script."
  exit 1
fi
echo "[OK] Ollama loopback server reachable."

echo "=== [3/5] Pulling local model: $JARVIS_MODEL ==="
ollama pull "$JARVIS_MODEL"

echo "=== [4/5] Checking local voice tools (Whisper STT & local TTS) ==="
if command -v python3 >/dev/null 2>&1; then
  if python3 -c "import faster_whisper" >/dev/null 2>&1; then
    echo "[OK] faster-whisper Python module installed."
  elif command -v whisper >/dev/null 2>&1; then
    echo "[OK] whisper CLI installed."
  else
    echo "[INFO] Optional offline STT: pip install faster-whisper"
  fi
fi

if command -v piper >/dev/null 2>&1; then
  echo "[OK] piper local TTS installed."
elif command -v espeak-ng >/dev/null 2>&1; then
  echo "[OK] espeak-ng local TTS installed."
elif [[ "$(uname -s)" == "Darwin" ]] && command -v say >/dev/null 2>&1; then
  echo "[OK] macOS 'say' local TTS available."
else
  echo "[INFO] Optional offline TTS: install 'piper' or 'espeak-ng' (Linux) or use browser speechSynthesis."
fi

echo "=== [5/5] Verifying end-to-end local readiness ==="
if command -v python3 >/dev/null 2>&1 && [[ -f "scripts/jarvis/jarvis_voice_loop.py" ]]; then
  python3 scripts/jarvis/jarvis_voice_loop.py --model "$JARVIS_MODEL" --endpoint "$OLLAMA_HOST_URL" --check
fi

echo ""
echo "Ready! Example zero-cost commands:"
echo "  python3 scripts/jarvis/jarvis_voice_loop.py --mode general --text \"Critique my SaaS positioning\" --speak"
echo "  python3 scripts/jarvis/jarvis_voice_loop.py --mode website_roast --url https://example.com --speak"
echo "  python3 scripts/jarvis/jarvis_voice_loop.py --mode copywriting --audio voice_note.wav --speak"
