#!/usr/bin/env python3
"""Execute the official rc binary for the rustfs.com Try Now console."""

from __future__ import annotations

import json
import os
import re
import shlex
import shutil
import subprocess
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from update_rc import refresh_rc

RC_BIN = os.environ.get("RC_BIN", "/usr/local/bin/rc")
RC_IMAGE_BIN = os.environ.get("RC_IMAGE_BIN", "/usr/local/bin/rc")
RC_UPDATE = os.environ.get("RC_UPDATE", "0") == "1"
RC_UPDATE_INTERVAL_SEC = int(os.environ.get("RC_UPDATE_INTERVAL_SEC", "900"))
HOST = os.environ.get("RC_RUNNER_HOST", "0.0.0.0")
PORT = int(os.environ.get("RC_RUNNER_PORT", "8080"))
SESSION_ROOT = Path(os.environ.get("RC_SESSION_ROOT", "/tmp/rc-sessions"))
PLAY_ENDPOINT = "https://play.rustfs.com"
PLAY_ALIAS = "rustfs"
PLAY_ACCESS_KEY = "rustfsadmin"
PLAY_SECRET_KEY = "rustfsadmin"
COMMAND_TIMEOUT_SEC = 30
MAX_COMMAND_CHARS = 2000
MAX_ARGS = 40
MAX_OUTPUT_CHARS = 200_000
SESSION_TTL_SEC = 30 * 60
RATE_LIMIT_WINDOW_SEC = 60
RATE_LIMIT_MAX = 40
SESSION_ID_RE = re.compile(r"^[A-Za-z0-9-]{8,80}$")

_sessions: dict[str, dict[str, Any]] = {}
_sessions_lock = threading.Lock()
_rc_lock = threading.Lock()


def rc_version() -> str:
    with _rc_lock:
        result = subprocess.run(
            [RC_BIN, "--version"],
            check=False,
            capture_output=True,
            text=True,
            timeout=10,
        )
    output = (result.stdout or result.stderr).strip()
    return output or "rc"


def seed_rc_binary() -> None:
    dest = Path(RC_BIN)
    image_bin = Path(RC_IMAGE_BIN)
    if dest.exists() or not image_bin.exists() or dest.resolve() == image_bin.resolve():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(image_bin, dest)
    dest.chmod(0o755)


def update_rc_if_needed() -> None:
    if not RC_UPDATE:
        return
    try:
        with _rc_lock:
            version = refresh_rc(Path(RC_BIN))
        print(f"rc binary ready: {version}", flush=True)
    except Exception as error:  # noqa: BLE001
        if Path(RC_BIN).exists():
            print(f"rc update skipped: {error}", flush=True)
            return
        raise


def _update_loop() -> None:
    while True:
        time.sleep(RC_UPDATE_INTERVAL_SEC)
        update_rc_if_needed()


def _session_dir(session_id: str) -> Path:
    return SESSION_ROOT / session_id


def _purge_expired_sessions(now: float) -> None:
    expired = [
        session_id
        for session_id, session in _sessions.items()
        if now - session["touched"] > SESSION_TTL_SEC
    ]
    for session_id in expired:
        _sessions.pop(session_id, None)
        shutil.rmtree(_session_dir(session_id), ignore_errors=True)


def _run_rc(args: list[str], session: dict[str, Any]) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    env["HOME"] = str(session["home"])
    env["RC_CONFIG_DIR"] = str(session["config"])
    env["PWD"] = str(session["work"])
    with _rc_lock:
        return subprocess.run(
            [RC_BIN, *args],
            check=False,
            capture_output=True,
            text=True,
            timeout=COMMAND_TIMEOUT_SEC,
            cwd=session["work"],
            env=env,
        )


def create_session() -> dict[str, Any]:
    session_id = str(uuid.uuid4())
    root = _session_dir(session_id)
    home = root / "home"
    config = root / "config"
    work = root / "work"
    home.mkdir(parents=True)
    config.mkdir(parents=True)
    work.mkdir(parents=True)

    session = {
        "id": session_id,
        "home": home,
        "config": config,
        "work": work,
        "touched": time.time(),
        "hits": [],
    }
    setup = _run_rc(
        ["alias", "set", PLAY_ALIAS, PLAY_ENDPOINT, PLAY_ACCESS_KEY, PLAY_SECRET_KEY],
        session,
    )
    if setup.returncode != 0:
        shutil.rmtree(root, ignore_errors=True)
        raise RuntimeError(
            (setup.stderr or setup.stdout or "Failed to configure the rustfs alias").strip()
        )

    with _sessions_lock:
        _purge_expired_sessions(time.time())
        _sessions[session_id] = session
    return session


def get_session(session_id: str) -> dict[str, Any] | None:
    if not SESSION_ID_RE.match(session_id):
        return None
    with _sessions_lock:
        _purge_expired_sessions(time.time())
        session = _sessions.get(session_id)
        if session:
            session["touched"] = time.time()
        return session


