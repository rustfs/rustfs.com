#!/usr/bin/env bash
#
# RustFS Official Linux Installer, Upgrader, and Uninstaller
#
# Security & automation guarantees:
#   - Generates cryptographically random root credentials from /dev/urandom
#     (or validates operator-supplied credentials) and rejects placeholders.
#   - Runs the daemon under an unprivileged rustfs:rustfs system account with
#     systemd filesystem sandboxing (ProtectSystem=full + explicit ReadWritePaths).
#   - Verifies SHA-256 checksums of immutable versioned release archives from
#     trusted channels before extracting or installing the binary (fail-closed).
#   - Detects missing dependencies (such as unzip) with distro-specific install
#     instructions and optional automatic installation (--install-deps).
#   - Supports both interactive TTY usage and unattended CI/CD automation.
#
# License: Apache-2.0

set -euo pipefail
umask 077

# Ensure deterministic C locale and fixed trusted root PATH (prevents CWD/untrusted PATH injection).
export LC_ALL=C
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

# --- Exit Codes ---
readonly EXIT_GENERAL_ERR=1
readonly EXIT_INVALID_ARGS=2
readonly EXIT_MISSING_DEPS=3
readonly EXIT_CHECKSUM_ERR=4
readonly EXIT_CONFLICT_ERR=5
readonly EXIT_SERVICE_ERR=6

# --- System Paths & Constants ---
readonly SCRIPT_VERSION="2.0.0"
readonly RUSTFS_USER="rustfs"
readonly RUSTFS_GROUP="rustfs"
readonly RUSTFS_WORK_DIR="/opt/rustfs"
readonly RUSTFS_SERVICE_FILE="/etc/systemd/system/rustfs.service"
readonly LEGACY_SERVICE_FILE="/usr/lib/systemd/system/rustfs.service"
readonly PKG_DEB_SERVICE_FILE="/lib/systemd/system/rustfs.service"
readonly RUSTFS_CONFIG_FILE="/etc/default/rustfs"
readonly RUSTFS_BIN_PATH="/usr/local/bin/rustfs"
readonly PKG_BIN_PATH="/usr/bin/rustfs"
# Use root-only /run (0755 root:root) rather than world-writable /run/lock (1777).
readonly LOCK_FILE="/run/rustfs-installer.lock"
readonly MIN_GLIBC_VERSION="2.31"

readonly DEFAULT_DL_BASE_URL="https://dl.rustfs.com/artifacts/rustfs/release"
readonly DEFAULT_GH_RELEASES_URL="https://github.com/rustfs/rustfs/releases"
readonly DEFAULT_VERSION_API_URL="https://version.rustfs.com/latest.json"

# --- Track whether custom credential env vars were explicitly supplied ---
CUSTOM_CREDS_SPECIFIED=0
if [[ -n "${RUSTFS_ACCESS_KEY+x}" || -n "${RUSTFS_SECRET_KEY+x}" || -n "${RUSTFS_ACCESS_KEY_FILE+x}" || -n "${RUSTFS_SECRET_KEY_FILE+x}" ]]; then
    CUSTOM_CREDS_SPECIFIED=1
fi

# --- Configurable Options (CLI flags override environment variables) ---
ACTION="${RUSTFS_ACTION:-}"
NON_INTERACTIVE="${RUSTFS_NONINTERACTIVE:-0}"
INSTALL_DEPS="${RUSTFS_INSTALL_DEPS:-0}"
IDEMPOTENT="${RUSTFS_IDEMPOTENT:-0}"
FORCE_ACTION="${RUSTFS_FORCE:-0}"
PURGE_DATA="${RUSTFS_PURGE_DATA:-0}"
ROTATE_PLACEHOLDER_CREDS="${RUSTFS_ROTATE_PLACEHOLDER_CREDS:-1}"

TARGET_VERSION="${RUSTFS_VERSION:-latest}"
DL_BASE_URL="${RUSTFS_MIRROR_URL:-$DEFAULT_DL_BASE_URL}"
EXPECTED_SHA256="${RUSTFS_EXPECTED_SHA256:-}"

BIND_HOST="${RUSTFS_BIND_HOST:-0.0.0.0}"
CONSOLE_BIND_HOST="${RUSTFS_CONSOLE_BIND_HOST-127.0.0.1}"
RUSTFS_PORT="${RUSTFS_PORT:-}"
CONSOLE_PORT="${RUSTFS_CONSOLE_PORT:-}"
RUSTFS_PORT_SOURCE="RUSTFS_PORT"
CONSOLE_PORT_SOURCE="RUSTFS_CONSOLE_PORT"
CONSOLE_ENABLE="${RUSTFS_CONSOLE_ENABLE:-true}"
RUSTFS_VOLUME="${RUSTFS_VOLUME:-}"
LOG_DIR="${RUSTFS_LOG_DIR:-/var/log/rustfs}"
OBS_LOG_LEVEL="${RUSTFS_OBS_LOGGER_LEVEL:-error}"

INPUT_ACCESS_KEY="${RUSTFS_ACCESS_KEY:-}"
INPUT_ACCESS_KEY_FILE="${RUSTFS_ACCESS_KEY_FILE:-}"
INPUT_SECRET_KEY="${RUSTFS_SECRET_KEY:-}"
INPUT_SECRET_KEY_FILE="${RUSTFS_SECRET_KEY_FILE:-}"
CREDENTIALS_OUT_FILE="${RUSTFS_CREDENTIALS_FILE:-}"

# --- Internal State ---
DOWNLOAD_CMD=""
WGET_IS_GNU=0
PORT_CMD=""
PKG_MANAGER=""
ARCH=""
LIBC_VARIANT=""
RESOLVED_VERSION=""
PKG_FILENAME=""
PKG_URL=""
TMP_DIR=""
SMOKE_BIN_PATH=""
RUSTFS_BIN_FOUND=""
TTY_FD_AVAILABLE=0
SCRIPT_IS_FILE=0
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]:-}" ]]; then
    SCRIPT_IS_FILE=1
fi
LOCK_FD=""
FINAL_ACCESS_KEY=""
FINAL_SECRET_KEY=""
CREDENTIALS_WERE_GENERATED=0
VALIDATED_VOLUMES_STR=""
VALIDATED_RW_PATHS_STR=""
RESTORE_SERVICE_ON_ABORT=0
SUPPORTS_SEPARATE_ADMIN_LISTENER=0
STABLE_SERVICE_PID=""
UPGRADE_ROLLBACK_PENDING=0
UPGRADE_WAS_ACTIVE=0
UPGRADE_ROTATED_CREDENTIALS=0
UPGRADE_REENABLE_ON_ABORT=""
UPGRADE_CONFIG_LINK_MODE=""
UPGRADE_CONFIG_LINK_OWNER=""

# --- Logging Helpers (INFO and ERROR levels only) ---
if [[ -t 1 ]]; then
    readonly C_RED="\033[1;31m"
    readonly C_GREEN="\033[1;32m"
    readonly C_BOLD="\033[1m"
    readonly C_RESET="\033[0m"
else
    readonly C_RED="" C_GREEN="" C_BOLD="" C_RESET=""
fi

info() {
    printf '%b[INFO]%b %s\n' "$C_GREEN" "$C_RESET" "$1"
}

log_error() {
    printf '%b[ERROR]%b %s\n' "$C_RED" "$C_RESET" "$1" >&2
}

err() {
    local msg="$1"
    local code="${2:-$EXIT_GENERAL_ERR}"
    log_error "$msg"
    exit "$code"
}

cleanup() {
    local keep_upgrade_backups=0
    if [[ "$UPGRADE_ROLLBACK_PENDING" == "1" ]]; then
        if ! rollback_upgrade; then
            keep_upgrade_backups=1
            log_error "Upgrade rollback failed. Backups retained in $TMP_DIR."
        fi
    fi
    if [[ -n "${SMOKE_BIN_PATH:-}" && -e "${SMOKE_BIN_PATH:-}" ]]; then
        rm -f "$SMOKE_BIN_PATH" 2>/dev/null || true
    fi
    if [[ "$keep_upgrade_backups" == "0" && -n "${TMP_DIR:-}" && -d "${TMP_DIR:-}" ]]; then
        rm -rf "$TMP_DIR" 2>/dev/null || true
    fi
    if [[ "${RESTORE_SERVICE_ON_ABORT:-0}" == "1" ]]; then
        systemctl start rustfs 2>/dev/null || true
    fi
}
trap cleanup EXIT

to_lower_ascii() {
    printf '%s' "$1" | LC_ALL=C tr '[:upper:]' '[:lower:]'
}

normalize_bool() {
    local name="$1"
    local raw
    raw=$(to_lower_ascii "$2")
    case "$raw" in
        1|true|yes|y|on)   echo "1" ;;
        0|false|no|n|off)  echo "0" ;;
        *) err "Invalid boolean value '$2' for $name (expected 0/1/true/false/yes/no)." "$EXIT_INVALID_ARGS" ;;
    esac
}

usage() {
    cat <<'EOF'
Usage:
  install_rustfs.sh [ACTION] [OPTIONS]

Actions:
  install                 Install and start the RustFS service
  upgrade                 Upgrade the RustFS binary and migrate security hardening
  uninstall               Stop and remove the RustFS service, config, and binary
  status                  Display current RustFS installation and service status
  -h, --help              Show this help message

Automation & General Options:
  -y, --yes, --non-interactive
                          Run unattended without interactive prompts (uses safe defaults)
  --install-deps          Automatically install missing dependencies (such as unzip, curl)
  --idempotent            Exit 0 without error if RustFS is already installed and active
  --force                 Force reinstall/upgrade even if the installed version matches target
  --version <ver>         Install a specific version (e.g., 1.0.7 or v1.0.7; default: latest)
  --mirror <url>          Override HTTPS artifact base URL (default: https://dl.rustfs.com/artifacts/rustfs/release)
  --expected-sha256 <hex> Pin exact 64-hex SHA-256 digest for air-gapped or custom mirrors
  --no-rotate-placeholder-creds
                          Fail upgrade instead of auto-rotating legacy placeholder credentials

Service & Network Options:
  --bind-host <ip>        Bind IP for S3 (default: 0.0.0.0; supports IPv6)
  --port <1-65535>        S3 port (default: 9000)
  --console-bind <ip>     Bind IP for Admin API and Console on fresh installs (default: 127.0.0.1)
  --console-port <port>   Admin API and Console port (default: 9001)
  --no-console           Disable the Web Console. Releases with a separate Admin API listener keep it running.
  --data-dir <path>       Data storage path(s), space-separated for multiple drives (default: /data/rustfs0)
  --log-dir <path>        Log directory path (default: /var/log/rustfs)

Management access:
  A proxy on the same host can forward to http://127.0.0.1:9001 with the default bind.
  In Docker, set RUSTFS_CONSOLE_ADDRESS=0.0.0.0:9001 in the container and
  restrict the host port separately. A proxy on the Compose network can use
  http://rustfs:9001. With a host mapping of 127.0.0.1:19001:9001, clients on the
  host use http://127.0.0.1:19001.
  In a distributed deployment, use each node's private management DNS name and
  configured management port, or use a private management proxy. Use https://
  when TLS terminates at the endpoint clients connect to.
  For IPv6, use --console-bind ::1 and a URL such as http://[::1]:9001.
  Upgrades preserve explicit management binds. Review existing wildcard binds
  and host port mappings before upgrade. A wildcard bind is not a client address.
  Before migrating an implicit remote listener, set RUSTFS_CONSOLE_ADDRESS
  to the private management address and port in the service configuration.

Credential Options (auto-generated via /dev/urandom when omitted):
  --access-key-file <p>   Read custom administrator access key from a file (recommended)
  --secret-key-file <p>   Read custom administrator secret key from a file (recommended)
  --access-key <key>      Set custom administrator access key (>= 8 chars, non-default)
  --secret-key <key>      Set custom administrator secret key (>= 16 chars, prefer --secret-key-file)
  --credentials-file <p>  Write generated credentials to <p> with mode 0600 for automation

Uninstall Options:
  --purge-data            Also remove data volume and log directories during uninstall

Examples:
  # Interactive installation:
  curl -fsSLO https://rustfs.com/install_rustfs.sh && sudo bash install_rustfs.sh

  # Fully automated unattended installation with dependency installation and credential export:
  curl -fsSL https://rustfs.com/install_rustfs.sh | sudo bash -s -- install --yes --install-deps \
    --data-dir /data/rustfs0 --credentials-file /root/.rustfs-credentials
EOF
}

# --- Argument Parsing ---
parse_args() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --version=*|--mirror=*|--expected-sha256=*|--bind-host=*|--port=*|--console-bind=*|--console-port=*|--data-dir=*|--log-dir=*|--access-key=*|--access-key-file=*|--secret-key=*|--secret-key-file=*|--credentials-file=*)
                local opt_key="${1%%=*}"
                local opt_val="${1#*=}"
                shift
                set -- "$opt_key" "$opt_val" "$@"
                continue
                ;;
        esac
        case "$1" in
            install|upgrade|uninstall|status)
                if [[ -n "$ACTION" && "$ACTION" != "$1" ]]; then
                    err "Conflicting actions specified: '$ACTION' and '$1'." "$EXIT_INVALID_ARGS"
                fi
                ACTION="$1"
                shift
                ;;
            --install) ACTION="install"; shift ;;
            --upgrade) ACTION="upgrade"; shift ;;
            --uninstall) ACTION="uninstall"; shift ;;
            --status) ACTION="status"; shift ;;
            -y|--yes|--non-interactive)
                NON_INTERACTIVE="1"
                shift
                ;;
            --install-deps)
                INSTALL_DEPS="1"
                shift
                ;;
            --idempotent)
                IDEMPOTENT="1"
                shift
                ;;
            --force)
                FORCE_ACTION="1"
                shift
                ;;
            --purge-data)
                PURGE_DATA="1"
                shift
                ;;
            --no-rotate-placeholder-creds)
                ROTATE_PLACEHOLDER_CREDS="0"
                shift
                ;;
            --version)
                [[ $# -lt 2 || -z "$2" ]] && err "--version requires a non-empty value." "$EXIT_INVALID_ARGS"
                TARGET_VERSION="$2"
                shift 2
                ;;
            --mirror)
                [[ $# -lt 2 || -z "$2" ]] && err "--mirror requires a URL." "$EXIT_INVALID_ARGS"
                DL_BASE_URL="$2"
                shift 2
                ;;
            --expected-sha256)
                [[ $# -lt 2 || -z "$2" ]] && err "--expected-sha256 requires a 64-character hex SHA-256." "$EXIT_INVALID_ARGS"
                EXPECTED_SHA256="$2"
                shift 2
                ;;
            --bind-host)
                [[ $# -lt 2 || -z "$2" ]] && err "--bind-host requires an IP address." "$EXIT_INVALID_ARGS"
                BIND_HOST="$2"
                shift 2
                ;;
            --port)
                [[ $# -lt 2 || -z "$2" ]] && err "--port requires a port number." "$EXIT_INVALID_ARGS"
                RUSTFS_PORT="$2"
                RUSTFS_PORT_SOURCE="--port"
                shift 2
                ;;
            --console-bind)
                [[ $# -lt 2 || -z "$2" ]] && err "--console-bind requires an IP address." "$EXIT_INVALID_ARGS"
                CONSOLE_BIND_HOST="$2"
                shift 2
                ;;
            --console-port)
                [[ $# -lt 2 || -z "$2" ]] && err "--console-port requires a port number." "$EXIT_INVALID_ARGS"
                CONSOLE_PORT="$2"
                CONSOLE_PORT_SOURCE="--console-port"
                shift 2
                ;;
            --no-console)
                CONSOLE_ENABLE="false"
                shift
                ;;
            --data-dir)
                [[ $# -lt 2 || -z "$2" ]] && err "--data-dir requires a directory path." "$EXIT_INVALID_ARGS"
                RUSTFS_VOLUME="$2"
                shift 2
                ;;
            --log-dir)
                [[ $# -lt 2 || -z "$2" ]] && err "--log-dir requires a directory path." "$EXIT_INVALID_ARGS"
                LOG_DIR="$2"
                shift 2
                ;;
            --access-key)
                [[ $# -lt 2 || -z "$2" ]] && err "--access-key requires a non-empty value." "$EXIT_INVALID_ARGS"
                log_error "Passing --access-key on the command line may expose credentials in process listings; prefer --access-key-file or RUSTFS_ACCESS_KEY."
                INPUT_ACCESS_KEY="$2"
                INPUT_ACCESS_KEY_FILE=""
                CUSTOM_CREDS_SPECIFIED=1
                shift 2
                ;;
            --access-key-file)
                [[ $# -lt 2 || -z "$2" ]] && err "--access-key-file requires a file path." "$EXIT_INVALID_ARGS"
                INPUT_ACCESS_KEY_FILE="$2"
                INPUT_ACCESS_KEY=""
                CUSTOM_CREDS_SPECIFIED=1
                shift 2
                ;;
            --secret-key)
                [[ $# -lt 2 || -z "$2" ]] && err "--secret-key requires a non-empty value." "$EXIT_INVALID_ARGS"
                log_error "Passing --secret-key on the command line exposes secrets in /proc/<pid>/cmdline; prefer --secret-key-file."
                INPUT_SECRET_KEY="$2"
                INPUT_SECRET_KEY_FILE=""
                CUSTOM_CREDS_SPECIFIED=1
                shift 2
                ;;
            --secret-key-file)
                [[ $# -lt 2 || -z "$2" ]] && err "--secret-key-file requires a file path." "$EXIT_INVALID_ARGS"
                INPUT_SECRET_KEY_FILE="$2"
                INPUT_SECRET_KEY=""
                CUSTOM_CREDS_SPECIFIED=1
                shift 2
                ;;
            --credentials-file)
                [[ $# -lt 2 || -z "$2" ]] && err "--credentials-file requires a file path." "$EXIT_INVALID_ARGS"
                CREDENTIALS_OUT_FILE="$2"
                shift 2
                ;;
            -V|--script-version)
                echo "install_rustfs.sh $SCRIPT_VERSION"
                exit 0
                ;;
            -h|--help)
                usage
                exit 0
                ;;
            *)
                err "Unknown argument: '$1'. Run with --help for usage." "$EXIT_INVALID_ARGS"
                ;;
        esac
    done

    NON_INTERACTIVE=$(normalize_bool "RUSTFS_NONINTERACTIVE" "$NON_INTERACTIVE")
    INSTALL_DEPS=$(normalize_bool "RUSTFS_INSTALL_DEPS" "$INSTALL_DEPS")
    IDEMPOTENT=$(normalize_bool "RUSTFS_IDEMPOTENT" "$IDEMPOTENT")
    FORCE_ACTION=$(normalize_bool "RUSTFS_FORCE" "$FORCE_ACTION")
    PURGE_DATA=$(normalize_bool "RUSTFS_PURGE_DATA" "$PURGE_DATA")
    ROTATE_PLACEHOLDER_CREDS=$(normalize_bool "RUSTFS_ROTATE_PLACEHOLDER_CREDS" "$ROTATE_PLACEHOLDER_CREDS")

    CONSOLE_ENABLE=$(to_lower_ascii "$CONSOLE_ENABLE")
    case "$CONSOLE_ENABLE" in
        1|true|yes|on)  CONSOLE_ENABLE="true" ;;
        0|false|no|off) CONSOLE_ENABLE="false" ;;
        *) err "Invalid RUSTFS_CONSOLE_ENABLE value '$CONSOLE_ENABLE': expected 'true' or 'false'." "$EXIT_INVALID_ARGS" ;;
    esac

    OBS_LOG_LEVEL=$(to_lower_ascii "$OBS_LOG_LEVEL")
    case "$OBS_LOG_LEVEL" in
        error|info|debug|trace|off) ;;
        *) err "Invalid RUSTFS_OBS_LOGGER_LEVEL value '$OBS_LOG_LEVEL': expected 'error', 'info', 'debug', 'trace', or 'off'." "$EXIT_INVALID_ARGS" ;;
    esac

    DL_BASE_URL="${DL_BASE_URL%/}"
    if [[ -z "$DL_BASE_URL" || ! "$DL_BASE_URL" =~ ^https://[^[:space:][:cntrl:]\"\'\\\`\$]+$ ]]; then
        err "Invalid mirror URL '$DL_BASE_URL': must be a valid https:// URL." "$EXIT_INVALID_ARGS"
    fi

    if [[ -n "$EXPECTED_SHA256" ]]; then
        EXPECTED_SHA256=$(to_lower_ascii "$EXPECTED_SHA256")
        if [[ ! "$EXPECTED_SHA256" =~ ^[0-9a-f]{64}$ ]]; then
            err "Invalid expected SHA-256 '$EXPECTED_SHA256': must be 64 hexadecimal characters." "$EXIT_INVALID_ARGS"
        fi
    fi
}

# --- Terminal & Interactive Prompt Helpers ---
detect_tty() {
    if [[ "$NON_INTERACTIVE" == "1" ]]; then
        TTY_FD_AVAILABLE=0
        return
    fi
    if [[ -t 0 ]]; then
        TTY_FD_AVAILABLE=1
    elif [[ "$SCRIPT_IS_FILE" == "1" ]]; then
        # Script was invoked as a file on disk; stdin (fd 0) may carry piped answers (or /dev/null).
        TTY_FD_AVAILABLE=3
    elif [[ -r /dev/tty && -w /dev/tty ]] && (: </dev/tty) 2>/dev/null; then
        # Script was piped into bash (e.g. curl ... | sudo bash); read interactive answers from /dev/tty.
        TTY_FD_AVAILABLE=2
    else
        TTY_FD_AVAILABLE=0
    fi
}

prompt_read() {
    local prompt_text="$1"
    local default_val="${2:-}"
    local __resultvar="$3"
    local enable_readline="${4:-0}"
    local reply=""

    if [[ "$NON_INTERACTIVE" == "1" ]]; then
        printf -v "$__resultvar" '%s' "$default_val"
        return 0
    fi

    if [[ "$TTY_FD_AVAILABLE" -eq 1 ]]; then
        if [[ "$enable_readline" == "1" ]]; then
            read -r -e -p "$prompt_text" reply || reply="$default_val"
        else
            read -r -p "$prompt_text" reply || reply="$default_val"
        fi
    elif [[ "$TTY_FD_AVAILABLE" -eq 2 ]]; then
        if [[ "$enable_readline" == "1" ]]; then
            read -r -e -p "$prompt_text" reply </dev/tty || reply="$default_val"
        else
            read -r -p "$prompt_text" reply </dev/tty || reply="$default_val"
        fi
    elif [[ "$TTY_FD_AVAILABLE" -eq 3 ]]; then
        if ! IFS= read -r reply; then
            if [[ -z "$reply" ]]; then
                err "Interactive input is required, but no TTY is available (stdin reached EOF). Pass an explicit action and '--yes' (e.g., 'install --yes') for unattended execution." "$EXIT_INVALID_ARGS"
            fi
        fi
    else
        err "Interactive input is required, but no TTY is available. Pass an explicit action and '--yes' (e.g., 'install --yes') for unattended execution." "$EXIT_INVALID_ARGS"
    fi

    reply="${reply%$'\r'}"
    reply="${reply:-$default_val}"
    printf -v "$__resultvar" '%s' "$reply"
}

# --- Concurrency Lock ---
acquire_lock() {
    local lock_dir
    lock_dir=$(dirname "$LOCK_FILE")
    (umask 022 && mkdir -p "$lock_dir") 2>/dev/null || true
    if [[ -L "$LOCK_FILE" || -d "$LOCK_FILE" ]]; then
        err "Lock path '$LOCK_FILE' must not be a symbolic link or directory." "$EXIT_CONFLICT_ERR"
    fi
    if command -v flock >/dev/null 2>&1; then
        exec {LOCK_FD}>"$LOCK_FILE" || err "Cannot open lock file $LOCK_FILE."
        if ! flock -n "$LOCK_FD"; then
            err "Another instance of install_rustfs.sh is already running (lock: $LOCK_FILE)." "$EXIT_CONFLICT_ERR"
        fi
    fi
}

# --- Package Manager & Dependency Management ---
detect_pkg_manager() {
    local pm
    for pm in apt-get dnf yum zypper pacman apk; do
        if command -v "$pm" >/dev/null 2>&1; then
            PKG_MANAGER="$pm"
            return 0
        fi
    done
    PKG_MANAGER=""
}

format_pkg_install_hint() {
    local pkgs=("$@")
    case "$PKG_MANAGER" in
        apt-get) echo "sudo apt-get update && sudo apt-get install -y ${pkgs[*]}" ;;
        dnf)     echo "sudo dnf install -y ${pkgs[*]}" ;;
        yum)     echo "sudo yum install -y ${pkgs[*]}" ;;
        zypper)  echo "sudo zypper --non-interactive install ${pkgs[*]}" ;;
        pacman)  echo "sudo pacman -Syu --needed --noconfirm ${pkgs[*]}" ;;
        apk)     echo "sudo apk add --no-cache ${pkgs[*]}" ;;
        *)       echo "<your-package-manager> install ${pkgs[*]}" ;;
    esac
}

