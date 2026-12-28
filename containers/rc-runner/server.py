#!/usr/bin/env python3
"""Execute the official rc binary for the rustfs.com Try Now console."""

from __future__ import annotations

import json
import os
import re
import shlex
import shutil
import subprocess
import tempfile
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
MAX_ACTIVE_SESSIONS = 32
SESSION_CREATE_WINDOW_SEC = 60
SESSION_CREATE_MAX = 16
MAX_INFLIGHT_COMMANDS = 4
FILE_OPTIONS = {"-o", "--output"}
MAX_SESSION_BYTES = 32 * 1024 * 1024
MAX_RUNNER_BYTES = 128 * 1024 * 1024
MAX_SESSION_ENTRIES = 4_096
MAX_RUNNER_ENTRIES = 16_384
BOOLEAN_FLAGS = {
    "--json",
    "--no-color",
    "--count",
    "--no-progress",
    "-q",
    "--quiet",
    "--debug",
    "--print",
    "-h",
    "--help",
    "-V",
    "--version",
    "--replace",
    "--include-credentials",
    "--acknowledge-credentials",
    "--force",
}
VALUE_FLAGS = {
    "--data-transport",
    "--name",
    "--larger",
    "--rdma-backend",
    "--max-parts",
    "--smaller",
    "--format",
    "--newer",
    "--older",
    "--maxdepth",
    "--exec",
    "-H",
    "--header",
    "--enc-key",
    "--rewind",
    "--version-id",
    "-o",
    "--output",
}

_sessions: dict[str, dict[str, Any]] = {}
_sessions_lock = threading.Lock()
_session_creates: list[float] = []
_inflight_commands = threading.BoundedSemaphore(MAX_INFLIGHT_COMMANDS)
_cached_version = ""
_version_lock = threading.Lock()


class RunnerBusy(Exception):
    """The shared runner cannot accept more work right now."""


def _read_rc_version() -> str:
    result = subprocess.run(
        [RC_BIN, "--version"],
        check=False,
        capture_output=True,
        text=True,
        timeout=10,
    )
    output = (result.stdout or result.stderr).strip()
    return output or "rc"


def rc_version() -> str:
    global _cached_version
    with _version_lock:
        if _cached_version:
            return _cached_version
    version = _read_rc_version()
    with _version_lock:
        if not _cached_version:
            _cached_version = version
        return _cached_version


def refresh_cached_version() -> str:
    global _cached_version
    version = _read_rc_version()
    with _version_lock:
        _cached_version = version
    return version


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
        version = refresh_rc(Path(RC_BIN))
        refresh_cached_version()
        print(f"rc binary ready: {version}", flush=True)
    except Exception as error:  # noqa: BLE001
        if Path(RC_BIN).exists():
            print(f"rc update skipped: {error}", flush=True)
            return
        raise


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


def _decode_output(data: bytes) -> str:
    return data.decode("utf-8", errors="replace")


def _read_limited(stream: Any, limit: int, sink: list[bytes], overflow: threading.Event) -> None:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = stream.read(8192)
        if not chunk:
            break
        remaining = limit - total
        if remaining <= 0:
            overflow.set()
            break
        if len(chunk) > remaining:
            chunks.append(chunk[:remaining])
            overflow.set()
            break
        chunks.append(chunk)
        total += len(chunk)
    sink.append(b"".join(chunks))


def _run_rc(args: list[str], session: dict[str, Any]) -> subprocess.CompletedProcess[str]:
    # The runner must clean up staged copies even when rc is killed on timeout.
    with tempfile.TemporaryDirectory(dir=session["work"], prefix=".rc-") as tmpdir:
        return _run_rc_process(args, session, tmpdir)


