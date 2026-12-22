#!/usr/bin/env python3
"""
Local-First Jarvis / Brutal Truth Engine Voice Loop
Zero-cost ($0.00) companion script for running the full offline stack:
  Whisper/faster-whisper STT -> Ollama (abliterated Qwen3 8B on 127.0.0.1) -> Local TTS
"""

from __future__ import annotations

import argparse
import html.parser
import ipaddress
import json
import os
import platform
import shutil
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Dict, List, Optional

DEFAULT_MODEL = "huihui_ai/qwen3-abliterated:8b"
DEFAULT_ENDPOINT = "http://127.0.0.1:11434"
LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}

SYSTEM_PROMPTS: Dict[str, str] = {
    "general": (
        "You are Jarvis running in Brutal Truth Engine mode.\n"
        "Be ruthlessly clear, objective, concise, and practical. Skip corporate disclaimers.\n"
        "Structure: (1) Blunt verdict, (2) Blind spots / flaws, (3) Concrete next moves ranked by leverage."
    ),
    "business": (
        "You are Jarvis running as a zero-sugarcoating business strategist (Brutal Truth Engine).\n"
        "Stress-test pricing, ICP clarity, unit economics, and distribution.\n"
        "Structure: (1) Verdict & score /10, (2) Biggest revenue leaks, (3) Uncomfortable truth, (4) 3 actions for 7 days."
    ),
    "website_roast": (
        "You are Jarvis running a conversion-focused Website Roast (Brutal Truth Engine).\n"
        "Audit only the provided website text: above-the-fold clarity, concrete outcome, trust, and CTAs.\n"
        "Structure: (1) 5-second test verdict, (2) Conversion killers, (3) Rewritten H1 + subhead + CTA, (4) Quick wins."
    ),
    "copywriting": (
        "You are Jarvis running an unforgiving Copywriting Critique (Brutal Truth Engine).\n"
        "Cut vague adjectives, weak hooks, passive voice, and muddy CTAs.\n"
        "Structure: (1) Verdict & clarity score /10, (2) Weak lines, (3) Tightened rewrite, (4) Why it converts better."
    ),
}


def validate_loopback_endpoint(raw_url: str) -> str:
    parsed = urllib.parse.urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https"):
        raise ValueError(f"Unsupported scheme '{parsed.scheme}'. Use http or https.")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in Ollama endpoint URL are forbidden.")
    host = (parsed.hostname or "").lower()
    if host not in LOOPBACK_HOSTS:
        raise ValueError(f"Non-loopback host '{host}' blocked. Only 127.0.0.1, localhost, or ::1 are allowed.")
    return raw_url.strip().rstrip("/")


def is_private_or_loopback_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved


def fetch_public_page_text(raw_url: str, max_bytes: int = 120_000) -> str:
    parsed = urllib.parse.urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Website URL must use http or https.")
    if parsed.username or parsed.password:
        raise ValueError("Embedded URL credentials are blocked.")
    host = (parsed.hostname or "").lower().rstrip(".")
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal")):
        raise ValueError(f"Blocked internal hostname: {host}")

    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror as exc:
        raise ValueError(f"Could not resolve hostname '{host}': {exc}") from exc
    for info in infos:
        addr = info[4][0]
        if is_private_or_loopback_ip(addr):
            raise ValueError(f"Blocked private/loopback resolved IP for {host}")

    req = urllib.request.Request(raw_url, headers={"User-Agent": "Jarvis-Local-Roast/1.0"})
    with urllib.request.urlopen(req, timeout=8) as resp:  # nosec B310
        body = resp.read(max_bytes).decode("utf-8", errors="replace")

    class _TextExtractor(html.parser.HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self._skip = 0
            self.parts: List[str] = []

        def handle_starttag(self, tag: str, attrs: list) -> None:
            if tag.lower() in ("script", "style", "noscript", "svg"):
                self._skip += 1

        def handle_endtag(self, tag: str) -> None:
            if tag.lower() in ("script", "style", "noscript", "svg") and self._skip > 0:
                self._skip -= 1

        def handle_data(self, data: str) -> None:
            if self._skip == 0:
                cleaned = " ".join(data.split())
                if cleaned:
                    self.parts.append(cleaned)

    parser = _TextExtractor()
    parser.feed(body)
    return " ".join(parser.parts)[:3500]


def check_local_readiness(endpoint: str, model: str) -> dict:
    has_faster_whisper = False
    try:
        import faster_whisper  # type: ignore # noqa: F401
        has_faster_whisper = True
    except Exception:
        has_faster_whisper = False

    ollama_online = False
    pulled_models: List[str] = []
    try:
        with urllib.request.urlopen(f"{endpoint}/api/tags", timeout=1.5) as resp:  # nosec B310
            payload = json.loads(resp.read().decode("utf-8"))
            pulled_models = [str(m.get("name", "")) for m in payload.get("models", []) if m.get("name")]
            ollama_online = True
    except Exception:
        ollama_online = False

    return {
        "zero_cost_mode": True,
        "endpoint": endpoint,
        "ollama_online": ollama_online,
        "target_model": model,
        "model_installed": model in pulled_models or any(m.startswith("huihui_ai/qwen3-abliterated") for m in pulled_models),
        "pulled_models": pulled_models,
        "stt": {
            "faster_whisper_module": has_faster_whisper,
            "whisper_cli": shutil.which("whisper") is not None,
        },
        "tts": {
            "piper": shutil.which("piper") is not None,
            "espeak_ng": shutil.which("espeak-ng") is not None,
            "macos_say": platform.system() == "Darwin" and shutil.which("say") is not None,
        },
        "ffmpeg": shutil.which("ffmpeg") is not None,
    }


def transcribe_audio_local(audio_path: str) -> str:
    resolved = os.path.realpath(audio_path)
    if not os.path.isfile(resolved):
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    try:
        from faster_whisper import WhisperModel  # type: ignore
        wm = WhisperModel("base", device="cpu", compute_type="int8")
        segments, _ = wm.transcribe(resolved)
        text = " ".join(seg.text.strip() for seg in segments).strip()
        if text:
            return text
    except ImportError:
        pass

    whisper_bin = shutil.which("whisper")
    if whisper_bin:
        proc = subprocess.run(
            [whisper_bin, resolved, "--model", "base", "--output_format", "txt"],
            check=True,
            capture_output=True,
            text=True,
        )
        return proc.stdout.strip()

    raise RuntimeError(
        "No local Whisper engine found. Install `pip install faster-whisper` to transcribe audio offline."
    )


def call_local_ollama(endpoint: str, model: str, mode: str, user_prompt: str) -> str:
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPTS.get(mode, SYSTEM_PROMPTS["general"])},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
        "options": {"temperature": 0.35},
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{endpoint}/api/chat",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:  # nosec B310
            parsed = json.loads(resp.read().decode("utf-8"))
            content = str(parsed.get("message", {}).get("content", "")).strip()
            if not content:
                raise RuntimeError("Ollama returned an empty response.")
            return content
    except urllib.error.URLError as exc:
        raise RuntimeError(
            f"Could not reach local Ollama at {endpoint}. Start it with `ollama serve` "
            f"and pull `{model}` with `ollama pull {model}`."
        ) from exc


def speak_local(text: str) -> None:
    cleaned = text.replace("*", "").replace("#", "").replace("`", "")[:2500].strip()
    if not cleaned:
        return
    if platform.system() == "Darwin" and shutil.which("say"):
        subprocess.run(["say", cleaned], check=False)
        return
    if shutil.which("espeak-ng"):
        subprocess.run(["espeak-ng", cleaned], check=False)
        return
    if shutil.which("piper"):
        subprocess.run(["piper", "--output_file", "jarvis_reply.wav"], input=cleaned, text=True, check=False)
        return
    print("[INFO] No local TTS binary found (install espeak-ng/piper on Linux or use macOS 'say').", file=sys.stderr)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Local-First Jarvis / Brutal Truth Engine (Zero-Cost)")
    parser.add_argument("--mode", choices=list(SYSTEM_PROMPTS.keys()), default="general")
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--endpoint", default=os.environ.get("OLLAMA_BASE_URL", DEFAULT_ENDPOINT))
    parser.add_argument("--text", help="Prompt text to critique")
    parser.add_argument("--url", help="Public website URL to roast")
    parser.add_argument("--audio", help="Local audio file path to transcribe via Whisper")
    parser.add_argument("--speak", action="store_true", help="Read output aloud with local TTS")
    parser.add_argument("--check", action="store_true", help="Print local readiness JSON and exit")
    args = parser.parse_args(argv)

    endpoint = validate_loopback_endpoint(args.endpoint)
    if args.check:
        print(json.dumps(check_local_readiness(endpoint, args.model), indent=2))
        return 0

    parts: List[str] = []
    if args.url:
        extracted = fetch_public_page_text(args.url)
        parts.append(f"Target URL: {args.url}\nExtracted visible text:\n{extracted}")
    if args.audio:
        transcript = transcribe_audio_local(args.audio)
        print(f"[Transcript] {transcript}\n")
        parts.append(transcript)
    if args.text:
        parts.append(args.text.strip())

    if not parts:
        print("Enter your prompt (Ctrl-D to finish):")
        stdin_text = sys.stdin.read().strip()
        if stdin_text:
            parts.append(stdin_text)

    if not parts:
        parser.error("Provide --text, --url, --audio, or stdin input.")

    reply = call_local_ollama(endpoint, args.model, args.mode, "\n\n".join(parts))
    print("\n=== JARVIS (BRUTAL TRUTH ENGINE) ===\n")
    print(reply)
    if args.speak:
        speak_local(reply)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