def _rate_limited(session: dict[str, Any]) -> bool:
    now = time.time()
    hits = [stamp for stamp in session["hits"] if now - stamp < RATE_LIMIT_WINDOW_SEC]
    session["hits"] = hits
    if len(hits) >= RATE_LIMIT_MAX:
        return True
    hits.append(now)
    return False


def _host_allowed(value: str) -> bool:
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"}:
        return True
    return parsed.hostname == "play.rustfs.com"


def validate_command(command: str) -> list[str]:
    if not isinstance(command, str):
        raise ValueError("Command must be a string")
    stripped = command.strip()
    if not stripped:
        raise ValueError("Enter an rc command")
    if len(stripped) > MAX_COMMAND_CHARS:
        raise ValueError("Command is too long")
    if "\n" in stripped or "\r" in stripped:
        raise ValueError("Enter one command at a time")

    try:
        argv = shlex.split(stripped)
    except ValueError as error:
        raise ValueError(f"Could not parse command: {error}") from error

    if not argv:
        raise ValueError("Enter an rc command")
    if argv[0] != "rc":
        raise ValueError("This console runs rc. Start the command with rc.")
    if len(argv) > MAX_ARGS:
        raise ValueError("Too many arguments")

    args = argv[1:]
    for arg in args:
        if arg.startswith("/") or arg.startswith("~") or ".." in Path(arg).parts:
            raise ValueError("Local paths must stay inside the console workspace")
        if not _host_allowed(arg):
            raise ValueError("This console only connects to https://play.rustfs.com")

    if len(args) >= 2 and args[0] == "alias" and args[1] == "set":
        if len(args) < 4:
            raise ValueError("Usage: rc alias set <name> <endpoint> <access-key> <secret-key>")
        endpoint = args[3]
        if urlparse(endpoint).hostname != "play.rustfs.com":
            raise ValueError("Aliases in this console must use https://play.rustfs.com")

    return args


def execute_command(session: dict[str, Any], command: str) -> dict[str, Any]:
    if _rate_limited(session):
        return {
            "ok": False,
            "exitCode": 1,
            "stdout": "",
            "stderr": "Too many commands. Wait a moment and try again.",
            "version": rc_version(),
        }

    args = validate_command(command)
    try:
        result = _run_rc(args, session)
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "exitCode": 124,
            "stdout": "",
            "stderr": f"rc timed out after {COMMAND_TIMEOUT_SEC} seconds",
            "version": rc_version(),
        }

    stdout = result.stdout or ""
    stderr = result.stderr or ""
    if len(stdout) > MAX_OUTPUT_CHARS:
        stdout = stdout[:MAX_OUTPUT_CHARS] + "\n[output truncated]\n"
    if len(stderr) > MAX_OUTPUT_CHARS:
        stderr = stderr[:MAX_OUTPUT_CHARS] + "\n[output truncated]\n"

    return {
        "ok": result.returncode == 0,
        "exitCode": result.returncode,
        "stdout": stdout,
        "stderr": stderr,
        "version": rc_version(),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "rustfs-rc-runner/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 16_384:
            raise ValueError("Invalid request body")
        raw = self.rfile.read(length)
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("JSON object required")
        return data

    def do_GET(self) -> None:  # noqa: N802
        if self.path.split("?", 1)[0] in {"/health", "/version"}:
            self._send(
                200,
                {
                    "ok": True,
                    "version": rc_version(),
                    "endpoint": PLAY_ENDPOINT,
                    "alias": PLAY_ALIAS,
                },
            )
            return
        self._send(404, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0]
        try:
            if path == "/session":
                session = create_session()
                self._send(
                    200,
                    {
                        "ok": True,
                        "sessionId": session["id"],
                        "version": rc_version(),
                        "endpoint": PLAY_ENDPOINT,
                        "alias": PLAY_ALIAS,
                    },
                )
                return

            if path == "/exec":
                payload = self._read_json()
                session_id = str(payload.get("sessionId", ""))
                command = payload.get("command", "")
                session = get_session(session_id)
                if session is None:
                    self._send(404, {"ok": False, "error": "Session expired. Reload the console."})
                    return
                try:
                    result = execute_command(session, command if isinstance(command, str) else "")
                except ValueError as error:
                    self._send(
                        400,
                        {
                            "ok": False,
                            "exitCode": 2,
                            "stdout": "",
                            "stderr": str(error),
                            "version": rc_version(),
                        },
                    )
                    return
                self._send(200, result)
                return
        except Exception as error:  # noqa: BLE001
            self._send(500, {"ok": False, "error": str(error)})
            return

        self._send(404, {"ok": False, "error": "Not found"})


def main() -> None:
    SESSION_ROOT.mkdir(parents=True, exist_ok=True)
    seed_rc_binary()
    update_rc_if_needed()
    if not Path(RC_BIN).exists():
        raise SystemExit(f"rc binary not found at {RC_BIN}")
    if RC_UPDATE:
        threading.Thread(target=_update_loop, name="rc-update", daemon=True).start()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"rc runner listening on {HOST}:{PORT} ({rc_version()})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