install_system_packages() {
    local pkgs=("$@")
    info "Installing missing system packages via ${PKG_MANAGER}: ${pkgs[*]}..."
    case "$PKG_MANAGER" in
        apt-get)
            DEBIAN_FRONTEND=noninteractive apt-get update -y &&
                DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${pkgs[@]}"
            ;;
        dnf)    dnf install -y "${pkgs[@]}" ;;
        yum)    yum install -y "${pkgs[@]}" ;;
        zypper) zypper --non-interactive install "${pkgs[@]}" ;;
        pacman) pacman -S --needed --noconfirm "${pkgs[@]}" || pacman -Syu --needed --noconfirm "${pkgs[@]}" ;;
        apk)    apk add --no-cache "${pkgs[@]}" ;;
        *)      err "Automatic dependency installation is not supported on this distribution. Please install manually: ${pkgs[*]}" "$EXIT_MISSING_DEPS" ;;
    esac
}

select_download_client() {
    DOWNLOAD_CMD=""
    WGET_IS_GNU=0
    if command -v curl >/dev/null 2>&1; then
        DOWNLOAD_CMD="curl"
    elif command -v wget >/dev/null 2>&1; then
        DOWNLOAD_CMD="wget"
        local wget_help=""
        wget_help=$(wget --help 2>&1 || true)
        if grep -q -- '--https-only' <<<"$wget_help"; then
            WGET_IS_GNU=1
        fi
    fi
}