def _run_rc_process(args: list[str], session: dict[str, Any], tmpdir: str) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    env["TMPDIR"] = tmpdir
    env["HOME"] = str(session["home"])
    env["RC_CONFIG_DIR"] = str(session["config"])
    env["PWD"] = str(session["work"])
    if not _inflight_commands.acquire(blocking=False):
        raise RunnerBusy("The rc console is busy. Wait a moment and try again.")

    stdout_sink: list[bytes] = []
    stderr_sink: list[bytes] = []
    overflow = threading.Event()
    timed_out = False
    quota_hit = False
    returncode = 1
    session_lock = session.setdefault("lock", threading.Lock())
    if not session_lock.acquire(blocking=False):
        _inflight_commands.release()
        raise RunnerBusy("This console session is already running a command.")

    try:
        process = subprocess.Popen(
            [RC_BIN, *args],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            cwd=session["work"],
            env=env,
        )
        readers = [
            threading.Thread(
                target=_read_limited,
                args=(process.stdout, MAX_OUTPUT_CHARS, stdout_sink, overflow),
                daemon=True,
            ),
            threading.Thread(
                target=_read_limited,
                args=(process.stderr, MAX_OUTPUT_CHARS, stderr_sink, overflow),
                daemon=True,
            ),
        ]
        for reader in readers:
            reader.start()

        deadline = time.time() + COMMAND_TIMEOUT_SEC
        while process.poll() is None:
            if overflow.is_set():
                process.kill()
                break
            if _quota_exceeded(session):
                process.kill()
                quota_hit = True
                break
            if time.time() >= deadline:
                process.kill()
                timed_out = True
                break
            time.sleep(0.05)

        for reader in readers:
            reader.join(timeout=2)
        if process.stdout:
            process.stdout.close()
        if process.stderr:
            process.stderr.close()
        returncode = process.wait(timeout=5)
    finally:
        session_lock.release()
        _inflight_commands.release()

    if timed_out:
        raise subprocess.TimeoutExpired([RC_BIN, *args], COMMAND_TIMEOUT_SEC)
    if quota_hit:
        raise OSError("disk quota exceeded")

    stdout = _decode_output(stdout_sink[0] if stdout_sink else b"")
    stderr = _decode_output(stderr_sink[0] if stderr_sink else b"")
    if overflow.is_set():
        stderr = (stderr + "\n[output truncated]\n").strip()
        if returncode == 0:
            returncode = 1

    return subprocess.CompletedProcess([RC_BIN, *args], returncode, stdout, stderr)


def create_session() -> dict[str, Any]:
    now = time.time()
    with _sessions_lock:
        _purge_expired_sessions(now)
        recent = [stamp for stamp in _session_creates if now - stamp < SESSION_CREATE_WINDOW_SEC]
        _session_creates[:] = recent
        if len(recent) >= SESSION_CREATE_MAX:
            raise RunnerBusy("Too many console sessions. Wait a moment and try again.")
        if len(_sessions) >= MAX_ACTIVE_SESSIONS:
            raise RunnerBusy("The rc console is at capacity. Try again later.")
        _session_creates.append(now)

    session_id = str(uuid.uuid4())
    root = _session_dir(session_id)
    home = root / "home"
    config = root / "config"
    work = root / "work"
    try:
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
            "lock": threading.Lock(),
        }
        setup = _run_rc(
            ["alias", "set", PLAY_ALIAS, PLAY_ENDPOINT, PLAY_ACCESS_KEY, PLAY_SECRET_KEY],
            session,
        )
        if setup.returncode != 0:
            raise RuntimeError(
                (setup.stderr or setup.stdout or "Failed to configure the rustfs alias").strip()
            )
        if _quota_exceeded(session):
            raise RunnerBusy("The rc console is over its disk quota. Try again later.")
        with _sessions_lock:
            _purge_expired_sessions(time.time())
            if len(_sessions) >= MAX_ACTIVE_SESSIONS:
                raise RunnerBusy("The rc console is at capacity. Try again later.")
            _sessions[session_id] = session
    except Exception:
        shutil.rmtree(root, ignore_errors=True)
        raise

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


def _split_option(arg: str) -> tuple[str, str | None]:
    if arg.startswith("--") and "=" in arg:
        name, value = arg.split("=", 1)
        return name, value
    if arg.startswith("-o") and arg != "-o" and not arg.startswith("--"):
        value = arg[2:]
        if value.startswith("="):
            value = value[1:]
        return "-o", value
    return arg, None


def _reject_short_option_cluster(arg: str) -> None:
    if not arg.startswith("-") or arg.startswith("--") or len(arg) <= 2:
        return
    if arg.startswith("-o") or arg.startswith("-H"):
        return
    raise ValueError("This console does not allow clustered short options")


def _reject_unsafe_token(token: str) -> None:
    if not token:
        return
    if token == "--exec" or token.startswith("--exec="):
        raise ValueError("This console does not allow rc --exec")
    if token.startswith("/") or token.startswith("~") or ".." in Path(token).parts:
        raise ValueError("Local paths must stay inside the console workspace")
    if not _host_allowed(token):
        raise ValueError("This console only connects to https://play.rustfs.com")


def _output_paths(args: list[str]) -> list[str]:
    paths: list[str] = []
    expect_file = False
    for arg in args:
        name, attached = _split_option(arg)
        if expect_file:
            paths.append(arg)
            expect_file = False
            continue
        if name in FILE_OPTIONS:
            if attached is None:
                expect_file = True
            else:
                paths.append(attached)
    return paths


def _command_words(args: list[str]) -> list[str]:
    words: list[str] = []
    index = 0
    while index < len(args):
        arg = args[index]
        name, attached = _split_option(arg)
        if arg.startswith("-"):
            if attached is None and name in VALUE_FLAGS and name not in BOOLEAN_FLAGS and index + 1 < len(args):
                index += 2
                continue
            index += 1
            continue
        words.append(arg)
        index += 1
    return words


def _tree_over_quota(path: Path, max_bytes: int, max_entries: int) -> bool:
    used = entries = 0
    pending = [path]
    while pending:
        try:
            with os.scandir(pending.pop()) as items:
                for item in items:
                    try:
                        info = item.stat(follow_symlinks=False)
                    except FileNotFoundError:
                        continue
                    entries += 1
                    # POSIX reports allocated space in 512-byte blocks. Keep the
                    # logical size limit too, including for sparse files.
                    used += max(info.st_size, info.st_blocks * 512)
                    if entries > max_entries or used > max_bytes:
                        return True
                    if item.is_dir(follow_symlinks=False):
                        pending.append(Path(item.path))
        except FileNotFoundError:
            # Another command may have finished cleaning its workspace.
            continue
        except OSError as error:
            print(f"rc quota scan failed: {error}", flush=True)
            return True
    return False


def _quota_exceeded(session: dict[str, Any]) -> bool:
    session_root = Path(session["work"]).resolve().parent
    return _tree_over_quota(session_root, MAX_SESSION_BYTES, MAX_SESSION_ENTRIES) or _tree_over_quota(
        SESSION_ROOT, MAX_RUNNER_BYTES, MAX_RUNNER_ENTRIES
    )


def _drop_workspace_files(session: dict[str, Any]) -> None:
    work = Path(session["work"])
    if not work.exists():
        return
    for item in sorted(work.rglob("*"), reverse=True):
        if item.is_file() or item.is_symlink():
            item.unlink(missing_ok=True)
        elif item.is_dir():
            try:
                item.rmdir()
            except OSError:
                continue


def _confine_output_paths(args: list[str], session: dict[str, Any]) -> None:
    session_root = Path(session["work"]).resolve().parent
    work = Path(session["work"]).resolve()
    for value in _output_paths(args):
        candidate = Path(value)
        resolved = candidate.resolve() if candidate.is_absolute() else (work / candidate).resolve()
        if resolved != session_root and session_root not in resolved.parents:
            raise ValueError("Local paths must stay inside the console workspace")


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
    expect_file = False
    for arg in args:
        _reject_short_option_cluster(arg)
        name, attached = _split_option(arg)
        _reject_unsafe_token(arg)
        if attached is not None:
            _reject_unsafe_token(attached)
        if expect_file:
            _reject_unsafe_token(arg)
            expect_file = False
        if name in FILE_OPTIONS and attached is None:
            expect_file = True

    words = _command_words(args)
    if len(words) >= 2 and words[0] == "alias" and words[1] == "import":
        raise ValueError("This console does not allow rc alias import")

    if len(words) >= 2 and words[0] == "alias" and words[1] == "set":
        if len(words) < 4:
            raise ValueError("Usage: rc alias set <name> <endpoint> <access-key> <secret-key>")
        endpoint = words[3]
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
    _confine_output_paths(args, session)
    if _quota_exceeded(session):
        return {
            "ok": False,
            "exitCode": 1,
            "stdout": "",
            "stderr": "This console session is over its disk quota.",
            "version": rc_version(),
        }
    try:
        result = _run_rc(args, session)
    except subprocess.TimeoutExpired:
        if _quota_exceeded(session):
            _drop_workspace_files(session)
        return {
            "ok": False,
            "exitCode": 124,
            "stdout": "",
            "stderr": f"rc timed out after {COMMAND_TIMEOUT_SEC} seconds",
            "version": rc_version(),
        }
    except RunnerBusy as error:
        return {
            "ok": False,
            "exitCode": 1,
            "stdout": "",
            "stderr": str(error),
            "version": rc_version(),
        }
    except OSError as error:
        if str(error) != "disk quota exceeded":
            raise
        _drop_workspace_files(session)
        return {
            "ok": False,
            "exitCode": 1,
            "stdout": "",
            "stderr": "This console session exceeded its disk quota. Downloaded files were removed.",
            "version": rc_version(),
        }

    stdout = result.stdout or ""
    stderr = result.stderr or ""
    if _quota_exceeded(session):
        _drop_workspace_files(session)
        return {
            "ok": False,
            "exitCode": 1,
            "stdout": "",
            "stderr": "This console session exceeded its disk quota. Downloaded files were removed.",
            "version": rc_version(),
        }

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
                try:
                    session = create_session()
                except RunnerBusy as error:
                    self._send(503, {"ok": False, "error": str(error)})
                    return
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
    if not Path(RC_BIN).exists():
        raise SystemExit(f"rc binary not found at {RC_BIN}")
    if RC_UPDATE:
        threading.Thread(target=update_rc_if_needed, name="rc-update", daemon=True).start()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"rc runner listening on {HOST}:{PORT} ({rc_version()})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