ensure_dependencies() {
    detect_pkg_manager

    local core_cmds=(systemctl mktemp grep sort awk tr head cut tail sha256sum install stat)
    local missing_core=()
    local installable_pkgs=()
    local cmd

    for cmd in "${core_cmds[@]}"; do
        command -v "$cmd" >/dev/null 2>&1 || missing_core+=("$cmd")
    done
    if [[ ${#missing_core[@]} -ne 0 ]]; then
        err "Missing mandatory base OS utilities: ${missing_core[*]}. Ensure this is a systemd-based Linux host with coreutils installed." "$EXIT_MISSING_DEPS"
    fi

    select_download_client
    if [[ -z "$DOWNLOAD_CMD" ]]; then
        installable_pkgs+=("curl" "ca-certificates")
        if [[ "$PKG_MANAGER" == "zypper" ]]; then
            installable_pkgs+=("ca-certificates-mozilla")
        fi
    fi

    # Explicit unzip check with clear distro-specific installation guidance.
    if ! command -v unzip >/dev/null 2>&1; then
        installable_pkgs+=("unzip")
    fi

    if [[ ${#installable_pkgs[@]} -gt 0 ]]; then
        local hint
        hint=$(format_pkg_install_hint "${installable_pkgs[@]}")
        log_error "Missing required package(s): ${installable_pkgs[*]}"
        log_error "Please install them first using:"
        log_error "  $hint"

        if [[ "$INSTALL_DEPS" == "1" ]]; then
            install_system_packages "${installable_pkgs[@]}" || err "Failed to install required packages: ${installable_pkgs[*]}" "$EXIT_MISSING_DEPS"
        elif [[ "$NON_INTERACTIVE" == "0" && "$TTY_FD_AVAILABLE" -gt 0 && -n "$PKG_MANAGER" ]]; then
            local ans=""
            prompt_read "Would you like this script to install [${installable_pkgs[*]}] automatically now? [Y/n]: " "Y" ans
            if [[ "$ans" =~ ^[yY]([eE][sS])?$ ]]; then
                install_system_packages "${installable_pkgs[@]}" || err "Failed to install required packages: ${installable_pkgs[*]}" "$EXIT_MISSING_DEPS"
            else
                err "Required package(s) [${installable_pkgs[*]}] are not installed. Run '$hint' and retry." "$EXIT_MISSING_DEPS"
            fi
        else
            err "Required package(s) [${installable_pkgs[*]}] are missing. Run '$hint' first, or pass '--install-deps' to install automatically." "$EXIT_MISSING_DEPS"
        fi

        # Re-verify required binaries after installation.
        command -v unzip >/dev/null 2>&1 || err "'unzip' is still unavailable after package installation." "$EXIT_MISSING_DEPS"
        select_download_client
        if [[ -z "$DOWNLOAD_CMD" ]]; then
            err "Neither 'curl' nor 'wget' is available." "$EXIT_MISSING_DEPS"
        fi
    fi

    # Port inspection check (ss -> lsof -> netstat -> /proc/net/tcp fallback).
    for cmd in ss lsof netstat; do
        if command -v "$cmd" >/dev/null 2>&1; then
            PORT_CMD="$cmd"
            break
        fi
    done
    if [[ -z "$PORT_CMD" ]]; then
        if [[ -r /proc/net/tcp ]]; then
            PORT_CMD="procfs"
        else
            err "No port inspection mechanism found (ss/lsof/netstat or /proc/net/tcp)." "$EXIT_MISSING_DEPS"
        fi
    fi
}

# --- OS, Systemd & Architecture Pre-flight ---
version_ge() {
    local version="$1"
    local minimum="$2"
    [[ "$(printf '%s\n%s\n' "$minimum" "$version" | sort -V | head -n1)" == "$minimum" ]]
}

detect_glibc_version() {
    local version=""
    local gnu_libc=""

    if command -v getconf >/dev/null 2>&1; then
        gnu_libc=$(getconf GNU_LIBC_VERSION 2>/dev/null || true)
        version="${gnu_libc##* }"
    fi

    if [[ -z "$version" || "$version" == "$gnu_libc" ]]; then
        local ldd_line=""
        ldd_line=$(ldd --version 2>&1 | head -n1 || true)
        if grep -qiE 'glibc|gnu libc' <<<"$ldd_line"; then
            version=$(grep -oE '[0-9]+(\.[0-9]+)+' <<<"$ldd_line" | tail -n1 || true)
        fi
    fi

    echo "$version"
}

detect_systemd_major_version() {
    local ver=""
    ver=$(systemctl --version 2>/dev/null | head -n1 | awk '{print $2}' || true)
    ver="${ver%%[^0-9]*}"
    if [[ "$ver" =~ ^[0-9]+$ ]]; then
        echo "$ver"
    else
        echo "219"
    fi
}

run_preflight_checks() {
    if [[ ! -d /run/systemd/system ]]; then
        err "systemd does not appear to be running as PID 1 (/run/systemd/system missing). Use the official container image or standalone binary in non-systemd environments." "$EXIT_GENERAL_ERR"
    fi

    ensure_dependencies

    local raw_arch
    raw_arch=$(uname -m)
    case "$raw_arch" in
        x86_64|amd64)  ARCH="x86_64" ;;
        aarch64|arm64) ARCH="aarch64" ;;
        *) err "Unsupported CPU architecture: $raw_arch (supported: x86_64, aarch64)." "$EXIT_GENERAL_ERR" ;;
    esac

    local glibc_version
    glibc_version=$(detect_glibc_version)
    if [[ -n "$glibc_version" ]] && version_ge "$glibc_version" "$MIN_GLIBC_VERSION"; then
        LIBC_VARIANT="gnu"
        info "Detected Linux/$ARCH with glibc $glibc_version (>= $MIN_GLIBC_VERSION); selected GNU build."
    else
        LIBC_VARIANT="musl"
        info "Detected Linux/$ARCH (glibc: ${glibc_version:-none}); selected static MUSL build."
    fi
}

# --- Conflict Detection Against DEB/RPM Packages ---
check_package_manager_conflicts() {
    if command -v dpkg-query >/dev/null 2>&1; then
        local dpkg_state
        dpkg_state=$(dpkg-query -W -f='${Status}' rustfs 2>/dev/null || true)
        if [[ "$dpkg_state" == *"install ok installed"* ]]; then
            err "RustFS is already installed via DEB package (dpkg). Manage it with 'apt'/'dpkg' instead of install_rustfs.sh to avoid dual-service conflicts." "$EXIT_CONFLICT_ERR"
        fi
    fi
    if command -v rpm >/dev/null 2>&1; then
        if rpm -q rustfs >/dev/null 2>&1; then
            err "RustFS is already installed via RPM package. Manage it with 'dnf'/'yum'/'rpm' instead of install_rustfs.sh to avoid dual-service conflicts." "$EXIT_CONFLICT_ERR"
        fi
    fi
    # Note: On usrmerge distributions /lib is a symlink to /usr/lib, so PKG_DEB_SERVICE_FILE
    # aliases LEGACY_SERVICE_FILE. Only treat PKG_DEB_SERVICE_FILE as a package conflict when
    # /usr/bin/rustfs exists or the unit explicitly invokes /usr/bin/rustfs.
    if [[ -f "$PKG_BIN_PATH" ]] || { [[ -f "$PKG_DEB_SERVICE_FILE" ]] && grep -qE '^ExecStart=/usr/bin/rustfs([[:space:]]|$)' "$PKG_DEB_SERVICE_FILE" 2>/dev/null; }; then
        err "Detected existing package-managed RustFS files ($PKG_BIN_PATH). Remove the package installation first to avoid dual-service conflicts." "$EXIT_CONFLICT_ERR"
    fi
}

# --- Network & HTTP Helpers (HTTPS Enforced) ---
http_fetch() {
    local url="$1"
    local dest="$2"
    local max_time="${3:-600}"
    [[ "$url" == https://* ]] || err "Refusing non-HTTPS download URL: $url" "$EXIT_INVALID_ARGS"
    if [[ "$DOWNLOAD_CMD" == "curl" ]]; then
        curl --proto '=https' --tlsv1.2 -fsSL --connect-timeout 15 --max-time "$max_time" --retry 3 -o "$dest" "$url"
    elif [[ "$WGET_IS_GNU" == "1" ]]; then
        wget --https-only --secure-protocol=TLSv1_2 -q --timeout=30 --tries=3 -O "$dest" "$url"
    else
        wget -q -T 30 -O "$dest" "$url"
    fi
}

resolve_target_version() {
    if [[ "$TARGET_VERSION" != "latest" ]]; then
        local requested="${TARGET_VERSION#v}"
        if [[ -z "$requested" || ! "$requested" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9.]+)?$ ]]; then
            err "Invalid --version format '$TARGET_VERSION'. Expected SemVer such as 1.0.7." "$EXIT_INVALID_ARGS"
        fi
        RESOLVED_VERSION="$requested"
        return 0
    fi

    local meta_file="$TMP_DIR/latest.json"
    if http_fetch "$DEFAULT_VERSION_API_URL" "$meta_file" 20 2>/dev/null; then
        local ver rel_type
        ver=$(grep -oE '"version"[[:space:]]*:[[:space:]]*"[^"]+"' "$meta_file" | head -n1 | cut -d'"' -f4 || true)
        rel_type=$(grep -oE '"release_type"[[:space:]]*:[[:space:]]*"[^"]+"' "$meta_file" | head -n1 | cut -d'"' -f4 || true)
        ver="${ver#v}"
        if [[ "$rel_type" == "stable" && "$ver" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            RESOLVED_VERSION="$ver"
            info "Resolved latest stable RustFS version: v$RESOLVED_VERSION"
            return 0
        fi
    fi

    # Fallback: resolve GitHub Releases /releases/latest redirect header.
    if [[ "$DOWNLOAD_CMD" == "curl" ]]; then
        local effective_url tag
        effective_url=$(curl --proto '=https' --tlsv1.2 -fsSLI --connect-timeout 10 --max-time 20 -o /dev/null -w '%{url_effective}' "${DEFAULT_GH_RELEASES_URL}/latest" 2>/dev/null || true)
        tag="${effective_url##*/}"
        tag="${tag#v}"
        if [[ "$tag" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            RESOLVED_VERSION="$tag"
            info "Resolved latest stable RustFS version from GitHub Releases: v$RESOLVED_VERSION"
            return 0
        fi
    elif [[ "$DOWNLOAD_CMD" == "wget" && "$WGET_IS_GNU" == "1" ]]; then
        local effective_url tag
        effective_url=$(wget --https-only --secure-protocol=TLSv1_2 --timeout=15 --tries=2 --spider -S "${DEFAULT_GH_RELEASES_URL}/latest" 2>&1 | awk '/^[ \t]*[Ll]ocation:/ {loc=$2} END {gsub(/\r/, "", loc); print loc}' || true)
        tag="${effective_url##*/}"
        tag="${tag#v}"
        if [[ "$tag" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            RESOLVED_VERSION="$tag"
            info "Resolved latest stable RustFS version from GitHub Releases: v$RESOLVED_VERSION"
            return 0
        fi
    fi

    err "Unable to resolve the latest stable RustFS version automatically. Specify an explicit version with '--version <x.y.z>'." "$EXIT_CHECKSUM_ERR"
}

# --- Integrity Verification (CWE-494 Fail-Closed SHA-256) ---
lookup_expected_sha256() {
    local archive_name="$1"
    if [[ -n "$EXPECTED_SHA256" ]]; then
        echo "$EXPECTED_SHA256"
        return 0
    fi

    if [[ "$DL_BASE_URL" != "$DEFAULT_DL_BASE_URL" ]]; then
        info "Custom mirror specified without --expected-sha256; fetching official SHA-256 digest from trusted RustFS release channels..." >&2
    fi

    # Never allow an untrusted custom --mirror to self-attest its own SHA256SUMS.
    local sums_file="$TMP_DIR/SHA256SUMS"
    local candidate_urls=(
        "${DEFAULT_GH_RELEASES_URL}/download/${RESOLVED_VERSION}/SHA256SUMS"
        "${DEFAULT_GH_RELEASES_URL}/download/v${RESOLVED_VERSION}/SHA256SUMS"
        "${DEFAULT_DL_BASE_URL}/${RESOLVED_VERSION}/SHA256SUMS"
        "${DEFAULT_DL_BASE_URL}/v${RESOLVED_VERSION}/SHA256SUMS"
        "${DEFAULT_DL_BASE_URL}/SHA256SUMS"
        "${DEFAULT_DL_BASE_URL}/SHA256SUMS-v${RESOLVED_VERSION}"
    )

    local url digest=""
    for url in "${candidate_urls[@]}"; do
        rm -f "$sums_file"
        if http_fetch "$url" "$sums_file" 30 2>/dev/null; then
            digest=$(awk -v target="$archive_name" '
                { sub(/\r$/, "") }
                NF >= 2 {
                    file = $2
                    sub(/^\*/, "", file)
                    sub(/^\.\//, "", file)
                    if (file == target) {
                        print tolower($1)
                        exit
                    }
                }
            ' "$sums_file")
            if [[ "$digest" =~ ^[0-9a-f]{64}$ ]]; then
                info "Retrieved official SHA-256 digest from $url" >&2
                echo "$digest"
                return 0
            fi
        fi
    done

    err "Could not retrieve a valid SHA-256 checksum for '$archive_name' from official release channels. Refusing unverified binary installation (pass --expected-sha256 <hex> for air-gapped or custom mirrors)." "$EXIT_CHECKSUM_ERR"
}

download_and_verify_rustfs() {
    TMP_DIR=$(mktemp -d /tmp/rustfs-install.XXXXXXXXXX) || err "Failed to create secure temporary directory."
    chmod 0700 "$TMP_DIR"

    resolve_target_version

    PKG_FILENAME="rustfs-linux-${ARCH}-${LIBC_VARIANT}-v${RESOLVED_VERSION}.zip"
    PKG_URL="${DL_BASE_URL}/${PKG_FILENAME}"

    local expected_hash
    expected_hash=$(lookup_expected_sha256 "$PKG_FILENAME")

    local zip_dest="$TMP_DIR/$PKG_FILENAME"
    info "Downloading $PKG_FILENAME from $PKG_URL..."
    if ! http_fetch "$PKG_URL" "$zip_dest" 600; then
        if [[ "$DL_BASE_URL" != "$DEFAULT_DL_BASE_URL" ]]; then
            err "Failed to download $PKG_FILENAME from configured mirror ($PKG_URL)." "$EXIT_GENERAL_ERR"
        fi
        local gh_url_1="${DEFAULT_GH_RELEASES_URL}/download/${RESOLVED_VERSION}/${PKG_FILENAME}"
        local gh_url_2="${DEFAULT_GH_RELEASES_URL}/download/v${RESOLVED_VERSION}/${PKG_FILENAME}"
        log_error "Primary mirror download failed ($PKG_URL); falling back to GitHub Releases..."
        if ! http_fetch "$gh_url_1" "$zip_dest" 600; then
            http_fetch "$gh_url_2" "$zip_dest" 600 || err "Failed to download $PKG_FILENAME from all official mirrors." "$EXIT_GENERAL_ERR"
        fi
    fi

    local actual_hash
    actual_hash=$(sha256sum "$zip_dest" | awk '{print tolower($1)}')
    if [[ "$actual_hash" != "$expected_hash" ]]; then
        err "SHA-256 verification FAILED for $PKG_FILENAME! Expected: $expected_hash, Actual: $actual_hash. Aborting." "$EXIT_CHECKSUM_ERR"
    fi
    info "SHA-256 checksum verified: $actual_hash"

    mkdir -p "$TMP_DIR/pkg"
    # Extract strictly the top-level 'rustfs' member to prevent Zip-Slip path traversal.
    unzip -q "$zip_dest" rustfs -d "$TMP_DIR/pkg" || err "Failed to extract 'rustfs' binary from verified archive."
    RUSTFS_BIN_FOUND="$TMP_DIR/pkg/rustfs"
    [[ -f "$RUSTFS_BIN_FOUND" && ! -L "$RUSTFS_BIN_FOUND" ]] || err "Extracted 'rustfs' binary is missing or is a symbolic link."
    chmod 0755 "$RUSTFS_BIN_FOUND"

    # Stage a 0700 root-only smoke-test binary in the target bin directory (supports CIS noexec /tmp).
    local bin_dir ver_out
    bin_dir=$(dirname "$RUSTFS_BIN_PATH")
    (umask 022 && mkdir -p "$bin_dir") || err "Failed to create binary directory '$bin_dir'."
    SMOKE_BIN_PATH=$(mktemp "${bin_dir}/.rustfs-smoke.XXXXXXXXXX") || err "Failed to create smoke-test binary in '$bin_dir'."
    install -m 0700 -o root -g root "$RUSTFS_BIN_FOUND" "$SMOKE_BIN_PATH" || err "Failed to stage smoke-test binary."
    restore_selinux_context "$SMOKE_BIN_PATH"
    ver_out=$("$SMOKE_BIN_PATH" --version 2>&1) || {
        rm -f "$SMOKE_BIN_PATH" 2>/dev/null || true
        SMOKE_BIN_PATH=""
        err "Downloaded rustfs binary failed ABI smoke check (--version): $ver_out"
    }
    SUPPORTS_SEPARATE_ADMIN_LISTENER=0
    if binary_supports_separate_admin "$SMOKE_BIN_PATH"; then
        SUPPORTS_SEPARATE_ADMIN_LISTENER=1
    fi
    rm -f "$SMOKE_BIN_PATH" 2>/dev/null || true
    SMOKE_BIN_PATH=""
    info "Verified binary execution: $(printf '%s' "$ver_out" | head -n1)"
}

binary_supports_separate_admin() {
    local server_help
    server_help=$("$1" server --help 2>/dev/null) || return 2
    grep -qE '^[[:space:]]+--admin-legacy-on-s3([[:space:]]|$)' <<<"$server_help"
}

atomic_replace_file() {
    local src="$1"
    local dest="$2"
    if [[ -d "$dest" && ! -L "$dest" ]]; then
        rm -f "$src" 2>/dev/null || true
        err "Target file path '$dest' is an existing directory." "$EXIT_GENERAL_ERR"
    fi
    if mv -fT "$src" "$dest" 2>/dev/null; then
        return 0
    fi
    if [[ -L "$dest" ]]; then
        rm -f "$dest" || {
            rm -f "$src" 2>/dev/null || true
            err "Failed to replace symbolic link at '$dest'."
        }
    fi
    if [[ -d "$dest" ]]; then
        rm -f "$src" 2>/dev/null || true
        err "Target file path '$dest' is an existing directory." "$EXIT_GENERAL_ERR"
    fi
    mv -f "$src" "$dest" || {
        rm -f "$src" 2>/dev/null || true
        err "Failed to atomically install '$dest'."
    }
}

safe_rm_rf_dir() {
    local target="$1"
    local rm_help=""
    rm_help=$(rm --help 2>&1 || true)
    if grep -q -- '--one-file-system' <<<"$rm_help"; then
        rm -rf --one-file-system -- "$target"
    else
        rm -rf -- "$target"
    fi
}

install_rustfs_binary_atomic() {
    local bin_dir staged_bin
    bin_dir=$(dirname "$RUSTFS_BIN_PATH")
    (umask 022 && mkdir -p "$bin_dir") || err "Failed to create binary directory '$bin_dir'."
    staged_bin=$(mktemp "${bin_dir}/.rustfs-bin.XXXXXXXXXX") || err "Failed to create staging file in '$bin_dir'."
    install -m 0755 -o root -g root "$RUSTFS_BIN_FOUND" "$staged_bin" || {
        rm -f "$staged_bin"
        err "Failed to stage binary at $staged_bin."
    }
    atomic_replace_file "$staged_bin" "$RUSTFS_BIN_PATH"
    restore_selinux_context "$RUSTFS_BIN_PATH"
    info "Installed verified binary at $RUSTFS_BIN_PATH"
}

# --- Port & Network Validation ---
validate_bind_host() {
    local host="$1"
    local option="$2"
    if [[ "$host" =~ ^\[([0-9a-fA-F:.]+)\]$ ]]; then
        [[ "${BASH_REMATCH[1]}" == *:*:* ]] || err "Invalid bracketed IPv6 address for $option." "$EXIT_INVALID_ARGS"
    elif [[ "$host" == *:*:* ]]; then
        [[ "$host" =~ ^[0-9a-fA-F:.]+$ ]] || err "Invalid IPv6 address for $option." "$EXIT_INVALID_ARGS"
    elif [[ "$host" == *:* || ! "$host" =~ ^[0-9a-zA-Z._-]+$ ]]; then
        err "Invalid address for $option: provide a host without a port." "$EXIT_INVALID_ARGS"
    fi
}

format_listen_addr() {
    local host="$1"
    local port="$2"
    if [[ -z "$host" ]]; then
        printf ':%s' "$port"
    elif [[ "$host" == *:* && "$host" != \[*\] ]]; then
        printf '[%s]:%s' "$host" "$port"
    else
        printf '%s:%s' "$host" "$port"
    fi
}

format_connectable_endpoint_addr() {
    local host="$1"
    local port="$2"
    case "$host" in
        ""|"0.0.0.0") host="127.0.0.1" ;;
        "::"|"[::]")  host="[::1]" ;;
    esac
    format_listen_addr "$host" "$port"
}

validate_port_number() {
    local port="$1"
    [[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] || err "Invalid port '$port': must be a decimal integer between 1 and 65535 without leading zeros." "$EXIT_INVALID_ARGS"
    (( 10#$port >= 1 && 10#$port <= 65535 )) || err "Invalid port '$port': must be between 1 and 65535." "$EXIT_INVALID_ARGS"
}

port_in_use_procfs() {
    local port="$1" allowed_pid="${2:-}" require_owner="${3:-0}"
    local hex_port owned_inodes=""
    hex_port=$(printf '%04X' "$((10#$port))")
    if [[ "$allowed_pid" =~ ^[1-9][0-9]*$ ]]; then
        owned_inodes=$(
            find "/proc/$allowed_pid/fd" -maxdepth 1 -type l -exec readlink -z -- {} + 2>/dev/null |
                awk 'BEGIN { RS = "\0" } /^socket:\[[0-9]+\]$/ { print substr($0, 9, length($0) - 9) }' || true
        )
    fi

    local listening
    local -a tables=(/proc/net/tcp)
    [[ ! -e /proc/net/tcp6 ]] || tables+=(/proc/net/tcp6)
    listening=$(awk -v hp="$hex_port" -v owned="$owned_inodes" -v require_owner="$require_owner" '
        BEGIN {
            count = split(owned, inodes)
            for (i = 1; i <= count; i++) owner[inodes[i]] = 1
        }
        $4 == "0A" {
            split($2, addr, ":")
            if (toupper(addr[2]) == hp && (($10 in owner) == require_owner)) found = 1
        }
        END { if (found) print 1 }
    ' "${tables[@]}") || return 2
    [[ "$listening" == "1" ]]
}

check_port_available() {
    local port="$1" allowed_pid="${2:-}" listener="$3"
    validate_port_number "$port"

    if [[ "$allowed_pid" =~ ^[1-9][0-9]*$ ]]; then
        local result=0
        port_in_use_procfs "$port" "$allowed_pid" || result=$?
        case "$result" in
            0) err "TCP port $port is already in use by another listener on this host. Free the port or change $listener." "$EXIT_CONFLICT_ERR" ;;
            1) info "TCP port $port is available or belongs to the running rustfs.service." ;;
            *) err "Could not verify ownership of TCP port $port before stopping rustfs.service." "$EXIT_CONFLICT_ERR" ;;
        esac
        return
    fi

    local occupied=0
    case "$PORT_CMD" in
        ss)
            if ss -ltn "( sport = :$port )" 2>/dev/null | awk 'NR > 1 { found = 1 } END { exit(found ? 0 : 1) }'; then
                occupied=1
            fi
            ;;
        lsof)
            if lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
                occupied=1
            fi
            ;;
        netstat)
            if netstat -ltn 2>/dev/null | awk -v p="$port" 'NR > 2 && $4 ~ ("(^|:)" p "$") { found = 1 } END { exit(found ? 0 : 1) }'; then
                occupied=1
            fi
            ;;
        procfs)
            if port_in_use_procfs "$port"; then
                occupied=1
            fi
            ;;
    esac

    [[ "$occupied" -eq 1 ]] && err "TCP port $port is already in use on this host. Free the port or change $listener." "$EXIT_CONFLICT_ERR"
    info "TCP port $port is available."
}

# --- Cryptographic Credential Generation & Validation (CWE-798) ---
generate_random_token() {
    local charset="$1"
    local length="$2"
    [[ -r /dev/urandom ]] || err "/dev/urandom is not readable; cannot generate cryptographic credentials."
    local token="" chunk="" attempts=0
    while (( ${#token} < length && attempts < 16 )); do
        chunk=$(head -c 4096 /dev/urandom | LC_ALL=C tr -dc "$charset" || true)
        token+="$chunk"
        attempts=$((attempts + 1))
    done
    token="${token:0:$length}"
    [[ "${#token}" -eq "$length" ]] || err "Failed to gather sufficient entropy for credential generation."
    printf '%s' "$token"
}

is_placeholder_or_default_credential() {
    local val="$1"
    local lower
    lower=$(to_lower_ascii "$val")
    case "$lower" in
        ""|"rustfs"|"rustfsadmin"|"rustfs@test"|"minio"|"minioadmin"|"<your access key>"|"<your secret key>"|"<changeme>"|"changeme"|"replace_with_unique_access_key"|"replace_with_unique_secret_key"|"admin"|"administrator"|"password"|"root"|"12345678"|"1234567890123456")
            return 0
            ;;
    esac
    return 1
}

has_placeholder_or_default_credentials() {
    local ak="$1"
    local sk="$2"
    if is_placeholder_or_default_credential "$ak" || is_placeholder_or_default_credential "$sk"; then
        return 0
    fi
    return 1
}

is_forbidden_credential() {
    local val="$1"
    if is_placeholder_or_default_credential "$val"; then
        return 0
    fi
    # Reject control characters (newlines, tabs, NUL), pure whitespace, or non-ASCII bytes while
    # allowing all printable ASCII S3 secret characters (!, #, %, $, *, (, ), quotes, etc.).
    if [[ "$val" =~ [[:cntrl:]] ]] || [[ ! "$val" =~ [^[:space:]] ]] || [[ ! "$val" =~ ^[[:print:]]+$ ]]; then
        return 0
    fi
    return 1
}

escape_env_double_quoted() {
    local val="$1" out="" i ch
    local n="${#val}"
    for (( i = 0; i < n; i++ )); do
        ch="${val:i:1}"
        case "$ch" in
            \\|\"|\$|\`) out+="\\${ch}" ;;
            *) out+="$ch" ;;
        esac
    done
    printf '%s' "$out"
}

format_credentials_env_value() {
    local val="$1"
    if [[ "$val" =~ ^[A-Za-z0-9_./+=:@-]+$ ]]; then
        printf '%s' "$val"
    else
        printf '"%s"' "$(escape_env_double_quoted "$val")"
    fi
}

read_single_line_secret_file() {
    local file_path="$1"
    local flag_name="$2"
    [[ -r "$file_path" ]] || err "Cannot read $flag_name '$file_path'." "$EXIT_INVALID_ARGS"
    [[ -f "$file_path" || -p "$file_path" ]] || err "$flag_name '$file_path' must be a regular file or FIFO." "$EXIT_INVALID_ARGS"

    local line1="" extra_line=""
    if ! IFS= read -r -n 4096 line1 <"$file_path"; then
        [[ -n "$line1" ]] || err "$flag_name '$file_path' is empty." "$EXIT_INVALID_ARGS"
    fi
    line1="${line1%$'\r'}"
    # Reject multi-line files containing a second non-empty line.
    if [[ -f "$file_path" ]]; then
        extra_line=$(tail -n +2 "$file_path" 2>/dev/null | tr -d '\r\n' || true)
        if [[ -n "$extra_line" ]]; then
            err "$flag_name '$file_path' must contain a single-line credential value." "$EXIT_INVALID_ARGS"
        fi
    fi
    printf '%s' "$line1"
}

resolve_and_validate_credentials() {
    local ak="" sk="" generated=0

    if [[ -n "$INPUT_ACCESS_KEY_FILE" ]]; then
        ak=$(read_single_line_secret_file "$INPUT_ACCESS_KEY_FILE" "--access-key-file")
    elif [[ -n "$INPUT_ACCESS_KEY" ]]; then
        ak="$INPUT_ACCESS_KEY"
    fi

    if [[ -n "$INPUT_SECRET_KEY_FILE" ]]; then
        sk=$(read_single_line_secret_file "$INPUT_SECRET_KEY_FILE" "--secret-key-file")
    elif [[ -n "$INPUT_SECRET_KEY" ]]; then
        sk="$INPUT_SECRET_KEY"
    fi

    if [[ "$CUSTOM_CREDS_SPECIFIED" == "0" && -z "$ak" && -z "$sk" ]]; then
        ak=$(generate_random_token 'A-Z0-9' 20)
        sk=$(generate_random_token 'A-Za-z0-9_-' 40)
        generated=1
        info "Generated cryptographically random administrator credentials."
    elif [[ -z "$ak" || -z "$sk" ]]; then
        err "Both access key and secret key must be non-empty and provided together when specifying custom credentials." "$EXIT_INVALID_ARGS"
    fi

    (( ${#ak} >= 8 )) || err "Access key must be at least 8 characters long." "$EXIT_INVALID_ARGS"
    (( ${#sk} >= 16 )) || err "Secret key must be at least 16 characters long." "$EXIT_INVALID_ARGS"
    [[ "$ak" != "$sk" ]] || err "Access key and secret key must not be identical." "$EXIT_INVALID_ARGS"
    if is_forbidden_credential "$ak"; then
        err "Access key is a forbidden default/placeholder or contains control/non-ASCII characters." "$EXIT_INVALID_ARGS"
    fi
    if is_forbidden_credential "$sk"; then
        err "Secret key is a forbidden default/placeholder or contains control/non-ASCII characters." "$EXIT_INVALID_ARGS"
    fi

    FINAL_ACCESS_KEY="$ak"
    FINAL_SECRET_KEY="$sk"
    CREDENTIALS_WERE_GENERATED="$generated"
}

# --- Unprivileged System User & Directory Provisioning (CWE-250) ---
resolve_nologin_shell() {
    local candidate
    for candidate in /usr/sbin/nologin /sbin/nologin /bin/false /usr/bin/false; do
        if [[ -x "$candidate" ]]; then
            echo "$candidate"
            return 0
        fi
    done
    echo "/bin/false"
}

group_exists() {
    local grp="$1"
    if command -v getent >/dev/null 2>&1; then
        getent group "$grp" >/dev/null 2>&1
    else
        grep -qE "^${grp}:" /etc/group 2>/dev/null
    fi
}

user_exists() {
    local usr="$1"
    if command -v getent >/dev/null 2>&1; then
        getent passwd "$usr" >/dev/null 2>&1
    else
        id -u "$usr" >/dev/null 2>&1
    fi
}

ensure_rustfs_system_user() {
    local nologin_shell
    nologin_shell=$(resolve_nologin_shell)

    if ! group_exists "$RUSTFS_GROUP"; then
        if command -v groupadd >/dev/null 2>&1; then
            groupadd --system "$RUSTFS_GROUP" || err "Failed to create system group '$RUSTFS_GROUP'."
        elif command -v addgroup >/dev/null 2>&1; then
            addgroup -S "$RUSTFS_GROUP" || err "Failed to create system group '$RUSTFS_GROUP'."
        else
            err "Neither 'groupadd' nor 'addgroup' is available to create '$RUSTFS_GROUP'." "$EXIT_MISSING_DEPS"
        fi
        info "Created unprivileged system group '$RUSTFS_GROUP'."
    fi

    if ! user_exists "$RUSTFS_USER"; then
        if command -v useradd >/dev/null 2>&1; then
            useradd --system \
                --gid "$RUSTFS_GROUP" \
                --home-dir "$RUSTFS_WORK_DIR" \
                --no-create-home \
                --shell "$nologin_shell" \
                --comment "RustFS Object Storage Daemon" \
                "$RUSTFS_USER" || err "Failed to create system user '$RUSTFS_USER'."
        elif command -v adduser >/dev/null 2>&1; then
            adduser -S -D -H -h "$RUSTFS_WORK_DIR" -s "$nologin_shell" -G "$RUSTFS_GROUP" "$RUSTFS_USER" ||
                err "Failed to create system user '$RUSTFS_USER'."
        else
            err "Neither 'useradd' nor 'adduser' is available to create '$RUSTFS_USER'." "$EXIT_MISSING_DEPS"
        fi
        info "Created unprivileged system user '$RUSTFS_USER' (shell: $nologin_shell)."
    fi

    local uid
    uid=$(id -u "$RUSTFS_USER" 2>/dev/null || echo "0")
    if [[ "$uid" == "0" ]]; then
        err "System user '$RUSTFS_USER' must not have UID 0." "$EXIT_GENERAL_ERR"
    fi
}

run_as_rustfs_user() {
    if command -v runuser >/dev/null 2>&1; then
        runuser -u "$RUSTFS_USER" -- "$@"
    else
        local cmd_str="exec" arg escaped i n ch
        for arg in "$@"; do
            escaped=""
            n="${#arg}"
            for (( i = 0; i < n; i++ )); do
                ch="${arg:i:1}"
                if [[ "$ch" == "'" ]]; then
                    escaped+="'\\''"
                else
                    escaped+="$ch"
                fi
            done
            cmd_str+=" '${escaped}'"
        done
        su -s /bin/sh -c "$cmd_str" "$RUSTFS_USER"
    fi
}

restore_selinux_context() {
    local target_path="$1"
    local recursive="${2:-0}"
    if command -v selinuxenabled >/dev/null 2>&1 && selinuxenabled 2>/dev/null; then
        if command -v restorecon >/dev/null 2>&1; then
            if [[ "$recursive" == "1" ]]; then
                restorecon -FR "$target_path" >/dev/null 2>&1 || true
            else
                restorecon -F "$target_path" >/dev/null 2>&1 || true
            fi
        fi
    fi
}

canonicalize_path_lexical() {
    local path="$1"
    local IFS='/'
    local parts=() stack=() part
    read -r -a parts <<<"$path"
    if (( ${#parts[@]} > 0 )); then
        for part in "${parts[@]}"; do
            if [[ -z "$part" || "$part" == "." ]]; then
                continue
            elif [[ "$part" == ".." ]]; then
                if (( ${#stack[@]} > 1 )); then
                    stack=("${stack[@]:0:${#stack[@]}-1}")
                else
                    stack=()
                fi
            else
                stack+=("$part")
            fi
        done
    fi
    if (( ${#stack[@]} == 0 )); then
        echo "/"
    else
        printf '/%s' "${stack[@]}"
        echo ""
    fi
}

canonicalize_storage_path() {
    local raw_path="$1"
    if command -v realpath >/dev/null 2>&1 && realpath -m -- / >/dev/null 2>&1; then
        realpath -m -- "$raw_path"
        return 0
    fi
    # Fallback when 'realpath -m' is unavailable (e.g. BusyBox): resolve symlinks on deepest existing prefix.
    if command -v readlink >/dev/null 2>&1 && readlink -f / >/dev/null 2>&1; then
        local prefix="$raw_path" suffix="" base resolved_prefix
        while [[ ! -e "$prefix" && "$prefix" != "/" && -n "$prefix" ]]; do
            base="${prefix##*/}"
            if [[ -n "$suffix" ]]; then
                suffix="${base}/${suffix}"
            else
                suffix="$base"
            fi
            prefix="${prefix%/*}"
            [[ -n "$prefix" ]] || prefix="/"
        done
        if resolved_prefix=$(readlink -f "$prefix" 2>/dev/null) && [[ -n "$resolved_prefix" ]]; then
            if [[ -n "$suffix" ]]; then
                canonicalize_path_lexical "${resolved_prefix%/}/${suffix}"
            else
                canonicalize_path_lexical "$resolved_prefix"
            fi
            return 0
        fi
    fi
    canonicalize_path_lexical "$raw_path"
}

assert_not_protected_storage_path() {
    local check_path="$1"
    local label="$2"
    case "$check_path" in
        /|/opt|/srv|/var|/var/log|/var/lib|/mnt|/media)
            err "$label '$check_path' points to a top-level OS directory; choose a dedicated subdirectory such as /data/rustfs0." "$EXIT_INVALID_ARGS"
            ;;
        /bin|/bin/*|/sbin|/sbin/*|/lib|/lib/*|/lib64|/lib64/*|/boot|/boot/*|/efi|/efi/*|/dev|/dev/*|/proc|/proc/*|/sys|/sys/*|/etc|/etc/*|/usr|/usr/*|/run|/run/*|/var/run|/var/run/*|/var/lock|/var/lock/*)
            err "$label '$check_path' resides inside a protected OS system directory; choose a dedicated data/log path such as /data/rustfs0." "$EXIT_INVALID_ARGS"
            ;;
        /tmp|/tmp/*|/var/tmp|/var/tmp/*)
            err "$label '$check_path' cannot reside under /tmp or /var/tmp because systemd PrivateTmp=true isolates those paths." "$EXIT_INVALID_ARGS"
            ;;
        /home|/home/*|/root|/root/*)
            err "$label '$check_path' cannot reside under /home or /root because systemd ProtectHome=true isolates user home directories." "$EXIT_INVALID_ARGS"
            ;;
    esac
}

validate_safe_storage_path() {
    local raw_path="$1"
    local label="$2"

    [[ -n "$raw_path" ]] || err "No $label path provided." "$EXIT_INVALID_ARGS"
    [[ "$raw_path" == /* ]] || err "$label '$raw_path' must be an absolute path starting with '/'." "$EXIT_INVALID_ARGS"
    if [[ "$raw_path" =~ [[:space:][:cntrl:]\"\'\\\`\$%\;#] ]]; then
        err "$label '$raw_path' must not contain whitespace, control characters, '%', ';', '#', quotes, or shell metacharacters." "$EXIT_INVALID_ARGS"
    fi
    if [[ "$raw_path" =~ (^|/)\.\.(/|$) ]]; then
        err "$label '$raw_path' must not contain '..' parent traversal segments." "$EXIT_INVALID_ARGS"
    fi
    if [[ -L "$raw_path" ]]; then
        err "$label '$raw_path' must not be a symbolic link." "$EXIT_INVALID_ARGS"
    fi

    local lexical canonical
    lexical=$(canonicalize_path_lexical "$raw_path")
    assert_not_protected_storage_path "$lexical" "$label"

    canonical=$(canonicalize_storage_path "$raw_path") || err "Failed to canonicalize $label '$raw_path'." "$EXIT_INVALID_ARGS"
    assert_not_protected_storage_path "$canonical" "$label"

    printf '%s' "$canonical"
}

prepare_owned_directory_as_rustfs() {
    local target_dir="$1"
    local label="$2"
    local migrate_root_owned="${3:-0}"

    local parent_dir
    parent_dir=$(dirname "$target_dir")
    if [[ ! -d "$parent_dir" ]]; then
        (umask 022 && mkdir -p "$parent_dir") || err "Failed to create parent directory '$parent_dir' for $label."
    fi

    # Initiate directory creation as the unprivileged rustfs sub-user when parent permissions allow;
    # otherwise create the leaf directory owned by rustfs:rustfs with mode 0750.
    if [[ ! -e "$target_dir" && ! -L "$target_dir" ]]; then
        if ! run_as_rustfs_user mkdir -m 0750 "$target_dir" 2>/dev/null; then
            install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$target_dir" ||
                err "Failed to create $label '$target_dir'."
        fi
    else
        [[ -d "$target_dir" && ! -L "$target_dir" ]] || err "$label '$target_dir' exists and is not a regular directory."
        chown -h "${RUSTFS_USER}:${RUSTFS_GROUP}" "$target_dir" || err "Failed to set ownership on '$target_dir'."
        chmod 0750 "$target_dir" || err "Failed to set permissions on '$target_dir'."
        if [[ "$migrate_root_owned" == "1" ]]; then
            # Migrate without following symlinks (-RP) when transitioning from a legacy User=root unit.
            chown -RP "${RUSTFS_USER}:${RUSTFS_GROUP}" "$target_dir" ||
                err "Failed to migrate ownership of existing files in '$target_dir' to ${RUSTFS_USER}:${RUSTFS_GROUP}."
        fi
    fi

    restore_selinux_context "$target_dir" "$migrate_root_owned"

    # Execute a real create/delete probe strictly as the unprivileged rustfs sub-user.
    local probe_file="${target_dir}/.rustfs-perm-probe.$$"
    if ! (run_as_rustfs_user touch "$probe_file" && run_as_rustfs_user rm -f "$probe_file") 2>/dev/null; then
        run_as_rustfs_user rm -f "$probe_file" 2>/dev/null || true
        err "Unprivileged user '$RUSTFS_USER' cannot traverse or write to $label '$target_dir'. Ensure every parent directory grants traverse (+x) permission." "$EXIT_GENERAL_ERR"
    fi

    info "$label ready and verified writable by '${RUSTFS_USER}:${RUSTFS_GROUP}': $target_dir"
}

resolve_backing_device_id() {
    local target="$1"
    local probe="$target"
    while [[ ! -e "$probe" && "$probe" != "/" ]]; do
        probe=$(dirname "$probe")
    done
    stat -c '%d' "$probe" 2>/dev/null || echo ""
}

expand_numeric_ellipsis_paths() {
    local expr="$1"
    # Iteratively expand one or more numeric {start...end} ranges (preserving leading-zero padding
    # such as {01...04} and multi-segment expressions such as /data/rustfs{1...2}/vol{1...2}).
    # Fails closed with EXIT_INVALID_ARGS on malformed or non-numeric braces.
    local queue=("$expr")
    local next_queue=()
    local item prefix start_s end_s suffix start_n end_n count pad_width i formatted
    local has_braces=1

    while (( has_braces == 1 )); do
        has_braces=0
        next_queue=()
        for item in "${queue[@]}"; do
            if [[ "$item" == *"{"* || "$item" == *"}"* ]]; then
                has_braces=1
                if [[ ! "$item" =~ ^([^{}]*)\{([0-9]+)\.\.\.([0-9]+)\}(.*)$ ]]; then
                    err "Unsupported or malformed brace volume expression '$expr': expected numeric '{start...end}' range(s)." "$EXIT_INVALID_ARGS"
                fi
                prefix="${BASH_REMATCH[1]}"
                start_s="${BASH_REMATCH[2]}"
                end_s="${BASH_REMATCH[3]}"
                suffix="${BASH_REMATCH[4]}"

                pad_width=0
                if [[ "$start_s" == 0* && "${#start_s}" -gt 1 ]]; then
                    if (( ${#start_s} > ${#end_s} )); then
                        err "Invalid zero-padded ellipsis range in '$expr': use matching width such as '{01...04}'." "$EXIT_INVALID_ARGS"
                    fi
                    pad_width="${#end_s}"
                elif [[ "$end_s" == 0* && "${#end_s}" -gt 1 ]]; then
                    err "Invalid zero-padded ellipsis range in '$expr': pad the start index as well (e.g. '{01...04}')." "$EXIT_INVALID_ARGS"
                fi

                start_n=$((10#$start_s))
                end_n=$((10#$end_s))
                if (( end_n < start_n )); then
                    err "Ellipsis volume range in '$expr' has end ($end_n) < start ($start_n)." "$EXIT_INVALID_ARGS"
                fi
                count=$((end_n - start_n + 1))
                if (( count > 256 || (${#next_queue[@]} + count) > 256 )); then
                    err "Ellipsis volume range '$expr' exceeds the 256-volume limit." "$EXIT_INVALID_ARGS"
                fi
                for (( i = start_n; i <= end_n; i++ )); do
                    if (( pad_width > 0 )); then
                        printf -v formatted '%0*d' "$pad_width" "$i"
                    else
                        formatted="$i"
                    fi
                    next_queue+=("${prefix}${formatted}${suffix}")
                done
            else
                if (( (${#next_queue[@]} + 1) > 256 )); then
                    err "Ellipsis volume range '$expr' exceeds the 256-volume limit." "$EXIT_INVALID_ARGS"
                fi
                next_queue+=("$item")
            fi
        done
        queue=("${next_queue[@]}")
    done

    for item in "${queue[@]}"; do
        printf '%s\n' "$item"
    done
}

extract_local_path_from_volume_url() {
    local tok="$1"
    if [[ ! "$tok" =~ ^https?://[!-~]+$ ]] || [[ "$tok" =~ (^|/)\.\.(/|$) ]] || [[ "$tok" =~ [\?#] ]]; then
        err "Invalid distributed volume URL '$tok'." "$EXIT_INVALID_ARGS"
    fi
    if [[ ! "$tok" =~ ^https?://([^/]+)(/.+)$ ]]; then
        err "Distributed volume URL '$tok' must include an explicit local directory path (e.g. http://node1:9000/data/rustfs0)." "$EXIT_INVALID_ARGS"
    fi
    local authority="${BASH_REMATCH[1]}"
    local url_path="${BASH_REMATCH[2]}"
    if [[ "$authority" == *"{"* || "$authority" == *"}"* ]]; then
        expand_numeric_ellipsis_paths "$authority" >/dev/null
    fi
    printf '%s' "$url_path"
}

prepare_and_validate_volumes() {
    local raw_volumes="$1"
    local migrate_existing="${2:-0}"
    local prepare_dirs="${3:-1}"
    local check_distinct_disks="${4:-1}"

    [[ -n "$raw_volumes" ]] || err "No data volume path provided." "$EXIT_INVALID_ARGS"
    if [[ "$raw_volumes" =~ [[:cntrl:]\"\'\\\`\$%\;#] ]]; then
        err "Volume specification '$raw_volumes' contains control characters, '%', ';', '#', quotes, or shell metacharacters." "$EXIT_INVALID_ARGS"
    fi

    local tokens=()
    read -r -a tokens <<<"$raw_volumes"
    [[ ${#tokens[@]} -gt 0 ]] || err "No data volume path provided." "$EXIT_INVALID_ARGS"

    local normalized_tokens=()
    local rw_paths=()
    local direct_local_paths=()
    local all_prepare_paths=()
    local tok url_local_expr clean_path expanded_list exp_p existing_p dup_found

    for tok in "${tokens[@]}"; do
        if [[ "$tok" =~ ^https?:// ]]; then
            url_local_expr=$(extract_local_path_from_volume_url "$tok")
            if [[ "$url_local_expr" == *"{"* || "$url_local_expr" == *"}"* ]]; then
                expanded_list=$(expand_numeric_ellipsis_paths "$url_local_expr")
                while IFS= read -r exp_p; do
                    [[ -n "$exp_p" ]] || continue
                    clean_path=$(validate_safe_storage_path "$exp_p" "Distributed volume local directory")
                    dup_found=0
                    if (( ${#all_prepare_paths[@]} > 0 )); then
                        for existing_p in "${all_prepare_paths[@]}"; do
                            [[ "$existing_p" == "$clean_path" ]] && { dup_found=1; break; }
                        done
                    fi
                    if (( dup_found == 0 )); then
                        all_prepare_paths+=("$clean_path")
                        rw_paths+=("$clean_path")
                    fi
                done <<<"$expanded_list"
            else
                clean_path=$(validate_safe_storage_path "$url_local_expr" "Distributed volume local directory")
                dup_found=0
                if (( ${#all_prepare_paths[@]} > 0 )); then
                    for existing_p in "${all_prepare_paths[@]}"; do
                        [[ "$existing_p" == "$clean_path" ]] && { dup_found=1; break; }
                    done
                fi
                if (( dup_found == 0 )); then
                    all_prepare_paths+=("$clean_path")
                    rw_paths+=("$clean_path")
                fi
            fi
            normalized_tokens+=("$tok")
        elif [[ "$tok" == *"{"* || "$tok" == *"}"* ]]; then
            if [[ "$tok" != /* || "$tok" =~ (^|/)\.\.(/|$) ]]; then
                err "Invalid local ellipsis volume specification '$tok'." "$EXIT_INVALID_ARGS"
            fi
            expanded_list=$(expand_numeric_ellipsis_paths "$tok")
            while IFS= read -r exp_p; do
                [[ -n "$exp_p" ]] || continue
                clean_path=$(validate_safe_storage_path "$exp_p" "Data directory")
                direct_local_paths+=("$clean_path")
                dup_found=0
                if (( ${#all_prepare_paths[@]} > 0 )); then
                    for existing_p in "${all_prepare_paths[@]}"; do
                        [[ "$existing_p" == "$clean_path" ]] && { dup_found=1; break; }
                    done
                fi
                if (( dup_found == 0 )); then
                    all_prepare_paths+=("$clean_path")
                    rw_paths+=("$clean_path")
                fi
            done <<<"$expanded_list"
            normalized_tokens+=("$tok")
        else
            clean_path=$(validate_safe_storage_path "$tok" "Data directory")
            direct_local_paths+=("$clean_path")
            normalized_tokens+=("$clean_path")
            dup_found=0
            if (( ${#all_prepare_paths[@]} > 0 )); then
                for existing_p in "${all_prepare_paths[@]}"; do
                    [[ "$existing_p" == "$clean_path" ]] && { dup_found=1; break; }
                done
            fi
            if (( dup_found == 0 )); then
                all_prepare_paths+=("$clean_path")
                rw_paths+=("$clean_path")
            fi
        fi
    done

    # Pre-flight check: RustFS requires distinct backing block devices for multi-volume local erasure sets.
    if (( ${#direct_local_paths[@]} > 1 )) && [[ "${RUSTFS_UNSAFE_BYPASS_DISK_CHECK:-false}" != "true" ]] && [[ "$check_distinct_disks" == "1" ]]; then
        local seen_devs=()
        local seen_paths=()
        local p dev_id idx
        for p in "${direct_local_paths[@]}"; do
            dev_id=$(resolve_backing_device_id "$p")
            if [[ -n "$dev_id" ]]; then
                if (( ${#seen_devs[@]} > 0 )); then
                    for idx in "${!seen_devs[@]}"; do
                        if [[ "${seen_devs[$idx]}" == "$dev_id" ]]; then
                            err "Multiple local data volumes ('${seen_paths[$idx]}' and '$p') share the same backing filesystem device (st_dev=$dev_id). RustFS local erasure mode requires distinct physical disks/mounts per volume; use a single data directory for single-disk hosts." "$EXIT_INVALID_ARGS"
                        fi
                    done
                fi
                seen_devs+=("$dev_id")
                seen_paths+=("$p")
            fi
        done
    fi

    if [[ "$prepare_dirs" == "1" ]] && (( ${#all_prepare_paths[@]} > 0 )); then
        for clean_path in "${all_prepare_paths[@]}"; do
            prepare_owned_directory_as_rustfs "$clean_path" "Data directory" "$migrate_existing"
        done
    fi

    if (( ${#normalized_tokens[@]} > 0 )); then
        VALIDATED_VOLUMES_STR="${normalized_tokens[*]}"
    else
        VALIDATED_VOLUMES_STR=""
    fi
    if (( ${#rw_paths[@]} > 0 )); then
        VALIDATED_RW_PATHS_STR="${rw_paths[*]}"
    else
        VALIDATED_RW_PATHS_STR=""
    fi
}

# --- Atomic Configuration & Systemd Unit Generation ---
write_config_file_atomic() {
    local access_key="$1"
    local secret_key="$2"
    local volume_path="$3"
    local s3_addr="$4"
    local console_addr="$5"
    local console_enabled="$6"
    local log_dir="$7"
    local separate_admin_listener="${8:-0}"

    local cfg_dir staged_cfg
    cfg_dir=$(dirname "$RUSTFS_CONFIG_FILE")
    (umask 022 && mkdir -p "$cfg_dir") || err "Failed to create configuration directory '$cfg_dir'."
    staged_cfg=$(mktemp "${cfg_dir}/.rustfs-cfg.XXXXXXXXXX") || err "Failed to stage config file."
    chown "root:${RUSTFS_GROUP}" "$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to set config file group."; }
    chmod 0640 "$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to set config file mode."; }

    local esc_ak esc_sk
    esc_ak=$(escape_env_double_quoted "$access_key")
    esc_sk=$(escape_env_double_quoted "$secret_key")

    {
        printf '%s\n' "# RustFS Environment Configuration (managed by install_rustfs.sh)"
        printf '%s\n' "# Permissions: 0640 root:${RUSTFS_GROUP}"
        printf 'RUSTFS_ACCESS_KEY="%s"\n' "$esc_ak"
        printf 'RUSTFS_SECRET_KEY="%s"\n' "$esc_sk"
        printf 'RUSTFS_VOLUMES="%s"\n' "$volume_path"
        printf 'RUSTFS_ADDRESS="%s"\n' "$s3_addr"
        printf 'RUSTFS_CONSOLE_ADDRESS="%s"\n' "$console_addr"
        printf 'RUSTFS_CONSOLE_ENABLE=%s\n' "$console_enabled"
        if [[ "$separate_admin_listener" == "1" ]]; then
            printf '%s\n' "RUSTFS_ADMIN_LEGACY_ON_S3=false"
        fi
        printf 'RUSTFS_OBS_LOGGER_LEVEL=%s\n' "$OBS_LOG_LEVEL"
        printf 'RUSTFS_OBS_LOG_DIRECTORY="%s/"\n' "$log_dir"
    } >"$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to write config content."; }

    atomic_replace_file "$staged_cfg" "$RUSTFS_CONFIG_FILE"
    restore_selinux_context "$RUSTFS_CONFIG_FILE"
    info "Wrote hardened configuration file $RUSTFS_CONFIG_FILE (0640 root:${RUSTFS_GROUP})."
}

rotate_credentials_in_existing_config_atomic() {
    local new_ak new_sk
    new_ak=$(escape_env_double_quoted "$1")
    new_sk=$(escape_env_double_quoted "$2")
    local cfg_dir staged_cfg
    cfg_dir=$(dirname "$RUSTFS_CONFIG_FILE")
    (umask 022 && mkdir -p "$cfg_dir") || err "Failed to create configuration directory '$cfg_dir'."
    staged_cfg=$(mktemp "${cfg_dir}/.rustfs-cfg.XXXXXXXXXX") || err "Failed to stage updated config file."
    chown "root:${RUSTFS_GROUP}" "$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to set config file group."; }
    chmod 0640 "$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to set config file mode."; }

    NEW_AK="$new_ak" NEW_SK="$new_sk" awk '
        BEGIN {
            ak = ENVIRON["NEW_AK"]
            sk = ENVIRON["NEW_SK"]
            seen_ak = 0
            seen_sk = 0
        }
        /^[ \t]*(export[ \t]+)?RUSTFS_ACCESS_KEY[ \t]*=/ {
            print "RUSTFS_ACCESS_KEY=\"" ak "\""
            seen_ak = 1
            next
        }
        /^[ \t]*(export[ \t]+)?RUSTFS_SECRET_KEY[ \t]*=/ {
            print "RUSTFS_SECRET_KEY=\"" sk "\""
            seen_sk = 1
            next
        }
        /^[ \t]*(export[ \t]+)?(RUSTFS_ROOT_USER|RUSTFS_ROOT_PASSWORD|MINIO_ROOT_USER|MINIO_ROOT_PASSWORD)[ \t]*=/ {
            next
        }
        { print }
        END {
            if (!seen_ak) print "RUSTFS_ACCESS_KEY=\"" ak "\""
            if (!seen_sk) print "RUSTFS_SECRET_KEY=\"" sk "\""
        }
    ' "$RUSTFS_CONFIG_FILE" >"$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to update credentials in $RUSTFS_CONFIG_FILE."; }

    atomic_replace_file "$staged_cfg" "$RUSTFS_CONFIG_FILE"
    restore_selinux_context "$RUSTFS_CONFIG_FILE"
    info "Updated credentials in $RUSTFS_CONFIG_FILE (0640 root:${RUSTFS_GROUP})."
}

validate_credentials_ancestor_dir() {
    local dir_path="$1"
    local link_uid="" tgt_uid="" tgt_perm=""
    if [[ -L "$dir_path" ]]; then
        link_uid=$(stat -c '%u' "$dir_path" 2>/dev/null || echo "")
        if [[ -n "$link_uid" && "$link_uid" != "0" ]]; then
            err "Credentials directory ancestor '$dir_path' is a non-root symbolic link (uid=$link_uid)." "$EXIT_INVALID_ARGS"
        fi
    fi
    [[ -d "$dir_path" ]] || err "Credentials path ancestor '$dir_path' exists and is not a directory." "$EXIT_INVALID_ARGS"
    tgt_uid=$(stat -L -c '%u' "$dir_path" 2>/dev/null || echo "")
    tgt_perm=$(stat -L -c '%a' "$dir_path" 2>/dev/null || echo "")
    if [[ -n "$tgt_uid" && "$tgt_uid" != "0" ]]; then
        err "Credentials directory ancestor '$dir_path' must be owned by root (found uid=$tgt_uid)." "$EXIT_INVALID_ARGS"
    fi
    if [[ -n "$tgt_perm" && ( "$tgt_perm" =~ [2367]$ || "$tgt_perm" =~ [2367][0-7]$ ) ]]; then
        err "Credentials directory ancestor '$dir_path' must not be group- or world-writable (mode=$tgt_perm)." "$EXIT_INVALID_ARGS"
    fi
}

validate_credentials_output_path() {
    [[ -n "$CREDENTIALS_OUT_FILE" ]] || return 0
    [[ "$CREDENTIALS_OUT_FILE" == /* && "$CREDENTIALS_OUT_FILE" != */ ]] ||
        err "--credentials-file '$CREDENTIALS_OUT_FILE' must be an absolute file path." "$EXIT_INVALID_ARGS"
    if [[ "$CREDENTIALS_OUT_FILE" =~ [[:cntrl:]] || "$CREDENTIALS_OUT_FILE" =~ (^|/)\.\.(/|$) ]]; then
        err "--credentials-file '$CREDENTIALS_OUT_FILE' must not contain control characters or '..' segments." "$EXIT_INVALID_ARGS"
    fi
    if [[ -L "$CREDENTIALS_OUT_FILE" || -d "$CREDENTIALS_OUT_FILE" ]]; then
        err "--credentials-file '$CREDENTIALS_OUT_FILE' must not be a symbolic link or directory." "$EXIT_INVALID_ARGS"
    fi
    local out_dir anc
    out_dir=$(dirname "$CREDENTIALS_OUT_FILE")

    # Verify all existing ancestor directories up to '/' BEFORE creating missing subdirectories.
    anc="$out_dir"
    while [[ -n "$anc" ]]; do
        if [[ -e "$anc" || -L "$anc" ]]; then
            validate_credentials_ancestor_dir "$anc"
        fi
        [[ "$anc" == "/" ]] && break
        anc=$(dirname "$anc")
    done

    mkdir -p "$out_dir" || err "Failed to create parent directory '$out_dir' for --credentials-file."
    validate_credentials_ancestor_dir "$out_dir"
}

write_credentials_output_file() {
    [[ -n "$CREDENTIALS_OUT_FILE" ]] || return 0
    validate_credentials_output_path

    local s3_url="$1" admin_url="$2" console_url="$3"
    local out_dir staged
    out_dir=$(dirname "$CREDENTIALS_OUT_FILE")
    staged=$(mktemp "${out_dir}/.rustfs-creds.XXXXXXXXXX") || err "Failed to create temporary credentials file in '$out_dir'."
    chmod 0600 "$staged"

    local fmt_ak fmt_sk
    fmt_ak=$(format_credentials_env_value "$FINAL_ACCESS_KEY")
    fmt_sk=$(format_credentials_env_value "$FINAL_SECRET_KEY")
    {
        printf 'RUSTFS_ACCESS_KEY=%s\n' "$fmt_ak"
        printf 'RUSTFS_SECRET_KEY=%s\n' "$fmt_sk"
        if [[ -n "$s3_url" ]]; then
            printf 'RUSTFS_ENDPOINT=%s\n' "$s3_url"
        fi
        if [[ -n "$admin_url" ]]; then
            printf 'RUSTFS_ADMIN_ENDPOINT=%s\n' "$admin_url"
        fi
        if [[ -n "$console_url" ]]; then
            printf 'RUSTFS_CONSOLE_URL=%s\n' "$console_url"
        fi
    } >"$staged" || { rm -f "$staged"; err "Failed to write credentials output file."; }
    atomic_replace_file "$staged" "$CREDENTIALS_OUT_FILE"
    info "Saved credentials to $CREDENTIALS_OUT_FILE (mode 0600)."
}

validate_privileged_port_support() {
    local s3_port="$1"
    local console_port="$2"
    local console_enabled="$3"
    local systemd_ver
    systemd_ver=$(detect_systemd_major_version)
    if (( 10#$s3_port < 1024 )) || { [[ "$console_enabled" == "true" ]] && (( 10#$console_port < 1024 )); }; then
        if (( systemd_ver < 229 )); then
            err "Binding privileged ports (< 1024) as unprivileged user '$RUSTFS_USER' requires systemd >= 229 (AmbientCapabilities). Detected systemd $systemd_ver; choose ports >= 1024 or place a reverse proxy in front of RustFS." "$EXIT_INVALID_ARGS"
        fi
    fi
}

write_systemd_service_atomic() {
    local rw_volume_paths="$1"
    local log_dir="$2"
    local s3_port="$3"
    local console_port="$4"
    local console_enabled="$5"

    validate_privileged_port_support "$s3_port" "$console_port" "$console_enabled"

    local systemd_ver rw_directive="ReadWritePaths"
    systemd_ver=$(detect_systemd_major_version)
    if (( systemd_ver < 231 )); then
        rw_directive="ReadWriteDirectories"
    fi

    local cap_directives="CapabilityBoundingSet="
    if (( 10#$s3_port < 1024 )) || { [[ "$console_enabled" == "true" ]] && (( 10#$console_port < 1024 )); }; then
        cap_directives=$'CapabilityBoundingSet=CAP_NET_BIND_SERVICE\nAmbientCapabilities=CAP_NET_BIND_SERVICE'
    fi

    # Version-gate optional systemd hardening directives to stay compatible with older hosts (e.g. systemd 219/239).
    local sandbox_lines=(
        "NoNewPrivileges=true"
        "ProtectSystem=full"
        "ProtectHome=true"
        "PrivateTmp=true"
        "PrivateDevices=true"
    )
    if (( systemd_ver >= 245 )); then
        sandbox_lines+=("ProtectClock=true")
    fi
    if (( systemd_ver >= 232 )); then
        sandbox_lines+=(
            "ProtectKernelTunables=true"
            "ProtectKernelModules=true"
            "ProtectControlGroups=true"
        )
    fi
    if (( systemd_ver >= 242 )); then
        sandbox_lines+=("RestrictSUIDSGID=true")
    fi
    if (( systemd_ver >= 231 )); then
        sandbox_lines+=("RestrictRealtime=true")
    fi
    if (( systemd_ver >= 235 )); then
        sandbox_lines+=("LockPersonality=true")
    fi

    local tasks_max_line=""
    if (( systemd_ver >= 227 )); then
        tasks_max_line=$'\nTasksMax=infinity'
    fi
    local sandbox_block=""
    local line
    for line in "${sandbox_lines[@]}"; do
        sandbox_block+="${line}"$'\n'
    done
    sandbox_block="${sandbox_block%$'\n'}"

    local rw_list="${log_dir} ${RUSTFS_WORK_DIR}"
    if [[ -n "$rw_volume_paths" ]]; then
        rw_list="${rw_volume_paths} ${rw_list}"
    fi
    # Escape any literal '%' to avoid systemd unit specifier expansion.
    rw_list="${rw_list//%/%%}"

    local svc_dir staged_svc
    svc_dir=$(dirname "$RUSTFS_SERVICE_FILE")
    (umask 022 && mkdir -p "$svc_dir") || err "Failed to create systemd directory '$svc_dir'."
    staged_svc=$(mktemp "${svc_dir}/.rustfs-svc.XXXXXXXXXX") || err "Failed to stage systemd service file."
    chmod 0644 "$staged_svc" || { rm -f "$staged_svc"; err "Failed to set systemd unit permissions."; }

    cat <<EOF >"$staged_svc" || { rm -f "$staged_svc"; err "Failed to write systemd unit."; }
[Unit]
Description=RustFS Object Storage Server
Documentation=https://rustfs.com/docs/
After=network-online.target
Wants=network-online.target

[Service]
Type=notify
NotifyAccess=main
User=${RUSTFS_USER}
Group=${RUSTFS_GROUP}
WorkingDirectory=${RUSTFS_WORK_DIR}
EnvironmentFile=${RUSTFS_CONFIG_FILE}
ExecStart=${RUSTFS_BIN_PATH} server

StandardOutput=journal
StandardError=journal
UMask=0027

LimitNOFILE=1048576
LimitNPROC=32768${tasks_max_line}

Restart=always
RestartSec=10s
TimeoutStartSec=120s
TimeoutStopSec=45s

# Security & Filesystem Sandboxing
${sandbox_block}
${cap_directives}
${rw_directive}=${rw_list}

[Install]
WantedBy=multi-user.target
EOF

    atomic_replace_file "$staged_svc" "$RUSTFS_SERVICE_FILE"
    restore_selinux_context "$RUSTFS_SERVICE_FILE"
    info "Wrote hardened systemd unit $RUSTFS_SERVICE_FILE (User=${RUSTFS_USER}, ProtectSystem=full, systemd=${systemd_ver})."
}

run_systemctl_daemon_reload() {
    systemctl daemon-reload 2>/dev/null || {
        sleep 1
        systemctl daemon-reload
    }
}

service_is_running_or_restarting() {
    if systemctl is-active --quiet rustfs 2>/dev/null; then
        return 0
    fi
    local state=""
    state=$(systemctl show -p ActiveState rustfs 2>/dev/null | cut -d= -f2 | tr -d '[:space:]' || true)
    case "$state" in
        active|reloading|activating) return 0 ;;
        *) return 1 ;;
    esac
}

verify_service_healthy() {
    local attempts=15
    local i pid previous_pid=""
    for (( i = 1; i <= attempts; i++ )); do
        if pid=$(systemctl show -p MainPID rustfs 2>/dev/null) &&
           [[ "$pid" =~ ^MainPID=[1-9][0-9]*$ ]] &&
           systemctl is-active --quiet rustfs; then
            if [[ "$pid" == "$previous_pid" ]]; then
                STABLE_SERVICE_PID="${pid#MainPID=}"
                return 0
            fi
            previous_pid="$pid"
        else
            previous_pid=""
        fi
        sleep 1
    done
    log_error "rustfs.service failed post-start stability verification."
    return 1
}

probe_service_listener() {
    local role="$1" address="$2" health_enabled="$3"
    shift 3
    address="${address#"${address%%[![:space:]]*}"}"
    address="${address%"${address##*[![:space:]]}"}"
    if [[ "$address" == *:0 ]]; then
        info "$role listener uses a dynamically assigned port. A fixed address is needed to check readiness."
        return 0
    fi
    if [[ "$health_enabled" == "false" ]]; then
        local port endpoint host
        port=$(extract_port_from_addr "$address" "")
        if [[ -z "$port" ]]; then
            log_error "$role listener has no fixed port to verify."
            return 1
        fi
        endpoint=$(format_connectable_endpoint_addr "$(extract_host_from_addr "$address")" "$port")
        host=$(extract_host_from_addr "$endpoint")
        host="${host#\[}"
        host="${host%\]}"
        if ! timeout 3 bash -c 'exec 3<>"/dev/tcp/$1/$2"' bash "$host" "$port" 2>/dev/null; then
            log_error "$role listener did not accept a local TCP connection."
            return 1
        fi
        info "$role listener accepts TCP connections. HTTP health probes are disabled in the service configuration."
        return 0
    fi

    if ! "$@" --address "$address" >/dev/null 2>&1; then
        log_error "$role listener did not pass the local liveness probe."
        return 1
    fi

    local output pending='^\[FATAL\] Health probe failed: probe https?://[^[:space:]]+/health/ready returned HTTP 503($|:)'
    if output=$("$@" --address "$address" --ready 2>&1); then
        info "$role listener is ready."
    elif [[ "$output" =~ $pending ]]; then
        info "$role listener is live and readiness is pending. Check cluster formation or storage recovery."
    else
        log_error "$role listener did not pass the local readiness probe."
        return 1
    fi
}

read_running_listener_settings() {
    local pid="$1"
    [[ "$pid" =~ ^[1-9][0-9]*$ ]] || return 1
    # Read only the live listener settings. Server flags take precedence over environment files.
    awk '
        BEGIN { RS = "\0" }
        function emit(value) {
            if (value ~ /[\r\n]/) exit 1
            print value
        }
        FILENAME == ARGV[1] {
            if ($0 ~ /^RUSTFS_(ADDRESS|CONSOLE_ADDRESS|CONSOLE_ENABLE|ADMIN_LEGACY_ON_S3|HEALTH_ENDPOINT_ENABLE|TLS_PATH|MTLS_CLIENT_CERT|MTLS_CLIENT_KEY)=/) emit($0)
            next
        }
        pending != "" { emit(pending "=" $0); pending = ""; next }
        $0 == "--" { exit }
        $0 ~ /^--(address|console-address|admin-legacy-on-s3|tls-path)$/ { pending = $0; next }
        $0 ~ /^--(address|console-address|admin-legacy-on-s3|tls-path)=/ || $0 == "--console-enable" { emit($0) }
        END { if (pending != "") exit 1 }
    ' "/proc/$pid/environ" "/proc/$pid/cmdline"
}

resolve_running_listener_settings() {
    local pid="$1" settings setting value
    settings=$(read_running_listener_settings "$pid" 2>/dev/null) || return 1
    while IFS= read -r setting; do
        value="${setting#*=}"
        case "$setting" in
            RUSTFS_ADDRESS=*|--address=*) data_address="$value" ;;
            RUSTFS_CONSOLE_ADDRESS=*|--console-address=*) management_address="$value"; management_address_set="true" ;;
            RUSTFS_CONSOLE_ENABLE=*) console_enabled="$value" ;;
            --console-enable) console_enabled="true" ;;
            RUSTFS_ADMIN_LEGACY_ON_S3=*|--admin-legacy-on-s3=*) separate_management="true" ;;
            RUSTFS_HEALTH_ENDPOINT_ENABLE=*) health_enabled="$value" ;;
            RUSTFS_TLS_PATH=*|--tls-path=*) tls_path="$value" ;;
            RUSTFS_MTLS_CLIENT_CERT=*) client_cert="$value" ;;
            RUSTFS_MTLS_CLIENT_KEY=*) client_key="$value" ;;
        esac
    done <<< "$settings"
    if [[ "$management_address_set" == "false" ]]; then
        management_address=":9001"
        [[ "$separate_management" != "true" ]] || management_address="127.0.0.1:9001"
    fi
    case "$(to_lower_ascii "$console_enabled")" in
        true|1) console_enabled="true" ;;
        *) console_enabled="false" ;;
    esac
}

verify_running_listeners() (
    [[ "$SUPPORTS_SEPARATE_ADMIN_LISTENER" == "1" ]] || return 0
    local pid="$STABLE_SERVICE_PID"
    local data_address=":9000" management_address="" console_enabled="true"
    local management_address_set="false" separate_management="false" health_enabled="true" tls_path="" client_cert="" client_key=""
    if ! resolve_running_listener_settings "$pid"; then
        log_error "Could not read the running RustFS listener settings."
        return 1
    fi

    local -a probe=(env -u RUSTFS_TLS_PATH -u RUSTFS_MTLS_CLIENT_CERT -u RUSTFS_MTLS_CLIENT_KEY
        "$RUSTFS_BIN_PATH" health --timeout 3)
    [[ -z "$tls_path" ]] || probe+=(--tls-path "$tls_path")
    [[ -z "$client_cert" ]] || probe+=(--cert "$client_cert")
    [[ -z "$client_key" ]] || probe+=(--key "$client_key")
    cd -- "/proc/$pid/cwd" || return 1
    health_enabled=$(to_lower_ascii "$health_enabled")
    health_enabled="${health_enabled#"${health_enabled%%[![:space:]]*}"}"
    health_enabled="${health_enabled%"${health_enabled##*[![:space:]]}"}"
    case "$health_enabled" in
        0|f|false|off|no|not_ok|failure|inactive|disabled) health_enabled="false" ;;
    esac

    local failed=0
    probe_service_listener "S3" "$data_address" "$health_enabled" "${probe[@]}" || failed=1
    if [[ "$separate_management" == "true" ]]; then
        probe_service_listener "Management" "$management_address" "$health_enabled" "${probe[@]}" || failed=1
    elif [[ "$console_enabled" == "true" ]]; then
        if [[ "$management_address" =~ [^[:space:]] ]]; then
            probe_service_listener "Console" "$management_address" "$health_enabled" "${probe[@]}" || failed=1
        fi
    fi
    [[ "$failed" == "0" && "$(systemctl show -p MainPID rustfs 2>/dev/null)" == "MainPID=$pid" ]]
)

running_listener_url() (
    cd -- "/proc/$1/cwd" || return 1
    local address="$2" cert="$3" key="$4" port host endpoint code result
    address="${address#"${address%%[![:space:]]*}"}"
    address="${address%"${address##*[![:space:]]}"}"
    port=$(extract_port_from_addr "$address" "")
    host=$(extract_host_from_addr "$address")
    [[ -n "$port" && ( -z "$host" || "$host" =~ ^[a-zA-Z0-9_.-]+$ || "$host" =~ ^\[[0-9a-fA-F:.]+\]$ ) ]] || return 1
    port_in_use_procfs "$port" "$1" 1 || return 1
    endpoint=$(format_connectable_endpoint_addr "$host" "$port")

    # A response identifies the wire protocol even when the health endpoint is disabled.
    # A certificate verification error also identifies TLS without weakening any client trust settings.
    if command -v curl >/dev/null 2>&1; then
        local -a options=(-q --noproxy '*' --silent --max-time 3 --output /dev/null --write-out '%{http_code}')
        code=$(curl "${options[@]}" --proto '=http' "http://$endpoint/health" 2>/dev/null) || code=""
        if [[ "$code" =~ ^[1-5][0-9][0-9]$ ]]; then
            printf 'http://%s\n' "$endpoint"
            return 0
        fi
        [[ -z "$cert" ]] || options+=(--cert "$cert")
        [[ -z "$key" ]] || options+=(--key "$key")
        result=0
        code=$(curl "${options[@]}" --proto '=https' "https://$endpoint/health" 2>/dev/null) || result=$?
        if [[ "$code" =~ ^[1-5][0-9][0-9]$ || "$result" == "60" || "$result" == "51" ]]; then
            printf 'https://%s\n' "$endpoint"
            return 0
        fi
    elif command -v wget >/dev/null 2>&1; then
        local -a options=(--no-proxy --timeout=3 --tries=1 --max-redirect=0 --spider --quiet)
        result=0
        wget "${options[@]}" "http://$endpoint/health" >/dev/null 2>&1 || result=$?
        if [[ "$result" == "0" || "$result" == "8" ]]; then
            printf 'http://%s\n' "$endpoint"
            return 0
        fi
        [[ -z "$cert" ]] || options+=(--certificate "$cert")
        [[ -z "$key" ]] || options+=(--private-key "$key")
        result=0
        wget "${options[@]}" "https://$endpoint/health" >/dev/null 2>&1 || result=$?
        if [[ "$result" == "0" || "$result" == "5" || "$result" == "8" ]]; then
            printf 'https://%s\n' "$endpoint"
            return 0
        fi
    fi
    return 1
)

resolve_running_endpoints() {
    local pid="$1"
    local data_address=":9000" management_address="" console_enabled="true"
    local management_address_set="false" separate_management="false" health_enabled="true" tls_path="" client_cert="" client_key=""
    resolve_running_listener_settings "$pid" || return 1
    local s3 admin="" console=""
    s3=$(running_listener_url "$pid" "$data_address" "$client_cert" "$client_key") || true
    if [[ "$separate_management" == "true" ]]; then
        admin=$(running_listener_url "$pid" "$management_address" "$client_cert" "$client_key") || true
    fi
    if [[ "$console_enabled" == "true" && -n "$management_address" ]]; then
        if [[ "$separate_management" == "true" ]]; then
            console="$admin"
        else
            console=$(running_listener_url "$pid" "$management_address" "$client_cert" "$client_key") || true
        fi
    fi
    [[ "$(systemctl show -p MainPID --value rustfs 2>/dev/null)" == "$pid" ]] || return 1
    printf -v "$2" '%s' "$s3"
    printf -v "$3" '%s' "$admin"
    printf -v "$4" '%s' "$console"
    printf -v "$5" '%s' "$console_enabled"
}

print_running_endpoints() {
    local s3_url="$1" admin_url="$2" console_url="$3" web_enabled="$4"
    printf '  S3              : %s\n' "${s3_url:-unavailable}"
    if [[ -n "$admin_url" ]]; then
        printf '  Admin API       : %s\n' "$admin_url"
    fi
    if [[ "$web_enabled" == "false" ]]; then
        printf '  Web Console     : disabled\n'
    elif [[ -n "$console_url" ]]; then
        printf '  Web Console     : %s\n' "$console_url"
    fi
}

show_running_service_endpoints() {
    local pid="$1" data_url="" management_url="" web_url="" web_enabled=""
    if resolve_running_endpoints "$pid" data_url management_url web_url web_enabled; then
        print_running_endpoints "$data_url" "$management_url" "$web_url" "$web_enabled"
    else
        info "Could not read active listener settings. Run status as root while rustfs.service is running."
    fi
}

# --- Main Lifecycle Actions ---
install_rustfs() {
    info "Starting RustFS installation..."
    check_package_manager_conflicts

    if [[ -f "$RUSTFS_BIN_PATH" || -f "$RUSTFS_SERVICE_FILE" || -f "$LEGACY_SERVICE_FILE" ]]; then
        if [[ "$IDEMPOTENT" == "1" ]] && systemctl is-active --quiet rustfs; then
            info "RustFS is already installed and active (--idempotent set); nothing to do."
            show_running_service_endpoints "$(systemctl show -p MainPID --value rustfs 2>/dev/null || true)"
            return 0
        fi
        if [[ "$FORCE_ACTION" != "1" ]]; then
            err "RustFS is already installed at $RUSTFS_BIN_PATH. Use 'upgrade' to update, 'uninstall' to remove, or '--idempotent' / '--force'." "$EXIT_CONFLICT_ERR"
        fi
    fi

    validate_bind_host "$BIND_HOST" "--bind-host"
    validate_bind_host "$CONSOLE_BIND_HOST" "--console-bind"
    validate_credentials_output_path

    local migrate_for_force=0
    if [[ "$FORCE_ACTION" == "1" ]]; then
        migrate_for_force=1
    fi

    if [[ -z "$RUSTFS_PORT" ]]; then
        prompt_read "Please enter RustFS S3/API port (default: 9000): " "9000" RUSTFS_PORT
        RUSTFS_PORT_SOURCE="installer prompt/default"
    fi
    local s3_listen s3_listener console_listen management_listener_label
    s3_listen=$(format_listen_addr "$BIND_HOST" "$RUSTFS_PORT")
    s3_listener="S3 listener $s3_listen (port from $RUSTFS_PORT_SOURCE; use --port)"
    if [[ "$FORCE_ACTION" == "1" ]]; then
        validate_port_number "$RUSTFS_PORT"
    else
        check_port_available "$RUSTFS_PORT" "" "$s3_listener"
    fi

    local default_disabled_console_port=0
    if [[ -z "$CONSOLE_PORT" ]]; then
        CONSOLE_PORT_SOURCE="installer prompt/default"
        if [[ "$CONSOLE_ENABLE" == "true" ]]; then
            prompt_read "Please enter RustFS management port (default: 9001): " "9001" CONSOLE_PORT
        else
            CONSOLE_PORT="9001"
            default_disabled_console_port=1
        fi
    fi
    validate_port_number "$CONSOLE_PORT"
    validate_privileged_port_support "$RUSTFS_PORT" "$CONSOLE_PORT" "$CONSOLE_ENABLE"

    if [[ -z "$RUSTFS_VOLUME" ]]; then
        if [[ "$NON_INTERACTIVE" == "0" ]]; then
            info "Tip: You can use TAB for path completion."
        fi
        prompt_read "Please enter data storage directory (default: /data/rustfs0): " "/data/rustfs0" RUSTFS_VOLUME 1
    fi
    prepare_and_validate_volumes "$RUSTFS_VOLUME" 0 0 1
    LOG_DIR=$(validate_safe_storage_path "$LOG_DIR" "Log directory")

    # 1. Generate or validate strong administrator credentials (CWE-798).
    resolve_and_validate_credentials

    # 2. Download, verify SHA-256 checksum, and ABI-test binary BEFORE stopping any running service (CWE-494).
    download_and_verify_rustfs

    local management_listener="$CONSOLE_ENABLE"
    if [[ "$SUPPORTS_SEPARATE_ADMIN_LISTENER" == "1" ]]; then
        management_listener="true"
    elif [[ "$default_disabled_console_port" == "1" && "$RUSTFS_PORT" == "$CONSOLE_PORT" ]]; then
        CONSOLE_PORT="9002"
    fi
    console_listen=$(format_listen_addr "$CONSOLE_BIND_HOST" "$CONSOLE_PORT")
    management_listener_label="management listener $console_listen (port from $CONSOLE_PORT_SOURCE; use --console-port)"
    if [[ "$management_listener" == "true" ]]; then
        [[ "$CONSOLE_PORT" != "$RUSTFS_PORT" ]] ||
            err "The management port must differ from the S3 port. Configured $s3_listener and $management_listener_label." "$EXIT_INVALID_ARGS"
        if [[ "$CONSOLE_ENABLE" != "true" ]]; then
            validate_privileged_port_support "$RUSTFS_PORT" "$CONSOLE_PORT" "$management_listener"
        fi
        if [[ "$FORCE_ACTION" != "1" ]]; then
            check_port_available "$CONSOLE_PORT" "" "$management_listener_label"
        fi
    fi

    if [[ "$FORCE_ACTION" == "1" ]]; then
        local running=0 main_pid=""
        if service_is_running_or_restarting; then
            running=1
            main_pid=$(systemctl show -p MainPID rustfs 2>/dev/null || true)
            main_pid=${main_pid#MainPID=}
        fi
        check_port_available "$RUSTFS_PORT" "$main_pid" "$s3_listener"
        if [[ "$management_listener" == "true" ]]; then
            check_port_available "$CONSOLE_PORT" "$main_pid" "$management_listener_label"
        fi
        if [[ "$running" == "1" ]]; then
            info "Stopping existing RustFS service for --force reinstall..."
            systemctl stop rustfs || err "Failed to stop running rustfs.service." "$EXIT_SERVICE_ERR"
            RESTORE_SERVICE_ON_ABORT=1
            check_port_available "$RUSTFS_PORT" "" "$s3_listener"
            if [[ "$management_listener" == "true" ]]; then
                check_port_available "$CONSOLE_PORT" "" "$management_listener_label"
            fi
        fi
    fi

    # 3. Create unprivileged rustfs:rustfs user and initiate directory creation/probes as rustfs (CWE-250).
    ensure_rustfs_system_user
    install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$RUSTFS_WORK_DIR"
    restore_selinux_context "$RUSTFS_WORK_DIR"
    prepare_and_validate_volumes "$RUSTFS_VOLUME" "$migrate_for_force" 1 1
    RUSTFS_VOLUME="$VALIDATED_VOLUMES_STR"
    prepare_owned_directory_as_rustfs "$LOG_DIR" "Log directory" "$migrate_for_force"

    # 4. Install binary, hardened config (0640 root:rustfs), and sandboxed systemd service.
    RESTORE_SERVICE_ON_ABORT=0
    install_rustfs_binary_atomic
    write_config_file_atomic \
        "$FINAL_ACCESS_KEY" \
        "$FINAL_SECRET_KEY" \
        "$RUSTFS_VOLUME" \
        "$s3_listen" \
        "$console_listen" \
        "$CONSOLE_ENABLE" \
        "$LOG_DIR" \
        "$SUPPORTS_SEPARATE_ADMIN_LISTENER"
    write_systemd_service_atomic "$VALIDATED_RW_PATHS_STR" "$LOG_DIR" "$RUSTFS_PORT" "$CONSOLE_PORT" "$management_listener"
    if [[ -f "$LEGACY_SERVICE_FILE" ]] && [[ ! "$LEGACY_SERVICE_FILE" -ef "$RUSTFS_SERVICE_FILE" ]]; then
        rm -f "$LEGACY_SERVICE_FILE"
    fi

    # 5. Enable, start, and verify service health before exporting credentials.
    run_systemctl_daemon_reload || err "systemctl daemon-reload failed." "$EXIT_SERVICE_ERR"
    systemctl enable rustfs >/dev/null || err "systemctl enable rustfs failed." "$EXIT_SERVICE_ERR"
    systemctl restart rustfs || err "systemctl start rustfs failed. Check the rustfs.service journal locally." "$EXIT_SERVICE_ERR"
    verify_service_healthy || err "RustFS service failed post-start health check." "$EXIT_SERVICE_ERR"
    verify_running_listeners || err "RustFS listener verification failed." "$EXIT_SERVICE_ERR"
    local data_url="" management_url="" web_url="" web_enabled=""
    resolve_running_endpoints "$STABLE_SERVICE_PID" data_url management_url web_url web_enabled ||
        info "Could not read active listener settings. Connection URLs are unavailable."
    write_credentials_output_file "$data_url" "$management_url" "$web_url"

    echo ""
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
    printf '%b  RustFS v%s Installed and Started Successfully!%b\n' "$C_GREEN" "$RESOLVED_VERSION" "$C_RESET"
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
    echo "  Run User        : ${RUSTFS_USER}:${RUSTFS_GROUP} (systemd ProtectSystem=full)"
    print_running_endpoints "$data_url" "$management_url" "$web_url" "$web_enabled"
    echo "  Data Directory  : ${RUSTFS_VOLUME}"
    echo "  Config File     : ${RUSTFS_CONFIG_FILE} (mode 0640)"
    echo ""
    if [[ "$CREDENTIALS_WERE_GENERATED" == "1" ]]; then
        if [[ "$NON_INTERACTIVE" == "1" || ! -t 1 ]]; then
            info "Root credentials are stored in ${CREDENTIALS_OUT_FILE:-$RUSTFS_CONFIG_FILE}."
        else
            printf '%b  [IMPORTANT] Save these auto-generated root credentials now (shown once):%b\n' "$C_BOLD" "$C_RESET"
            echo "    Access Key    : ${FINAL_ACCESS_KEY}"
            echo "    Secret Key    : ${FINAL_SECRET_KEY}"
            if [[ -n "$CREDENTIALS_OUT_FILE" ]]; then
                echo "    Saved To      : ${CREDENTIALS_OUT_FILE} (mode 0600)"
            fi
            echo ""
        fi
    fi
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
}

read_existing_env_var() {
    local key="$1"
    local file="$2"
    local require_assignment="${3:-0}"
    if [[ ! -r "$file" ]]; then
        [[ "$require_assignment" == "0" ]]
        return
    fi
    NEW_ENV_KEY="$key" awk -v require_assignment="$require_assignment" '
        BEGIN { k = ENVIRON["NEW_ENV_KEY"]; found = "" }
        {
            line = $0
            sub(/\r$/, "", line)
            if (line ~ "^[ \t]*(export[ \t]+)?" k "[ \t]*=") {
                assigned = 1
                sub("^[ \t]*(export[ \t]+)?" k "[ \t]*=[ \t]*", "", line)
                if (substr(line, 1, 1) == "\"") {
                    # Extract double-quoted value with backslash unescaping, ignoring trailing comments/spaces.
                    val = ""
                    i = 2
                    n = length(line)
                    while (i <= n) {
                        ch = substr(line, i, 1)
                        if (ch == "\"") {
                            break
                        } else if (ch == "\\" && i < n) {
                            nxt = substr(line, i + 1, 1)
                            if (nxt == "\"" || nxt == "\\" || nxt == "$" || nxt == "`") {
                                val = val nxt
                            } else {
                                val = val "\\" nxt
                            }
                            i += 2
                        } else {
                            val = val ch
                            i += 1
                        }
                    }
                    found = val
                } else if (substr(line, 1, 1) == "\047") {
                    endq = index(substr(line, 2), "\047")
                    if (endq > 0) {
                        found = substr(line, 2, endq - 1)
                    } else {
                        found = substr(line, 2)
                    }
                } else {
                    sub(/[ \t]+#.*$/, "", line)
                    sub(/[ \t]+$/, "", line)
                    found = line
                }
            }
        }
        END {
            if (require_assignment && !assigned) exit 1
            printf "%s", found
        }
    ' "$file"
}

read_upgrade_listener_env_var() {
    local key="$1" environment_files="$2" output="$3" origin="${4:-}"
    local row pattern='^EnvironmentFiles=(.*) \(ignore_errors=(yes|no)\)$'
    local path optional matches file candidate resolved_value="" resolved_origin=""
    while IFS= read -r row; do
        if [[ "$row" == "$key="* ]]; then
            resolved_value="${row#*=}"
            resolved_origin="$key in systemd Environment"
        fi
    done <<< "$listener_environment"
    if [[ -z "$environment_files" ]]; then
        if candidate=$(read_existing_env_var "$key" "$RUSTFS_CONFIG_FILE" 1); then
            resolved_value="$candidate"
            resolved_origin="$key in $RUSTFS_CONFIG_FILE"
        fi
    else
        # systemd emits one row per file in load order, with drop-ins after the unit.
        while IFS= read -r row; do
            [[ "$row" =~ $pattern ]] || return 1
            path="${BASH_REMATCH[1]}"
            optional="${BASH_REMATCH[2]}"
            if [[ -f "$path" ]]; then
                matches="$path"
            else
                matches=$(compgen -G "$path" | LC_ALL=C sort || true)
            fi
            if [[ -z "$matches" ]]; then
                [[ "$optional" == "yes" ]] || return 1
                continue
            fi
            while IFS= read -r file; do
                if [[ ! -r "$file" ]]; then
                    [[ "$optional" == "yes" ]] || return 1
                    continue
                fi
                if candidate=$(read_existing_env_var "$key" "$file" 1); then
                    resolved_value="$candidate"
                    resolved_origin="$key in $file"
                fi
            done <<< "$matches"
        done <<< "$environment_files"
    fi
    while IFS= read -r row; do
        if [[ "$row" == "$key" || "$row" == "$key=$resolved_value" ]]; then
            resolved_value=""
            resolved_origin=""
            break
        fi
    done <<< "$unset_listener_environment"
    printf -v "$output" '%s' "$resolved_value"
    if [[ -n "$origin" ]]; then
        printf -v "$origin" '%s' "$resolved_origin"
    fi
}

read_upgrade_listener_environment() {
    local property="$1" setting
    setting=$(systemctl show -p "$property" rustfs) || return 1
    [[ "$setting" == "$property="?* ]] || return 0
    busctl get-property org.freedesktop.systemd1 /org/freedesktop/systemd1/unit/rustfs_2eservice \
        org.freedesktop.systemd1.Service "$property" |
        awk '
            {
                if (!match($0, /^as [0-9]+/)) exit 1
                count = substr($0, 4, RLENGTH - 3) + 0
                $0 = substr($0, RLENGTH + 1)
                for (i = 1; i <= count; i++) {
                    if (!match($0, /^ "([^"\\]|\\.)*"/)) exit 1
                    entry = substr($0, 3, RLENGTH - 3)
                    $0 = substr($0, RLENGTH + 1)
                    if (entry ~ /^RUSTFS_(ADDRESS|CONSOLE_ADDRESS|CONSOLE_ENABLE|ADMIN_LEGACY_ON_S3)(=|$)/) print entry
                }
            }
        '
}

check_upgrade_base_listener_settings() {
    local fragment result=0
    fragment=$(systemctl show -p FragmentPath --value rustfs) ||
        err "Could not locate the loaded rustfs.service unit before upgrade." "$EXIT_CONFLICT_ERR"
    [[ -n "$fragment" ]] || return 0
    # The upgrade regenerates the primary unit, while existing drop-ins are retained.
    awk -v config="$RUSTFS_CONFIG_FILE" '
        /^[[:space:]]*[#;]/ { next }
        {
            line = continuation $0
            if (sub(/\\$/, " ", line)) { continuation = line; next }
            continuation = ""
            gsub(/^[[:space:]]+|[[:space:]]+$/, "", line)
        }
        line ~ /^\[/ { service = line == "[Service]"; next }
        !service { next }
        line ~ /^(Environment|UnsetEnvironment|PassEnvironment)[[:space:]]*=/ &&
            line ~ /(^|[[:space:]="])RUSTFS_(ADDRESS|CONSOLE_ADDRESS|CONSOLE_ENABLE|ADMIN_LEGACY_ON_S3|TLS_PATH|MTLS_CLIENT_CERT|MTLS_CLIENT_KEY)([[:space:]="]|$)/ { custom = 1 }
        line ~ /^EnvironmentFile[[:space:]]*=/ {
            sub(/^EnvironmentFile[[:space:]]*=[[:space:]]*-?/, "", line)
            gsub(/^"|"$/, "", line)
            if (line != config) custom = 1
        }
        line ~ /^ExecStart[[:space:]]*=/ &&
            line ~ /(^|[[:space:]"])--(address|console-address|console-enable|admin-legacy-on-s3|tls-path)([[:space:]="]|$)/ { custom = 1 }
        END { if (custom) exit 3 }
    ' "$fragment" || result=$?
    case "$result" in
        0) return 0 ;;
        3) err "Move listener overrides and custom environment files from the primary rustfs.service unit to a systemd drop-in before upgrading. The installer regenerates the primary unit." "$EXIT_CONFLICT_ERR" ;;
        *) err "Could not verify the primary rustfs.service unit before upgrade." "$EXIT_CONFLICT_ERR" ;;
    esac
}

read_upgrade_listener_flags() {
    local start
    start=$(busctl get-property org.freedesktop.systemd1 /org/freedesktop/systemd1/unit/rustfs_2eservice \
        org.freedesktop.systemd1.Service ExecStart) || return 1

    # The D-Bus property preserves argument boundaries after systemd merges drop-ins.
    # Print only listener flags, never other command-line arguments.
    awk '
        {
            if (!sub(/^a\(sasbttttuii\) 1 "([^"\\]|\\.)*" /, "")) exit 1
            if (!match($0, /^[0-9]+ /)) exit 1
            count = substr($0, 1, RLENGTH) + 0
            $0 = substr($0, RLENGTH + 1)
            for (i = 1; i <= count; i++) {
                if (!match($0, /^"([^"\\]|\\.)*" /)) exit 1
                arg = substr($0, 2, RLENGTH - 3)
                $0 = substr($0, RLENGTH + 1)
                if (pending != "") {
                    print pending "=" arg
                    pending = ""
                } else if (arg == "--") {
                    break
                } else if (arg ~ /^--(address|console-address|admin-legacy-on-s3)$/) {
                    pending = arg
                } else if (arg ~ /^--(address|console-address|admin-legacy-on-s3)=/ || arg == "--console-enable") {
                    print arg
                }
            }
            if (pending != "") exit 1
        }
    ' <<< "$start"
}

previous_management_bind_may_be_remote() {
    local pid="$1" next_console_enabled="$2"
    if [[ ! "$pid" =~ ^[1-9][0-9]*$ ]]; then
        if [[ "$UPGRADE_WAS_ACTIVE" == "0" && "$next_console_enabled" == "false" ]]; then
            return 1
        fi
        return 2
    fi
    local data_address=":9000" management_address="" console_enabled="true"
    local management_address_set="false" separate_management="false" health_enabled="true" tls_path="" client_cert="" client_key=""
    local binary_status=0
    resolve_running_listener_settings "$pid" || return 2
    if [[ "$separate_management" == "true" ]]; then
        binary_supports_separate_admin "/proc/$pid/exe" || binary_status=$?
        if [[ "$binary_status" == "1" ]]; then
            separate_management="false"
            [[ "$management_address_set" == "true" ]] || management_address=":9001"
        elif [[ "$binary_status" != "0" ]]; then
            return 2
        fi
    fi
    [[ -n "$management_address" && ( "$console_enabled" == "true" || "$separate_management" == "true" ) ]] || return 1
    local host
    host=$(extract_host_from_addr "$management_address")
    [[ "$host" != "localhost" && "$host" != "[::1]" && ! "$host" =~ ^127\.[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

read_existing_env_with_fallbacks() {
    local file="$1"
    shift
    local k v=""
    for k in "$@"; do
        v=$(read_existing_env_var "$k" "$file")
        if [[ -n "$v" ]]; then
            printf '%s' "$v"
            return 0
        fi
    done
}

extract_port_from_addr() {
    local addr="$1"
    local default_port="$2"
    local p=""
    if [[ "$addr" =~ ^\[.*\]:([0-9]+)$ ]]; then
        p="${BASH_REMATCH[1]}"
    elif [[ "$addr" != *:*:* && "$addr" =~ :([0-9]+)$ ]]; then
        p="${BASH_REMATCH[1]}"
    fi
    if [[ -n "$p" && "$p" =~ ^[1-9][0-9]{0,4}$ ]] && (( 10#$p >= 1 && 10#$p <= 65535 )); then
        echo "$((10#$p))"
    else
        echo "$default_port"
    fi
}

extract_host_from_addr() {
    local addr="$1"
    if [[ "$addr" =~ ^(\[.*\]):[0-9]+$ ]]; then
        echo "${BASH_REMATCH[1]}"
    elif [[ "$addr" != *:*:* && "$addr" =~ ^([^:]*):[0-9]+$ ]]; then
        echo "${BASH_REMATCH[1]}"
    else
        echo "$addr"
    fi
}

restore_upgrade_file() {
    local backup="$1" target="$2" staged
    if [[ ! -e "$backup" && ! -L "$backup" ]]; then
        rm -f -- "$target"
        return
    fi
    staged=$(mktemp "$(dirname -- "$target")/.rustfs-rollback.XXXXXXXXXX") || return 1
    if ! cp -aT -- "$backup" "$staged" || ! mv -fT -- "$staged" "$target"; then
        rm -f -- "$staged"
        return 1
    fi
    restore_selinux_context "$target"
}

reenable_upgrade_unit() {
    case "$1" in
        enabled) systemctl reenable rustfs >/dev/null ;;
        enabled-runtime) systemctl --runtime reenable rustfs >/dev/null ;;
    esac
}

rollback_upgrade() {
    log_error "Upgrade failed. Restoring the previous binary, unit and configuration."
    if ! systemctl stop rustfs 2>/dev/null && service_is_running_or_restarting; then
        return 1
    fi

    local failed=0
    restore_upgrade_file "$TMP_DIR/rustfs.bin.bak" "$RUSTFS_BIN_PATH" || failed=1
    restore_upgrade_file "$TMP_DIR/rustfs.service.bak" "$RUSTFS_SERVICE_FILE" || failed=1
    if ! restore_upgrade_file "$TMP_DIR/rustfs.cfg.bak" "$RUSTFS_CONFIG_FILE"; then
        failed=1
    elif [[ -n "$UPGRADE_CONFIG_LINK_MODE" ]]; then
        chown "$UPGRADE_CONFIG_LINK_OWNER" "$RUSTFS_CONFIG_FILE" || failed=1
        chmod "$UPGRADE_CONFIG_LINK_MODE" "$RUSTFS_CONFIG_FILE" || failed=1
    fi
    if [[ "$failed" == "1" ]] || ! run_systemctl_daemon_reload; then
        return 1
    fi
    reenable_upgrade_unit "$UPGRADE_REENABLE_ON_ABORT" || return 1
    if [[ "$UPGRADE_WAS_ACTIVE" == "1" ]]; then
        if [[ "$UPGRADE_ROTATED_CREDENTIALS" == "1" ]]; then
            log_error "Restored the previous files and left the service stopped because its previous credentials are unsafe."
            return 0
        fi
        systemctl start rustfs || return 1
        verify_service_healthy || return 1
    fi
    log_error "Restored the previous installation and service state."
}

upgrade_rustfs() {
    info "Starting RustFS upgrade and security hardening check..."
    check_package_manager_conflicts

    [[ -f "$RUSTFS_BIN_PATH" ]] || err "RustFS is not installed at $RUSTFS_BIN_PATH. Run 'install' first." "$EXIT_GENERAL_ERR"
    validate_credentials_output_path

    # Download and verify the new version before stopping the running daemon.
    download_and_verify_rustfs

    local current_ver_raw ver_regex cfg_perm=""
    current_ver_raw=$("$RUSTFS_BIN_PATH" --version 2>/dev/null | head -n1 || true)
    ver_regex="(^|[[:space:]]v?)${RESOLVED_VERSION//./\\.}([^0-9.-]|$)"
    if [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
        cfg_perm=$(stat -c '%a %U:%G' "$RUSTFS_CONFIG_FILE" 2>/dev/null || echo "")
    fi
    if [[ "$FORCE_ACTION" != "1" && "$current_ver_raw" =~ $ver_regex ]] &&
       [[ "$cfg_perm" == "640 root:${RUSTFS_GROUP}" ]] &&
       [[ ! -f "$LEGACY_SERVICE_FILE" || "$LEGACY_SERVICE_FILE" -ef "$RUSTFS_SERVICE_FILE" ]] &&
       grep -q "^User=${RUSTFS_USER}$" "$RUSTFS_SERVICE_FILE" 2>/dev/null &&
       grep -q "^ProtectSystem=full$" "$RUSTFS_SERVICE_FILE" 2>/dev/null &&
       ! grep -q "^EnvironmentFile=-" "$RUSTFS_SERVICE_FILE" 2>/dev/null; then
        local existing_ak_chk existing_sk_chk
        existing_ak_chk=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_ACCESS_KEY" "RUSTFS_ROOT_USER" "MINIO_ROOT_USER")
        existing_sk_chk=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_SECRET_KEY" "RUSTFS_ROOT_PASSWORD" "MINIO_ROOT_PASSWORD")
        if ! has_placeholder_or_default_credentials "$existing_ak_chk" "$existing_sk_chk"; then
            info "RustFS is already at v${RESOLVED_VERSION} with hardened systemd unit; skipping restart (use --force to reinstall)."
            if systemctl is-active --quiet rustfs; then
                show_running_service_endpoints "$(systemctl show -p MainPID --value rustfs 2>/dev/null || true)"
            fi
            return 0
        fi
    fi

    # Inspect existing configuration (including legacy env var aliases).
    local existing_vol existing_log existing_ak existing_sk existing_addr existing_caddr existing_cen existing_admin_mode
    local environment_files listener_environment unset_listener_environment listener_flags flag value s3_origin management_origin admin_mode_origin
    existing_vol=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_VOLUMES" "MINIO_VOLUMES")
    existing_log=$(read_existing_env_var "RUSTFS_OBS_LOG_DIRECTORY" "$RUSTFS_CONFIG_FILE")
    existing_ak=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_ACCESS_KEY" "RUSTFS_ROOT_USER" "MINIO_ROOT_USER")
    existing_sk=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_SECRET_KEY" "RUSTFS_ROOT_PASSWORD" "MINIO_ROOT_PASSWORD")
    environment_files=$(systemctl show -p EnvironmentFiles rustfs) ||
        err "Could not read the RustFS systemd environment files before upgrade." "$EXIT_CONFLICT_ERR"
    local need_daemon_reload
    need_daemon_reload=$(systemctl show -p NeedDaemonReload --value rustfs) ||
        err "Could not check if rustfs.service settings are current before upgrade." "$EXIT_CONFLICT_ERR"
    if [[ "$need_daemon_reload" == "yes" ]]; then
        err "Run systemctl daemon-reload to load edited rustfs.service settings before upgrading." "$EXIT_CONFLICT_ERR"
    fi
    check_upgrade_base_listener_settings
    listener_environment=$(read_upgrade_listener_environment Environment) &&
        unset_listener_environment=$(read_upgrade_listener_environment UnsetEnvironment) ||
        err "Could not read RustFS listener settings from the loaded systemd environment." "$EXIT_CONFLICT_ERR"
    if ! {
        read_upgrade_listener_env_var "RUSTFS_ADDRESS" "$environment_files" existing_addr s3_origin &&
        read_upgrade_listener_env_var "RUSTFS_CONSOLE_ADDRESS" "$environment_files" existing_caddr management_origin &&
        read_upgrade_listener_env_var "RUSTFS_CONSOLE_ENABLE" "$environment_files" existing_cen &&
        read_upgrade_listener_env_var "RUSTFS_ADMIN_LEGACY_ON_S3" "$environment_files" existing_admin_mode admin_mode_origin
    }; then
        err "Could not resolve the RustFS listener settings in the systemd environment files." "$EXIT_CONFLICT_ERR"
    fi

    listener_flags=$(read_upgrade_listener_flags) ||
        err "Could not read the RustFS systemd listener flags before upgrade." "$EXIT_CONFLICT_ERR"
    while IFS= read -r flag; do
        value=${flag#*=}
        case "$flag" in
            --address="\$RUSTFS_ADDRESS"|--address="\${RUSTFS_ADDRESS}"|\
            --console-address="\$RUSTFS_CONSOLE_ADDRESS"|--console-address="\${RUSTFS_CONSOLE_ADDRESS}"|\
            --admin-legacy-on-s3="\$RUSTFS_ADMIN_LEGACY_ON_S3"|--admin-legacy-on-s3="\${RUSTFS_ADMIN_LEGACY_ON_S3}") continue ;;
        esac
        if [[ "$value" == *\$* || "$value" == *\\* || "$value" =~ [[:space:]] ]]; then
            err "Could not resolve a RustFS systemd listener flag before upgrade." "$EXIT_CONFLICT_ERR"
        fi
        case "$flag" in
            --address=*) existing_addr="$value"; s3_origin="ExecStart --address" ;;
            --console-address=*) existing_caddr="$value"; management_origin="ExecStart --console-address" ;;
            --console-enable) existing_cen="true" ;;
            --admin-legacy-on-s3=*) existing_admin_mode="$value"; admin_mode_origin="ExecStart --admin-legacy-on-s3" ;;
        esac
    done <<< "$listener_flags"

    existing_vol="${existing_vol:-/data/rustfs0}"
    existing_log="${existing_log%/}"
    existing_log="${existing_log:-$LOG_DIR}"
    if [[ -z "$s3_origin" ]]; then
        existing_addr=":9000"
        s3_origin="default S3 address"
    fi
    existing_cen=$(to_lower_ascii "${existing_cen:-true}")
    [[ "$existing_cen" == "false" || "$existing_cen" == "0" ]] && existing_cen="false" || existing_cen="true"

    local main_pid=""
    if service_is_running_or_restarting; then
        UPGRADE_WAS_ACTIVE=1
        main_pid=$(systemctl show -p MainPID --value rustfs 2>/dev/null || true)
    fi
    local s3_p console_p management_listener="$existing_cen" separate_admin_listener=0
    if [[ "$SUPPORTS_SEPARATE_ADMIN_LISTENER" == "1" && -n "$admin_mode_origin" ]]; then
        if [[ "$existing_admin_mode" != "true" && "$existing_admin_mode" != "false" ]]; then
            err "Set RUSTFS_ADMIN_LEGACY_ON_S3 to true or false in $admin_mode_origin before upgrading." "$EXIT_INVALID_ARGS"
        fi
        separate_admin_listener=1
        management_listener="true"
    fi
    if [[ -z "$management_origin" ]]; then
        existing_caddr=":9001"
        if [[ "$separate_admin_listener" == "1" ]]; then
            local previous_bind_status=0
            previous_management_bind_may_be_remote "$main_pid" "$existing_cen" || previous_bind_status=$?
            case "$previous_bind_status" in
                0) err "The prior management listener may serve remote clients. Set RUSTFS_CONSOLE_ADDRESS to a private management address and port, or to 127.0.0.1:9001 for local-only access, before upgrading." "$EXIT_CONFLICT_ERR" ;;
                2) err "Could not verify the prior management listener. Set RUSTFS_CONSOLE_ADDRESS explicitly before upgrading." "$EXIT_CONFLICT_ERR" ;;
            esac
            existing_caddr="127.0.0.1:9001"
        fi
        management_origin="default management address"
    elif [[ "$separate_admin_listener" == "0" && -z "$existing_caddr" ]]; then
        # An explicit empty Console address disables the old optional listener.
        management_listener="false"
    fi

    local s3_host management_host
    s3_host=$(extract_host_from_addr "$existing_addr")
    s3_p=$(extract_port_from_addr "$existing_addr" "")
    [[ -n "$s3_p" ]] ||
        err "Invalid S3 listener address from $s3_origin. Configure a host and a port from 1 to 65535." "$EXIT_INVALID_ARGS"
    if [[ -n "$s3_host" ]]; then validate_bind_host "$s3_host" "$s3_origin"; fi
    console_p=9001
    if [[ "$management_listener" == "true" ]]; then
        management_host=$(extract_host_from_addr "$existing_caddr")
        console_p=$(extract_port_from_addr "$existing_caddr" "")
        [[ -n "$console_p" ]] ||
            err "Invalid management listener address from $management_origin. Configure a host and a port from 1 to 65535." "$EXIT_INVALID_ARGS"
        if [[ -n "$management_host" ]]; then validate_bind_host "$management_host" "$management_origin"; fi
        case "$management_host" in
            ""|0.0.0.0|'[::]')
                printf '[WARNING] Upgrade keeps the management wildcard bind %s (%s). Review firewall rules, proxy routes, and host port mappings before remote access.\n' \
                    "$existing_caddr" "$management_origin" >&2
                ;;
        esac
        if [[ "$s3_p" == "$console_p" ]]; then
            case "$s3_host" in ""|0.0.0.0|'[::]') s3_host="" ;; esac
            case "$management_host" in ""|0.0.0.0|'[::]') management_host="" ;; esac
            if [[ -z "$s3_host" || -z "$management_host" || "$s3_host" == "$management_host" ]]; then
                err "S3 listener $existing_addr ($s3_origin) and management listener $existing_caddr ($management_origin) overlap. Configure distinct ports before upgrading." "$EXIT_INVALID_ARGS"
            fi
        fi
    fi
    validate_privileged_port_support "$s3_p" "$console_p" "$management_listener"

    prepare_and_validate_volumes "$existing_vol" 0 0 0
    existing_log=$(validate_safe_storage_path "$existing_log" "Existing RUSTFS_OBS_LOG_DIRECTORY")

    # Determine previous service user and active/enabled state prior to stopping.
    local active_unit_file="" prev_user="" need_uid_migration=0
    if [[ -f "$RUSTFS_SERVICE_FILE" ]]; then
        active_unit_file="$RUSTFS_SERVICE_FILE"
    elif [[ -f "$LEGACY_SERVICE_FILE" ]]; then
        active_unit_file="$LEGACY_SERVICE_FILE"
    fi
    if [[ -n "$active_unit_file" ]]; then
        prev_user=$(grep -E '^[[:space:]]*User=' "$active_unit_file" 2>/dev/null | tail -n1 | cut -d'=' -f2- | tr -d '[:space:]' || true)
    fi
    if [[ -z "$prev_user" || "$prev_user" == "root" ]]; then
        need_uid_migration=1
    elif [[ "$prev_user" != "$RUSTFS_USER" && "$FORCE_ACTION" != "1" ]]; then
        err "Existing systemd unit runs as custom User='$prev_user' (expected '$RUSTFS_USER' or legacy 'root'). Pass --force to migrate ownership to '$RUSTFS_USER'." "$EXIT_CONFLICT_ERR"
    elif [[ "$prev_user" != "$RUSTFS_USER" ]]; then
        need_uid_migration=1
    fi

    local rotated_creds=0
    if has_placeholder_or_default_credentials "$existing_ak" "$existing_sk"; then
        log_error "[SECURITY ALERT] Empty, placeholder, or default credentials detected in $RUSTFS_CONFIG_FILE."
        if [[ "$ROTATE_PLACEHOLDER_CREDS" == "1" ]]; then
            FINAL_ACCESS_KEY=$(generate_random_token 'A-Z0-9' 20)
            FINAL_SECRET_KEY=$(generate_random_token 'A-Za-z0-9_-' 40)
            rotated_creds=1
            info "Automatically rotating default/placeholder credentials to strong random keys."
        else
            err "Refusing to complete upgrade while default/placeholder credentials remain in $RUSTFS_CONFIG_FILE." "$EXIT_GENERAL_ERR"
        fi
    else
        FINAL_ACCESS_KEY="$existing_ak"
        FINAL_SECRET_KEY="$existing_sk"
    fi

    local legacy_enable_state=""
    if [[ "$UPGRADE_WAS_ACTIVE" == "1" ]]; then
        check_port_available "$s3_p" "$main_pid" "S3 listener $existing_addr ($s3_origin)"
        if [[ "$management_listener" == "true" ]]; then
            check_port_available "$console_p" "$main_pid" "management listener $existing_caddr ($management_origin)"
        fi
    fi
    if [[ -f "$LEGACY_SERVICE_FILE" ]]; then
        legacy_enable_state=$(systemctl is-enabled rustfs 2>/dev/null || true)
    fi

    # Back up binary, service file, and config file for atomic rollback.
    cp -a -- "$RUSTFS_BIN_PATH" "$TMP_DIR/rustfs.bin.bak"
    if [[ -f "$RUSTFS_SERVICE_FILE" || -L "$RUSTFS_SERVICE_FILE" ]]; then
        cp -a -- "$RUSTFS_SERVICE_FILE" "$TMP_DIR/rustfs.service.bak"
    fi
    if [[ -f "$RUSTFS_CONFIG_FILE" || -L "$RUSTFS_CONFIG_FILE" ]]; then
        cp -a -- "$RUSTFS_CONFIG_FILE" "$TMP_DIR/rustfs.cfg.bak"
    fi
    if [[ "$rotated_creds" == "0" && -L "$RUSTFS_CONFIG_FILE" ]]; then
        local config_link_metadata
        config_link_metadata=$(stat -Lc '%a %u:%g' "$RUSTFS_CONFIG_FILE")
        read -r UPGRADE_CONFIG_LINK_MODE UPGRADE_CONFIG_LINK_OWNER <<<"$config_link_metadata"
    fi
    UPGRADE_ROTATED_CREDENTIALS="$rotated_creds"
    UPGRADE_ROLLBACK_PENDING=1
    trap 'exit "$EXIT_SERVICE_ERR"' HUP INT TERM

    if [[ "$UPGRADE_WAS_ACTIVE" == "1" ]]; then
        info "Stopping RustFS service for upgrade..."
        systemctl stop rustfs || err "Failed to stop running rustfs.service." "$EXIT_SERVICE_ERR"
    else
        systemctl stop rustfs 2>/dev/null || true
        info "rustfs.service is currently stopped; upgrading files without forcing unintended startup unless previously active."
    fi

    # Provision rustfs:rustfs user and migrate directory ownership only when transitioning from legacy User=root.
    ensure_rustfs_system_user
    install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$RUSTFS_WORK_DIR"
    restore_selinux_context "$RUSTFS_WORK_DIR"
    prepare_and_validate_volumes "$existing_vol" "$need_uid_migration" 1 0
    existing_vol="$VALIDATED_VOLUMES_STR"
    local rw_paths_for_unit="$VALIDATED_RW_PATHS_STR"
    prepare_owned_directory_as_rustfs "$existing_log" "Log directory" "$need_uid_migration"

    install_rustfs_binary_atomic

    if [[ "$rotated_creds" == "1" ]]; then
        RUSTFS_PORT="$s3_p"
        CONSOLE_PORT="$console_p"
        if [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
            rotate_credentials_in_existing_config_atomic "$FINAL_ACCESS_KEY" "$FINAL_SECRET_KEY"
        else
            write_config_file_atomic "$FINAL_ACCESS_KEY" "$FINAL_SECRET_KEY" "$existing_vol" "$existing_addr" "$existing_caddr" "$existing_cen" "$existing_log"
        fi
    elif [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
        chown "root:${RUSTFS_GROUP}" "$RUSTFS_CONFIG_FILE"
        chmod 0640 "$RUSTFS_CONFIG_FILE"
    fi

    write_systemd_service_atomic "$rw_paths_for_unit" "$existing_log" "$s3_p" "$console_p" "$management_listener"

    run_systemctl_daemon_reload || err "systemctl daemon-reload failed." "$EXIT_SERVICE_ERR"
    if [[ "$UPGRADE_WAS_ACTIVE" == "1" ]]; then
        systemctl start rustfs || err "Upgraded service failed to start." "$EXIT_SERVICE_ERR"
        verify_service_healthy || err "Upgraded service failed post-start health check." "$EXIT_SERVICE_ERR"
        verify_running_listeners || err "Upgraded RustFS listener verification failed." "$EXIT_SERVICE_ERR"
    fi
    UPGRADE_REENABLE_ON_ABORT="$legacy_enable_state"
    reenable_upgrade_unit "$legacy_enable_state" || err "Failed to preserve the RustFS startup setting." "$EXIT_SERVICE_ERR"

    local data_url="" management_url="" web_url="" web_enabled=""
    if [[ "$UPGRADE_WAS_ACTIVE" == "1" ]]; then
        resolve_running_endpoints "$STABLE_SERVICE_PID" data_url management_url web_url web_enabled ||
            info "Could not read active listener settings. Connection URLs are unavailable."
        print_running_endpoints "$data_url" "$management_url" "$web_url" "$web_enabled"
    fi
    if [[ "$rotated_creds" == "1" ]]; then
        write_credentials_output_file "$data_url" "$management_url" "$web_url"
    fi
    UPGRADE_ROLLBACK_PENDING=0
    trap - HUP INT TERM

    # Remove separate legacy unit path if it differs from /etc/systemd/system/rustfs.service.
    if [[ -f "$LEGACY_SERVICE_FILE" ]] && [[ ! "$LEGACY_SERVICE_FILE" -ef "$RUSTFS_SERVICE_FILE" ]]; then
        rm -f "$LEGACY_SERVICE_FILE"
        run_systemctl_daemon_reload || true
    fi

    info "RustFS upgraded to v${RESOLVED_VERSION} and hardened (User=${RUSTFS_USER}, ProtectSystem=full)."
    if [[ "$rotated_creds" == "1" ]]; then
        echo ""
        if [[ "$NON_INTERACTIVE" == "1" || ! -t 1 ]]; then
            info "Rotated root credentials are stored in ${CREDENTIALS_OUT_FILE:-$RUSTFS_CONFIG_FILE}."
        else
            printf '%b[IMPORTANT] Insecure credentials were rotated. Save your new root credentials:%b\n' "$C_BOLD" "$C_RESET"
            echo "  Access Key : ${FINAL_ACCESS_KEY}"
            echo "  Secret Key : ${FINAL_SECRET_KEY}"
            if [[ -n "$CREDENTIALS_OUT_FILE" ]]; then
                echo "  Saved To   : ${CREDENTIALS_OUT_FILE} (mode 0600)"
            fi
        fi
        echo ""
    fi
}

uninstall_rustfs() {
    info "Starting RustFS uninstallation..."
    check_package_manager_conflicts
    if [[ -d /run/systemd/system ]] && systemctl is-active --quiet rustfs; then
        show_running_service_endpoints "$(systemctl show -p MainPID --value rustfs 2>/dev/null || true)"
    fi

    if [[ "$NON_INTERACTIVE" == "0" ]]; then
        local confirmation=""
        prompt_read "Uninstall RustFS binary, systemd service, and $RUSTFS_CONFIG_FILE? [y/N]: " "N" confirmation
        if [[ ! "$confirmation" =~ ^[yY]([eE][sS])?$ ]]; then
            info "Uninstallation cancelled."
            return 0
        fi
    fi

    local existing_vol="" existing_log=""
    if [[ -r "$RUSTFS_CONFIG_FILE" ]]; then
        existing_vol=$(read_existing_env_with_fallbacks "$RUSTFS_CONFIG_FILE" "RUSTFS_VOLUMES" "MINIO_VOLUMES")
        existing_log=$(read_existing_env_var "RUSTFS_OBS_LOG_DIRECTORY" "$RUSTFS_CONFIG_FILE")
        existing_log="${existing_log%/}"
    fi
    existing_vol="${existing_vol:-$RUSTFS_VOLUME}"
    existing_log="${existing_log:-$LOG_DIR}"
    existing_log="${existing_log%/}"

    # Pre-validate all purge paths BEFORE removing /etc/default/rustfs so invalid/symlink targets abort cleanly.
    local validated_purge_dirs=()
    local validated_purge_log=""
    if [[ "$PURGE_DATA" == "1" ]]; then
        if [[ -n "$existing_vol" ]]; then
            local purge_tokens=() ptok url_local safe_p exp_list exp_item existing_d dup_d
            read -r -a purge_tokens <<<"$existing_vol"
            if (( ${#purge_tokens[@]} > 0 )); then
                for ptok in "${purge_tokens[@]}"; do
                    if [[ "$ptok" =~ ^https?:// ]]; then
                        url_local=$(extract_local_path_from_volume_url "$ptok")
                        ptok="$url_local"
                    fi
                    if [[ "$ptok" == *"{"* || "$ptok" == *"}"* ]]; then
                        exp_list=$(expand_numeric_ellipsis_paths "$ptok")
                        while IFS= read -r exp_item; do
                            [[ -n "$exp_item" ]] || continue
                            safe_p=$(validate_safe_storage_path "$exp_item" "Purge data directory")
                            dup_d=0
                            if (( ${#validated_purge_dirs[@]} > 0 )); then
                                for existing_d in "${validated_purge_dirs[@]}"; do
                                    [[ "$existing_d" == "$safe_p" ]] && { dup_d=1; break; }
                                done
                            fi
                            (( dup_d == 0 )) && validated_purge_dirs+=("$safe_p")
                        done <<<"$exp_list"
                    else
                        safe_p=$(validate_safe_storage_path "$ptok" "Purge data directory")
                        dup_d=0
                        if (( ${#validated_purge_dirs[@]} > 0 )); then
                            for existing_d in "${validated_purge_dirs[@]}"; do
                                [[ "$existing_d" == "$safe_p" ]] && { dup_d=1; break; }
                            done
                        fi
                        (( dup_d == 0 )) && validated_purge_dirs+=("$safe_p")
                    fi
                done
            fi
        fi
        if [[ -n "$existing_log" ]]; then
            validated_purge_log=$(validate_safe_storage_path "$existing_log" "Purge log directory")
        fi
    fi

    if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
        systemctl stop rustfs 2>/dev/null || true
        systemctl disable rustfs 2>/dev/null || true
    fi
    if [[ -e "$RUSTFS_SERVICE_FILE" || -L "$RUSTFS_SERVICE_FILE" || -e "$LEGACY_SERVICE_FILE" || -L "$LEGACY_SERVICE_FILE" ]]; then
        rm -f "$RUSTFS_SERVICE_FILE" "$LEGACY_SERVICE_FILE"
        info "Removed systemd service unit."
    fi
    if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
        systemctl daemon-reload 2>/dev/null || true
        systemctl reset-failed rustfs 2>/dev/null || true
    fi

    if [[ -e "$RUSTFS_CONFIG_FILE" || -L "$RUSTFS_CONFIG_FILE" ]]; then
        rm -f "$RUSTFS_CONFIG_FILE"
        info "Removed configuration file $RUSTFS_CONFIG_FILE."
    fi

    if [[ -e "$RUSTFS_BIN_PATH" || -L "$RUSTFS_BIN_PATH" ]]; then
        rm -f "$RUSTFS_BIN_PATH"
        info "Removed binary $RUSTFS_BIN_PATH."
    fi

    if [[ "$PURGE_DATA" == "1" ]]; then
        local dir_to_purge
        if (( ${#validated_purge_dirs[@]} > 0 )); then
            for dir_to_purge in "${validated_purge_dirs[@]}"; do
                if [[ -d "$dir_to_purge" ]]; then
                    safe_rm_rf_dir "$dir_to_purge"
                    info "Purged data directory: $dir_to_purge"
                fi
            done
        fi
        if [[ -n "$validated_purge_log" && -d "$validated_purge_log" ]]; then
            safe_rm_rf_dir "$validated_purge_log"
            info "Purged log directory: $validated_purge_log"
        fi
        if [[ -d "$RUSTFS_WORK_DIR" ]]; then
            safe_rm_rf_dir "$RUSTFS_WORK_DIR"
        fi
    else
        info "Preserved data directory (${existing_vol:-/data/rustfs0}), logs (${existing_log:-/var/log/rustfs}), and system user '$RUSTFS_USER' (preventing UID reuse)."
        info "Pass '--purge-data' during uninstall if you wish to delete stored data and logs."
    fi

    info "RustFS uninstallation complete."
}

status_rustfs() {
    echo "=== RustFS Installation Status ==="
    if [[ -x "$RUSTFS_BIN_PATH" ]]; then
        echo "Binary       : $RUSTFS_BIN_PATH ($("$RUSTFS_BIN_PATH" --version 2>/dev/null | head -n1 || echo 'unknown'))"
    elif [[ -x "$PKG_BIN_PATH" ]]; then
        echo "Binary       : $PKG_BIN_PATH (package-managed: $("$PKG_BIN_PATH" --version 2>/dev/null | head -n1 || echo 'unknown'))"
    else
        echo "Binary       : not installed"
    fi

    local unit_display="not found"
    if [[ -f "$RUSTFS_SERVICE_FILE" ]]; then
        unit_display="$RUSTFS_SERVICE_FILE"
    elif [[ -f "$LEGACY_SERVICE_FILE" ]]; then
        unit_display="$LEGACY_SERVICE_FILE"
    elif [[ -f "$PKG_DEB_SERVICE_FILE" ]]; then
        unit_display="$PKG_DEB_SERVICE_FILE"
    fi
    echo "Service Unit : $unit_display"

    if [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
        local cfg_info=""
        cfg_info=$(stat -c '%n (%a %U:%G)' "$RUSTFS_CONFIG_FILE" 2>/dev/null || echo "$RUSTFS_CONFIG_FILE")
        echo "Config File  : $cfg_info"
    else
        echo "Config File  : not found"
    fi

    echo "System User  : $(id "$RUSTFS_USER" 2>/dev/null || echo 'not created')"
    if [[ "$unit_display" != "not found" ]]; then
        if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
            local state
            state=$(systemctl show -p ActiveState --value rustfs 2>/dev/null || true)
            printf 'Service State: %s\n' "${state:-unavailable}"
            if [[ "$state" == "active" ]]; then
                show_running_service_endpoints "$(systemctl show -p MainPID --value rustfs 2>/dev/null || true)"
            fi
        fi
    else
        echo "Service State: not installed"
    fi
}

# --- Entrypoint ---
main() {
    parse_args "$@"

    if [[ "$ACTION" == "status" ]]; then
        status_rustfs
        exit 0
    fi

    if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
        err "This script must be run as root. Example: sudo bash install_rustfs.sh" "$EXIT_GENERAL_ERR"
    fi

    [[ "$(uname -s)" == "Linux" ]] || err "This installer only supports Linux." "$EXIT_GENERAL_ERR"

    detect_tty
    acquire_lock

    if [[ -z "$ACTION" ]]; then
        if [[ "$NON_INTERACTIVE" == "1" ]]; then
            ACTION="install"
        else
            echo ""
            echo "RustFS Installer & Lifecycle Manager (v${SCRIPT_VERSION})"
            echo "  1) Install RustFS"
            echo "  2) Uninstall RustFS"
            echo "  3) Upgrade & Harden RustFS"
            echo "  4) Show RustFS Status"
            local choice=""
            prompt_read "Enter your choice [1-4]: " "" choice
            case "$choice" in
                1) ACTION="install" ;;
                2) ACTION="uninstall" ;;
                3) ACTION="upgrade" ;;
                4) status_rustfs; exit 0 ;;
                *) err "Invalid selection '$choice'. Choose a number between 1 and 4." "$EXIT_INVALID_ARGS" ;;
            esac
        fi
    fi

    if [[ "$ACTION" == "install" || "$ACTION" == "upgrade" ]]; then
        run_preflight_checks
    fi

    case "$ACTION" in
        install)   install_rustfs ;;
        upgrade)   upgrade_rustfs ;;
        uninstall) uninstall_rustfs ;;
        status)    status_rustfs ;;
        *)         err "Unsupported action: $ACTION" "$EXIT_INVALID_ARGS" ;;
    esac
}

main "$@"
