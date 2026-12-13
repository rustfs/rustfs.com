#!/usr/bin/env bash
#
# RustFS Official Linux Installer, Upgrader, and Uninstaller
#
# Security & automation guarantees:
#   - Generates cryptographically random root credentials from /dev/urandom
#     (or validates operator-supplied credentials) and rejects placeholders.
#   - Runs the daemon under an unprivileged rustfs:rustfs system account with
#     systemd filesystem sandboxing (ProtectSystem=full + explicit ReadWritePaths).
#   - Verifies SHA-256 checksums of immutable versioned release archives before
#     extracting or installing the binary (fail-closed).
#   - Detects missing dependencies (such as unzip) with distro-specific install
#     instructions and optional automatic installation (--install-deps).
#   - Supports both interactive TTY usage and unattended CI/CD automation.
#
# License: Apache-2.0

set -euo pipefail
umask 077

# Ensure standard system sbin directories are on PATH (required on Debian/su).
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:${PATH:-}"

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
readonly LOCK_FILE="/run/lock/rustfs-installer.lock"
readonly MIN_GLIBC_VERSION="2.31"

readonly DEFAULT_DL_BASE_URL="https://dl.rustfs.com/artifacts/rustfs/release"
readonly DEFAULT_GH_RELEASES_URL="https://github.com/rustfs/rustfs/releases"
readonly DEFAULT_VERSION_API_URL="https://version.rustfs.com/latest.json"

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
RUSTFS_PORT="${RUSTFS_PORT:-}"
CONSOLE_PORT="${RUSTFS_CONSOLE_PORT:-}"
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
PORT_CMD=""
PKG_MANAGER=""
ARCH=""
LIBC_VARIANT=""
RESOLVED_VERSION=""
PKG_FILENAME=""
PKG_URL=""
TMP_DIR=""
RUSTFS_BIN_FOUND=""
TTY_FD_AVAILABLE=0
LOCK_FD=""
FINAL_ACCESS_KEY=""
FINAL_SECRET_KEY=""
CREDENTIALS_WERE_GENERATED=0
VALIDATED_VOLUMES_STR=""
VALIDATED_RW_PATHS_STR=""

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
    if [[ -n "${TMP_DIR:-}" && -d "${TMP_DIR:-}" ]]; then
        rm -rf "$TMP_DIR"
    fi
}
trap cleanup EXIT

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
  --mirror <url>          Override artifact base URL (default: https://dl.rustfs.com/artifacts/rustfs/release)
  --expected-sha256 <hex> Pin exact 64-hex SHA-256 digest for air-gapped or custom mirrors
  --no-rotate-placeholder-creds
                          Fail upgrade instead of auto-rotating legacy placeholder credentials

Service & Network Options:
  --bind-host <ip>        Bind IP for S3 and Console listeners (default: 0.0.0.0; supports IPv6)
  --port <1-65535>        S3/Admin API port (default: 9000)
  --console-port <port>   Web Console port (default: 9001)
  --no-console            Disable Web Console listener (sets RUSTFS_CONSOLE_ENABLE=false)
  --data-dir <path>       Data storage path(s), space-separated for multiple drives (default: /data/rustfs0)
  --log-dir <path>        Log directory path (default: /var/log/rustfs)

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
            install|upgrade|uninstall|status)
                [[ -n "$ACTION" && "$ACTION" != "$1" ]] && err "Conflicting actions specified: '$ACTION' and '$1'." "$EXIT_INVALID_ARGS"
                ACTION="$1"
                shift
                ;;
            --install) ACTION="install"; shift ;;
            --upgrade) ACTION="upgrade"; shift ;;
            --uninstall) ACTION="uninstall"; shift ;;
            --status) ACTION="status"; shift ;;
            -y|--yes|--non-interactive)
                NON_INTERACTIVE=1
                shift
                ;;
            --install-deps)
                INSTALL_DEPS=1
                shift
                ;;
            --idempotent)
                IDEMPOTENT=1
                shift
                ;;
            --force)
                FORCE_ACTION=1
                shift
                ;;
            --purge-data)
                PURGE_DATA=1
                shift
                ;;
            --no-rotate-placeholder-creds)
                ROTATE_PLACEHOLDER_CREDS=0
                shift
                ;;
            --version)
                [[ $# -lt 2 ]] && err "--version requires a value." "$EXIT_INVALID_ARGS"
                TARGET_VERSION="$2"
                shift 2
                ;;
            --mirror)
                [[ $# -lt 2 ]] && err "--mirror requires a URL." "$EXIT_INVALID_ARGS"
                DL_BASE_URL="${2%/}"
                shift 2
                ;;
            --expected-sha256)
                [[ $# -lt 2 ]] && err "--expected-sha256 requires a 64-character hex SHA-256." "$EXIT_INVALID_ARGS"
                EXPECTED_SHA256="${2,,}"
                shift 2
                ;;
            --bind-host)
                [[ $# -lt 2 ]] && err "--bind-host requires an IP address." "$EXIT_INVALID_ARGS"
                BIND_HOST="$2"
                shift 2
                ;;
            --port)
                [[ $# -lt 2 ]] && err "--port requires a port number." "$EXIT_INVALID_ARGS"
                RUSTFS_PORT="$2"
                shift 2
                ;;
            --console-port)
                [[ $# -lt 2 ]] && err "--console-port requires a port number." "$EXIT_INVALID_ARGS"
                CONSOLE_PORT="$2"
                shift 2
                ;;
            --no-console)
                CONSOLE_ENABLE="false"
                shift
                ;;
            --data-dir)
                [[ $# -lt 2 ]] && err "--data-dir requires a directory path." "$EXIT_INVALID_ARGS"
                RUSTFS_VOLUME="$2"
                shift 2
                ;;
            --log-dir)
                [[ $# -lt 2 ]] && err "--log-dir requires a directory path." "$EXIT_INVALID_ARGS"
                LOG_DIR="$2"
                shift 2
                ;;
            --access-key)
                [[ $# -lt 2 ]] && err "--access-key requires a value." "$EXIT_INVALID_ARGS"
                log_error "Passing --access-key on the command line may expose credentials in process listings; prefer --access-key-file or RUSTFS_ACCESS_KEY."
                INPUT_ACCESS_KEY="$2"
                shift 2
                ;;
            --access-key-file)
                [[ $# -lt 2 ]] && err "--access-key-file requires a file path." "$EXIT_INVALID_ARGS"
                INPUT_ACCESS_KEY_FILE="$2"
                shift 2
                ;;
            --secret-key)
                [[ $# -lt 2 ]] && err "--secret-key requires a value." "$EXIT_INVALID_ARGS"
                log_error "Passing --secret-key on the command line exposes secrets in /proc/<pid>/cmdline; prefer --secret-key-file."
                INPUT_SECRET_KEY="$2"
                shift 2
                ;;
            --secret-key-file)
                [[ $# -lt 2 ]] && err "--secret-key-file requires a file path." "$EXIT_INVALID_ARGS"
                INPUT_SECRET_KEY_FILE="$2"
                shift 2
                ;;
            --credentials-file)
                [[ $# -lt 2 ]] && err "--credentials-file requires a file path." "$EXIT_INVALID_ARGS"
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

    case "$CONSOLE_ENABLE" in
        true|false) ;;
        *) err "Invalid RUSTFS_CONSOLE_ENABLE value '$CONSOLE_ENABLE': expected 'true' or 'false'." "$EXIT_INVALID_ARGS" ;;
    esac

    case "$OBS_LOG_LEVEL" in
        error|info|debug|trace|off) ;;
        *) err "Invalid RUSTFS_OBS_LOGGER_LEVEL value '$OBS_LOG_LEVEL': expected 'error', 'info', 'debug', 'trace', or 'off'." "$EXIT_INVALID_ARGS" ;;
    esac
}

# --- Terminal & Interactive Prompt Helpers ---
detect_tty() {
    if [[ "$NON_INTERACTIVE" == "1" ]]; then
        TTY_FD_AVAILABLE=0
        return
    fi
    if [[ -t 0 ]]; then
        TTY_FD_AVAILABLE=1
    elif [[ -r /dev/tty && -w /dev/tty ]] && (: </dev/tty) 2>/dev/null; then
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
    else
        err "Interactive input is required, but no TTY is available. Pass an explicit action and '--yes' (e.g., 'install --yes') for unattended execution." "$EXIT_INVALID_ARGS"
    fi

    reply="${reply:-$default_val}"
    printf -v "$__resultvar" '%s' "$reply"
}

# --- Concurrency Lock ---
acquire_lock() {
    mkdir -p "$(dirname "$LOCK_FILE")" 2>/dev/null || true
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
        pacman)  echo "sudo pacman -Sy --noconfirm ${pkgs[*]}" ;;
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
        pacman) pacman -Sy --noconfirm "${pkgs[@]}" ;;
        apk)    apk add --no-cache "${pkgs[@]}" ;;
        *)      err "Automatic dependency installation is not supported on this distribution. Please install manually: ${pkgs[*]}" "$EXIT_MISSING_DEPS" ;;
    esac
}

ensure_dependencies() {
    detect_pkg_manager

    local core_cmds=(systemctl mktemp grep sort find awk tr head sha256sum install)
    local missing_core=()
    local installable_pkgs=()
    local cmd

    for cmd in "${core_cmds[@]}"; do
        command -v "$cmd" >/dev/null 2>&1 || missing_core+=("$cmd")
    done
    if [[ ${#missing_core[@]} -ne 0 ]]; then
        err "Missing mandatory base OS utilities: ${missing_core[*]}. Ensure this is a systemd-based Linux host with coreutils installed." "$EXIT_MISSING_DEPS"
    fi

    # Download client check (prefer curl, fall back to wget).
    if command -v curl >/dev/null 2>&1; then
        DOWNLOAD_CMD="curl"
    elif command -v wget >/dev/null 2>&1; then
        DOWNLOAD_CMD="wget"
    else
        installable_pkgs+=("curl" "ca-certificates")
    fi

    # Explicit unzip check with clear installation guidance.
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
        if [[ -z "$DOWNLOAD_CMD" ]]; then
            if command -v curl >/dev/null 2>&1; then
                DOWNLOAD_CMD="curl"
            elif command -v wget >/dev/null 2>&1; then
                DOWNLOAD_CMD="wget"
            else
                err "Neither 'curl' nor 'wget' is available." "$EXIT_MISSING_DEPS"
            fi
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
        version=$(ldd --version 2>&1 | head -n1 | grep -oE '[0-9]+(\.[0-9]+)+' | tail -n1 || true)
    fi

    echo "$version"
}

detect_systemd_major_version() {
    local ver=""
    ver=$(systemctl --version 2>/dev/null | head -n1 | awk '{print $2}' || true)
    if [[ "$ver" =~ ^[0-9]+$ ]]; then
        echo "$ver"
    else
        echo "250"
    fi
}

run_preflight_checks() {
    if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
        err "This script must be run as root. Example: sudo bash install_rustfs.sh" "$EXIT_GENERAL_ERR"
    fi

    [[ "$(uname -s)" == "Linux" ]] || err "This installer only supports Linux." "$EXIT_GENERAL_ERR"

    if [[ "$ACTION" != "status" ]] && [[ ! -d /run/systemd/system ]]; then
        err "systemd does not appear to be running as PID 1 (/run/systemd/system missing). Use the official container image or standalone binary in non-systemd environments." "$EXIT_GENERAL_ERR"
    fi

    detect_tty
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
    if [[ -f "$PKG_BIN_PATH" || -f "$PKG_DEB_SERVICE_FILE" ]]; then
        err "Detected existing package-managed RustFS files ($PKG_BIN_PATH or $PKG_DEB_SERVICE_FILE). Remove the package installation first to avoid dual-service conflicts." "$EXIT_CONFLICT_ERR"
    fi
}

# --- Network & HTTP Helpers (TLS >= 1.2 Enforced) ---
http_fetch() {
    local url="$1"
    local dest="$2"
    local max_time="${3:-600}"
    if [[ "$DOWNLOAD_CMD" == "curl" ]]; then
        curl --proto '=https' --tlsv1.2 -fsSL --connect-timeout 15 --max-time "$max_time" --retry 3 -o "$dest" "$url"
    else
        wget --https-only --secure-protocol=TLSv1_2 -q --timeout=30 --tries=3 -O "$dest" "$url"
    fi
}

resolve_target_version() {
    local requested="${TARGET_VERSION#v}"
    if [[ -n "$requested" && "$requested" != "latest" ]]; then
        [[ "$requested" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9.]+)?$ ]] ||
            err "Invalid --version format '$TARGET_VERSION'. Expected SemVer such as 1.0.7." "$EXIT_INVALID_ARGS"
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
    elif [[ "$DOWNLOAD_CMD" == "wget" ]]; then
        local effective_url tag
        effective_url=$(wget --https-only --secure-protocol=TLSv1_2 --timeout=15 --tries=2 --spider -S "${DEFAULT_GH_RELEASES_URL}/latest" 2>&1 | awk '/^[[:space:]]*[Ll]ocation:/ {loc=$2} END {gsub(/\r/, "", loc); print loc}' || true)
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
        [[ "$EXPECTED_SHA256" =~ ^[0-9a-f]{64}$ ]] ||
            err "Invalid --expected-sha256 '$EXPECTED_SHA256': must be 64 lowercase hexadecimal characters." "$EXIT_INVALID_ARGS"
        echo "$EXPECTED_SHA256"
        return 0
    fi

    local sums_file="$TMP_DIR/SHA256SUMS"
    local candidate_urls=(
        "${DL_BASE_URL}/SHA256SUMS-v${RESOLVED_VERSION}"
        "${DL_BASE_URL}/SHA256SUMS"
        "${DEFAULT_GH_RELEASES_URL}/download/${RESOLVED_VERSION}/SHA256SUMS"
        "${DEFAULT_GH_RELEASES_URL}/download/v${RESOLVED_VERSION}/SHA256SUMS"
    )

    local url digest=""
    for url in "${candidate_urls[@]}"; do
        if http_fetch "$url" "$sums_file" 30 2>/dev/null; then
            digest=$(awk -v target="$archive_name" '
                NF >= 2 {
                    file = $2
                    sub(/^\*/, "", file)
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
    local gh_fallback_url="${DEFAULT_GH_RELEASES_URL}/download/${RESOLVED_VERSION}/${PKG_FILENAME}"

    local expected_hash
    expected_hash=$(lookup_expected_sha256 "$PKG_FILENAME")

    local zip_dest="$TMP_DIR/$PKG_FILENAME"
    info "Downloading $PKG_FILENAME from $PKG_URL..."
    if ! http_fetch "$PKG_URL" "$zip_dest" 600; then
        log_error "Primary mirror download failed ($PKG_URL); falling back to GitHub Releases ($gh_fallback_url)..."
        http_fetch "$gh_fallback_url" "$zip_dest" 600 || err "Failed to download $PKG_FILENAME from all mirrors." "$EXIT_GENERAL_ERR"
    fi

    local actual_hash
    actual_hash=$(sha256sum -- "$zip_dest" | awk '{print tolower($1)}')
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

    # Smoke-test binary execution and ABI compatibility before touching host paths.
    local ver_out
    ver_out=$("$RUSTFS_BIN_FOUND" --version 2>&1) || err "Downloaded rustfs binary failed ABI smoke check (--version): $ver_out"
    info "Verified binary execution: $(printf '%s' "$ver_out" | head -n1)"
}

install_rustfs_binary_atomic() {
    local bin_dir
    bin_dir=$(dirname "$RUSTFS_BIN_PATH")
    (umask 022 && mkdir -p "$bin_dir") || err "Failed to create binary directory '$bin_dir'."
    local staged_bin="${RUSTFS_BIN_PATH}.new.$$"
    install -m 0755 -o root -g root "$RUSTFS_BIN_FOUND" "$staged_bin" || err "Failed to stage binary at $staged_bin."
    mv -f "$staged_bin" "$RUSTFS_BIN_PATH" || {
        rm -f "$staged_bin"
        err "Failed to atomically move binary into $RUSTFS_BIN_PATH."
    }
    restore_selinux_context "$RUSTFS_BIN_PATH"
    info "Installed verified binary at $RUSTFS_BIN_PATH"
}

# --- Port & Network Validation ---
validate_bind_host() {
    local host="$1"
    [[ "$host" =~ ^(\[[0-9a-fA-F:]+\]|[0-9a-zA-Z.:_-]+)$ ]] || err "Invalid --bind-host '$host'." "$EXIT_INVALID_ARGS"
}

format_listen_addr() {
    local host="$1"
    local port="$2"
    if [[ "$host" == *:* && "$host" != \[*\] ]]; then
        printf '[%s]:%s' "$host" "$port"
    else
        printf '%s:%s' "$host" "$port"
    fi
}

port_in_use_procfs() {
    local port="$1"
    local hex_port
    hex_port=$(printf '%04X' "$port")
    awk -v hp="$hex_port" '
        NR > 1 && $4 == "0A" {
            split($2, addr, ":")
            if (toupper(addr[2]) == hp) { found = 1; exit 0 }
        }
        END { exit(found ? 0 : 1) }
    ' /proc/net/tcp /proc/net/tcp6 2>/dev/null
}

check_port_available() {
    local port="$1"
    [[ "$port" =~ ^[0-9]+$ ]] || err "Invalid port '$port': must be numeric." "$EXIT_INVALID_ARGS"
    (( port >= 1 && port <= 65535 )) || err "Invalid port '$port': must be between 1 and 65535." "$EXIT_INVALID_ARGS"

    local occupied=0
    case "$PORT_CMD" in
        ss)      ss -ltnH "( sport = :$port )" 2>/dev/null | grep -q . && occupied=1 ;;
        lsof)    lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 && occupied=1 ;;
        netstat) netstat -ltn 2>/dev/null | awk '{print $4}' | grep -qE "(^|:)${port}$" && occupied=1 ;;
        procfs)  port_in_use_procfs "$port" && occupied=1 ;;
    esac

    [[ "$occupied" -eq 1 ]] && err "TCP port $port is already in use on this host." "$EXIT_CONFLICT_ERR"
    info "TCP port $port is available."
}

# --- Cryptographic Credential Generation & Validation (CWE-798) ---
generate_random_token() {
    local charset="$1"
    local length="$2"
    [[ -r /dev/urandom ]] || err "/dev/urandom is not readable; cannot generate cryptographic credentials."
    local token
    token=$(LC_ALL=C tr -dc "$charset" </dev/urandom | head -c "$length" || true)
    [[ "${#token}" -eq "$length" ]] || err "Failed to gather sufficient entropy for credential generation."
    printf '%s' "$token"
}

is_forbidden_credential() {
    local val="$1"
    local lower="${val,,}"
    case "$lower" in
        ""|"rustfsadmin"|"minioadmin"|"<your access key>"|"<your secret key>"|"<changeme>"|"changeme"|"replace_with_unique_access_key"|"replace_with_unique_secret_key"|"admin"|"password"|"root"|"12345678")
            return 0
            ;;
    esac
    # Reject template angle brackets or characters unsafe in systemd EnvironmentFile.
    if [[ "$val" == *"<"* || "$val" == *">"* || "$val" =~ [[:space:]\"\'\\\`\$] ]]; then
        return 0
    fi
    return 1
}

resolve_and_validate_credentials() {
    local ak="" sk="" generated=0

    if [[ -n "$INPUT_ACCESS_KEY_FILE" ]]; then
        [[ -r "$INPUT_ACCESS_KEY_FILE" ]] || err "Cannot read --access-key-file '$INPUT_ACCESS_KEY_FILE'." "$EXIT_INVALID_ARGS"
        ak=$(tr -d '\r\n' <"$INPUT_ACCESS_KEY_FILE")
    elif [[ -n "$INPUT_ACCESS_KEY" ]]; then
        ak="$INPUT_ACCESS_KEY"
    fi

    if [[ -n "$INPUT_SECRET_KEY_FILE" ]]; then
        [[ -r "$INPUT_SECRET_KEY_FILE" ]] || err "Cannot read --secret-key-file '$INPUT_SECRET_KEY_FILE'." "$EXIT_INVALID_ARGS"
        sk=$(tr -d '\r\n' <"$INPUT_SECRET_KEY_FILE")
    elif [[ -n "$INPUT_SECRET_KEY" ]]; then
        sk="$INPUT_SECRET_KEY"
    fi

    if [[ -z "$ak" && -z "$sk" ]]; then
        ak=$(generate_random_token 'A-Z0-9' 20)
        sk=$(generate_random_token 'A-Za-z0-9_-' 40)
        generated=1
        info "Generated cryptographically random administrator credentials."
    elif [[ -z "$ak" || -z "$sk" ]]; then
        err "Both access key and secret key must be provided together when specifying custom credentials." "$EXIT_INVALID_ARGS"
    fi

    (( ${#ak} >= 8 )) || err "Access key must be at least 8 characters long." "$EXIT_INVALID_ARGS"
    (( ${#sk} >= 16 )) || err "Secret key must be at least 16 characters long." "$EXIT_INVALID_ARGS"
    [[ "$ak" != "$sk" ]] || err "Access key and secret key must not be identical." "$EXIT_INVALID_ARGS"
    is_forbidden_credential "$ak" && err "Access key contains a forbidden default, placeholder, or unsafe character." "$EXIT_INVALID_ARGS"
    is_forbidden_credential "$sk" && err "Secret key contains a forbidden default, placeholder, or unsafe character." "$EXIT_INVALID_ARGS"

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

ensure_rustfs_system_user() {
    local nologin_shell
    nologin_shell=$(resolve_nologin_shell)

    if ! getent group "$RUSTFS_GROUP" >/dev/null 2>&1; then
        groupadd --system "$RUSTFS_GROUP" || err "Failed to create system group '$RUSTFS_GROUP'."
        info "Created unprivileged system group '$RUSTFS_GROUP'."
    fi

    if ! getent passwd "$RUSTFS_USER" >/dev/null 2>&1; then
        useradd --system \
            --gid "$RUSTFS_GROUP" \
            --home-dir "$RUSTFS_WORK_DIR" \
            --no-create-home \
            --shell "$nologin_shell" \
            --comment "RustFS Object Storage Daemon" \
            "$RUSTFS_USER" || err "Failed to create system user '$RUSTFS_USER'."
        info "Created unprivileged system user '$RUSTFS_USER' (shell: $nologin_shell)."
    fi
}

run_as_rustfs_user() {
    if command -v runuser >/dev/null 2>&1; then
        runuser -u "$RUSTFS_USER" -- "$@"
    else
        # shellcheck disable=SC2016
        su -s /bin/sh "$RUSTFS_USER" -c 'exec "$@"' -- sh "$@"
    fi
}

restore_selinux_context() {
    local target_path="$1"
    if command -v selinuxenabled >/dev/null 2>&1 && selinuxenabled 2>/dev/null; then
        if command -v restorecon >/dev/null 2>&1; then
            restorecon -FR "$target_path" >/dev/null 2>&1 || true
        fi
    fi
}

validate_safe_storage_path() {
    local raw_path="$1"
    local label="$2"

    [[ -n "$raw_path" ]] || err "No $label path provided." "$EXIT_INVALID_ARGS"
    [[ "$raw_path" == /* ]] || err "$label '$raw_path' must be an absolute path starting with '/'." "$EXIT_INVALID_ARGS"
    if [[ "$raw_path" =~ [[:space:]\"\'\\\`\$] ]]; then
        err "$label '$raw_path' must not contain whitespace, quotes, or shell metacharacters." "$EXIT_INVALID_ARGS"
    fi
    if [[ -L "$raw_path" ]]; then
        err "$label '$raw_path' must not be a symbolic link." "$EXIT_INVALID_ARGS"
    fi

    local canonical="$raw_path"
    if command -v realpath >/dev/null 2>&1; then
        canonical=$(realpath -m -- "$raw_path")
    fi

    case "$canonical" in
        /|/bin|/boot|/dev|/etc|/home|/lib|/lib64|/opt|/proc|/root|/run|/sbin|/srv|/sys|/usr|/usr/bin|/usr/local|/var|/var/log)
            err "$label '$canonical' points to a protected OS directory; choose a dedicated subdirectory such as /data/rustfs0." "$EXIT_INVALID_ARGS"
            ;;
        /tmp|/tmp/*|/var/tmp|/var/tmp/*)
            err "$label '$canonical' cannot reside under /tmp or /var/tmp because systemd PrivateTmp=true isolates those paths." "$EXIT_INVALID_ARGS"
            ;;
        /root/*)
            err "$label '$canonical' cannot reside under /root because /root (mode 0700) is inaccessible to the unprivileged '$RUSTFS_USER' service user." "$EXIT_INVALID_ARGS"
            ;;
    esac

    printf '%s' "$canonical"
}

prepare_owned_directory_as_rustfs() {
    local target_dir="$1"
    local label="$2"
    local migrate_existing_tree="${3:-0}"

    local parent_dir
    parent_dir=$(dirname "$target_dir")
    if [[ ! -d "$parent_dir" ]]; then
        (umask 022 && mkdir -p "$parent_dir") || err "Failed to create parent directory '$parent_dir' for $label."
    fi

    # Initiate directory creation as the unprivileged rustfs sub-user when parent permissions allow;
    # otherwise create the leaf directory owned by rustfs:rustfs with mode 0750.
    if [[ ! -e "$target_dir" ]]; then
        if ! run_as_rustfs_user mkdir -m 0750 "$target_dir" 2>/dev/null; then
            install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$target_dir" ||
                err "Failed to create $label '$target_dir'."
        fi
    else
        [[ -d "$target_dir" && ! -L "$target_dir" ]] || err "$label '$target_dir' exists and is not a regular directory."
        chown "${RUSTFS_USER}:${RUSTFS_GROUP}" "$target_dir" || err "Failed to set ownership on '$target_dir'."
        chmod 0750 "$target_dir" || err "Failed to set permissions on '$target_dir'."
        if [[ "$migrate_existing_tree" == "1" ]]; then
            # Use -P so recursive ownership migration never follows symlinks.
            chown -RP "${RUSTFS_USER}:${RUSTFS_GROUP}" "$target_dir" ||
                err "Failed to migrate ownership of existing files in '$target_dir' to ${RUSTFS_USER}:${RUSTFS_GROUP}."
        fi
    fi

    restore_selinux_context "$target_dir"

    # Execute a real create/delete probe as the unprivileged rustfs sub-user to catch parent traversal issues early.
    local probe_file="${target_dir}/.rustfs-perm-probe.$$"
    if ! (run_as_rustfs_user touch "$probe_file" && run_as_rustfs_user rm -f "$probe_file") 2>/dev/null; then
        rm -f "$probe_file" 2>/dev/null || true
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

prepare_and_validate_volumes() {
    local raw_volumes="$1"
    local migrate_existing="${2:-0}"
    local prepare_dirs="${3:-1}"
    [[ -n "$raw_volumes" ]] || err "No data volume path provided." "$EXIT_INVALID_ARGS"
    if [[ "$raw_volumes" =~ [\"\'\\\`\$] || "$raw_volumes" == *$'\n'* ]]; then
        err "Volume specification '$raw_volumes' contains unsafe quotes or shell metacharacters." "$EXIT_INVALID_ARGS"
    fi

    local tokens=()
    read -r -a tokens <<<"$raw_volumes"
    [[ ${#tokens[@]} -gt 0 ]] || err "No data volume path provided." "$EXIT_INVALID_ARGS"

    local normalized_tokens=()
    local rw_paths=()
    local local_plain_paths=()
    local tok clean_path parent_path
    for tok in "${tokens[@]}"; do
        if [[ "$tok" =~ ^https?:// ]]; then
            # Distributed peer endpoint URL: preserve token as-is.
            normalized_tokens+=("$tok")
        elif [[ "$tok" == *"{"*"..."*"}"* ]]; then
            # Ellipsis notation (e.g., /data/vol{1...4}): validate and prepare parent directory.
            parent_path=$(dirname "${tok%%\{*}x")
            parent_path=$(validate_safe_storage_path "$parent_path" "Data volume parent directory")
            if [[ "$prepare_dirs" == "1" ]]; then
                prepare_owned_directory_as_rustfs "$parent_path" "Data volume parent directory" "$migrate_existing"
            fi
            normalized_tokens+=("$tok")
            rw_paths+=("$parent_path")
        else
            clean_path=$(validate_safe_storage_path "$tok" "Data directory")
            local_plain_paths+=("$clean_path")
            normalized_tokens+=("$clean_path")
            rw_paths+=("$clean_path")
        fi
    done

    # Pre-flight check: RustFS requires distinct backing block devices for multi-volume local erasure sets.
    if (( ${#local_plain_paths[@]} > 1 )) && [[ "${RUSTFS_UNSAFE_BYPASS_DISK_CHECK:-false}" != "true" ]] && [[ "$migrate_existing" != "1" ]]; then
        local seen_devs=()
        local seen_paths=()
        local p dev_id idx
        for p in "${local_plain_paths[@]}"; do
            dev_id=$(resolve_backing_device_id "$p")
            if [[ -n "$dev_id" ]]; then
                for idx in "${!seen_devs[@]}"; do
                    if [[ "${seen_devs[$idx]}" == "$dev_id" ]]; then
                        err "Multiple local data volumes ('${seen_paths[$idx]}' and '$p') share the same backing filesystem device (st_dev=$dev_id). RustFS local erasure mode requires distinct physical disks/mounts per volume; use a single data directory for single-disk hosts." "$EXIT_INVALID_ARGS"
                    fi
                done
                seen_devs+=("$dev_id")
                seen_paths+=("$p")
            fi
        done
    fi

    if [[ "$prepare_dirs" == "1" ]]; then
        for clean_path in "${local_plain_paths[@]}"; do
            prepare_owned_directory_as_rustfs "$clean_path" "Data directory" "$migrate_existing"
        done
    fi

    VALIDATED_VOLUMES_STR="${normalized_tokens[*]}"
    VALIDATED_RW_PATHS_STR="${rw_paths[*]}"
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

    local staged_cfg="${RUSTFS_CONFIG_FILE}.new.$$"
    install -m 0640 -o root -g "$RUSTFS_GROUP" /dev/null "$staged_cfg" || err "Failed to stage config file."

    cat <<EOF >"$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to write config content."; }
# RustFS Environment Configuration (managed by install_rustfs.sh)
# Permissions: 0640 root:${RUSTFS_GROUP}
RUSTFS_ACCESS_KEY="${access_key}"
RUSTFS_SECRET_KEY="${secret_key}"
RUSTFS_VOLUMES="${volume_path}"
RUSTFS_ADDRESS="${s3_addr}"
RUSTFS_CONSOLE_ADDRESS="${console_addr}"
RUSTFS_CONSOLE_ENABLE=${console_enabled}
RUSTFS_OBS_LOGGER_LEVEL=${OBS_LOG_LEVEL}
RUSTFS_OBS_LOG_DIRECTORY="${log_dir}/"
EOF

    mv -f "$staged_cfg" "$RUSTFS_CONFIG_FILE" || {
        rm -f "$staged_cfg"
        err "Failed to atomically install $RUSTFS_CONFIG_FILE."
    }
    restore_selinux_context "$RUSTFS_CONFIG_FILE"
    info "Wrote hardened configuration file $RUSTFS_CONFIG_FILE (0640 root:${RUSTFS_GROUP})."
}

rotate_credentials_in_existing_config_atomic() {
    local new_ak="$1"
    local new_sk="$2"
    local staged_cfg="${RUSTFS_CONFIG_FILE}.new.$$"
    install -m 0640 -o root -g "$RUSTFS_GROUP" /dev/null "$staged_cfg" || err "Failed to stage updated config file."

    awk -v ak="$new_ak" -v sk="$new_sk" '
        BEGIN { seen_ak = 0; seen_sk = 0 }
        /^[[:space:]]*RUSTFS_ACCESS_KEY=/ {
            print "RUSTFS_ACCESS_KEY=\"" ak "\""
            seen_ak = 1
            next
        }
        /^[[:space:]]*RUSTFS_SECRET_KEY=/ {
            print "RUSTFS_SECRET_KEY=\"" sk "\""
            seen_sk = 1
            next
        }
        { print }
        END {
            if (!seen_ak) print "RUSTFS_ACCESS_KEY=\"" ak "\""
            if (!seen_sk) print "RUSTFS_SECRET_KEY=\"" sk "\""
        }
    ' "$RUSTFS_CONFIG_FILE" >"$staged_cfg" || { rm -f "$staged_cfg"; err "Failed to update credentials in $RUSTFS_CONFIG_FILE."; }

    mv -f "$staged_cfg" "$RUSTFS_CONFIG_FILE" || {
        rm -f "$staged_cfg"
        err "Failed to atomically replace $RUSTFS_CONFIG_FILE."
    }
    restore_selinux_context "$RUSTFS_CONFIG_FILE"
    info "Updated credentials in $RUSTFS_CONFIG_FILE (0640 root:${RUSTFS_GROUP})."
}

write_credentials_output_file() {
    [[ -n "$CREDENTIALS_OUT_FILE" ]] || return 0
    local out_dir
    out_dir=$(dirname "$CREDENTIALS_OUT_FILE")
    mkdir -p "$out_dir"
    local staged="${CREDENTIALS_OUT_FILE}.new.$$"
    install -m 0600 -o root -g root /dev/null "$staged" || err "Failed to create credentials output file '$CREDENTIALS_OUT_FILE'."
    local s3_ep console_ep
    s3_ep=$(format_listen_addr "$BIND_HOST" "$RUSTFS_PORT")
    console_ep=$(format_listen_addr "$BIND_HOST" "$CONSOLE_PORT")
    cat <<EOF >"$staged"
RUSTFS_ACCESS_KEY=${FINAL_ACCESS_KEY}
RUSTFS_SECRET_KEY=${FINAL_SECRET_KEY}
RUSTFS_ENDPOINT=http://${s3_ep}
RUSTFS_CONSOLE_URL=http://${console_ep}
EOF
    mv -f "$staged" "$CREDENTIALS_OUT_FILE"
    info "Saved generated credentials to $CREDENTIALS_OUT_FILE (mode 0600)."
}

validate_privileged_port_support() {
    local s3_port="$1"
    local console_port="$2"
    local console_enabled="$3"
    local systemd_ver
    systemd_ver=$(detect_systemd_major_version)
    if (( s3_port < 1024 )) || { [[ "$console_enabled" == "true" ]] && (( console_port < 1024 )); }; then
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
    if (( s3_port < 1024 )) || { [[ "$console_enabled" == "true" ]] && (( console_port < 1024 )); }; then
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
    (( systemd_ver >= 245 )) && sandbox_lines+=("ProtectClock=true")
    if (( systemd_ver >= 232 )); then
        sandbox_lines+=(
            "ProtectKernelTunables=true"
            "ProtectKernelModules=true"
            "ProtectControlGroups=true"
        )
    fi
    (( systemd_ver >= 242 )) && sandbox_lines+=("RestrictSUIDSGID=true")
    (( systemd_ver >= 231 )) && sandbox_lines+=("RestrictRealtime=true")
    (( systemd_ver >= 235 )) && sandbox_lines+=("LockPersonality=true")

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

    local staged_svc="${RUSTFS_SERVICE_FILE}.new.$$"
    install -m 0644 -o root -g root /dev/null "$staged_svc" || err "Failed to stage systemd service file."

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
LimitNPROC=32768
TasksMax=infinity

Restart=always
RestartSec=10s
SendSIGKILL=no
TimeoutStartSec=120s
TimeoutStopSec=45s

# Security & Filesystem Sandboxing
${sandbox_block}
${cap_directives}
${rw_directive}=${rw_list}

[Install]
WantedBy=multi-user.target
EOF

    mv -f "$staged_svc" "$RUSTFS_SERVICE_FILE" || {
        rm -f "$staged_svc"
        err "Failed to atomically install $RUSTFS_SERVICE_FILE."
    }
    restore_selinux_context "$RUSTFS_SERVICE_FILE"
    info "Wrote hardened systemd unit $RUSTFS_SERVICE_FILE (User=${RUSTFS_USER}, ProtectSystem=full, systemd=${systemd_ver})."
}

verify_service_healthy() {
    local stable_hits=0
    local attempts=15
    local i
    for (( i = 1; i <= attempts; i++ )); do
        if systemctl is-active --quiet rustfs; then
            stable_hits=$((stable_hits + 1))
            if (( stable_hits >= 2 )); then
                return 0
            fi
        else
            stable_hits=0
        fi
        sleep 1
    done
    log_error "rustfs.service failed post-start stability verification. Recent journal logs:"
    journalctl -u rustfs -n 30 --no-pager >&2 || true
    return 1
}

# --- Main Lifecycle Actions ---
install_rustfs() {
    info "Starting RustFS installation..."
    check_package_manager_conflicts

    if [[ -f "$RUSTFS_BIN_PATH" || -f "$RUSTFS_SERVICE_FILE" ]]; then
        if [[ "$IDEMPOTENT" == "1" ]] && systemctl is-active --quiet rustfs; then
            info "RustFS is already installed and active (--idempotent set); nothing to do."
            return 0
        fi
        if [[ "$FORCE_ACTION" != "1" ]]; then
            err "RustFS is already installed at $RUSTFS_BIN_PATH. Use 'upgrade' to update, 'uninstall' to remove, or '--idempotent' / '--force'." "$EXIT_CONFLICT_ERR"
        fi
    fi

    validate_bind_host "$BIND_HOST"

    if [[ -z "$RUSTFS_PORT" ]]; then
        prompt_read "Please enter RustFS S3/API port (default: 9000): " "9000" RUSTFS_PORT
    fi
    check_port_available "$RUSTFS_PORT"

    if [[ "$CONSOLE_ENABLE" == "true" ]]; then
        if [[ -z "$CONSOLE_PORT" ]]; then
            prompt_read "Please enter RustFS Web Console port (default: 9001): " "9001" CONSOLE_PORT
        fi
        [[ "$CONSOLE_PORT" != "$RUSTFS_PORT" ]] || err "Console port ($CONSOLE_PORT) must differ from S3 service port ($RUSTFS_PORT)." "$EXIT_INVALID_ARGS"
        check_port_available "$CONSOLE_PORT"
    else
        CONSOLE_PORT="${CONSOLE_PORT:-9001}"
    fi

    # Fail fast before downloading or modifying host state if privileged ports require newer systemd.
    validate_privileged_port_support "$RUSTFS_PORT" "$CONSOLE_PORT" "$CONSOLE_ENABLE"

    if [[ -z "$RUSTFS_VOLUME" ]]; then
        [[ "$NON_INTERACTIVE" == "0" ]] && info "Tip: You can use TAB for path completion."
        prompt_read "Please enter data storage directory (default: /data/rustfs0): " "/data/rustfs0" RUSTFS_VOLUME 1
    fi
    prepare_and_validate_volumes "$RUSTFS_VOLUME" 0 0
    LOG_DIR=$(validate_safe_storage_path "$LOG_DIR" "Log directory")

    # 1. Generate or validate strong administrator credentials (CWE-798).
    resolve_and_validate_credentials

    # 2. Download, verify SHA-256 checksum, and ABI-test binary before modifying host state (CWE-494).
    download_and_verify_rustfs

    # 3. Create unprivileged rustfs:rustfs user and initiate directory creation/probes as rustfs (CWE-250).
    ensure_rustfs_system_user
    install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$RUSTFS_WORK_DIR"
    restore_selinux_context "$RUSTFS_WORK_DIR"
    prepare_and_validate_volumes "$RUSTFS_VOLUME" 0 1
    RUSTFS_VOLUME="$VALIDATED_VOLUMES_STR"
    prepare_owned_directory_as_rustfs "$LOG_DIR" "Log directory" 0

    # 4. Install binary, hardened config (0640 root:rustfs), and sandboxed systemd service.
    install_rustfs_binary_atomic
    local s3_listen console_listen
    s3_listen=$(format_listen_addr "$BIND_HOST" "$RUSTFS_PORT")
    console_listen=$(format_listen_addr "$BIND_HOST" "$CONSOLE_PORT")
    write_config_file_atomic \
        "$FINAL_ACCESS_KEY" \
        "$FINAL_SECRET_KEY" \
        "$RUSTFS_VOLUME" \
        "$s3_listen" \
        "$console_listen" \
        "$CONSOLE_ENABLE" \
        "$LOG_DIR"
    write_credentials_output_file
    write_systemd_service_atomic "$VALIDATED_RW_PATHS_STR" "$LOG_DIR" "$RUSTFS_PORT" "$CONSOLE_PORT" "$CONSOLE_ENABLE"

    # 5. Enable, start, and verify service health.
    systemctl daemon-reload || err "systemctl daemon-reload failed." "$EXIT_SERVICE_ERR"
    systemctl enable rustfs >/dev/null || err "systemctl enable rustfs failed." "$EXIT_SERVICE_ERR"
    systemctl start rustfs || {
        journalctl -u rustfs -n 30 --no-pager >&2 || true
        err "systemctl start rustfs failed." "$EXIT_SERVICE_ERR"
    }
    verify_service_healthy || err "RustFS service failed post-start health check." "$EXIT_SERVICE_ERR"

    local display_host="$BIND_HOST"
    [[ "$display_host" == "0.0.0.0" || "$display_host" == "::" || "$display_host" == "[::]" ]] && display_host="<server-ip>"
    local display_s3 display_console
    display_s3=$(format_listen_addr "$display_host" "$RUSTFS_PORT")
    display_console=$(format_listen_addr "$display_host" "$CONSOLE_PORT")

    echo ""
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
    printf '%b  RustFS v%s Installed and Started Successfully!%b\n' "$C_GREEN" "$RESOLVED_VERSION" "$C_RESET"
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
    echo "  Run User        : ${RUSTFS_USER}:${RUSTFS_GROUP} (systemd ProtectSystem=full)"
    echo "  S3 / Admin API  : http://${display_s3}"
    if [[ "$CONSOLE_ENABLE" == "true" ]]; then
        echo "  Web Console     : http://${display_console}"
    else
        echo "  Web Console     : disabled"
    fi
    echo "  Data Directory  : ${RUSTFS_VOLUME}"
    echo "  Config File     : ${RUSTFS_CONFIG_FILE} (mode 0640)"
    echo ""
    if [[ "$CREDENTIALS_WERE_GENERATED" == "1" ]]; then
        printf '%b  [IMPORTANT] Save these auto-generated root credentials now (shown once):%b\n' "$C_BOLD" "$C_RESET"
        echo "    Access Key    : ${FINAL_ACCESS_KEY}"
        echo "    Secret Key    : ${FINAL_SECRET_KEY}"
        [[ -n "$CREDENTIALS_OUT_FILE" ]] && echo "    Saved To      : ${CREDENTIALS_OUT_FILE} (mode 0600)"
        echo ""
    fi
    printf '%b====================================================================%b\n' "$C_BOLD" "$C_RESET"
}

read_existing_env_var() {
    local key="$1"
    local file="$2"
    [[ -r "$file" ]] || return 0
    local val
    val=$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n1 | cut -d'=' -f2- || true)
    # Strip surrounding matching double or single quotes.
    if [[ "$val" =~ ^\"(.*)\"$ ]]; then
        val="${BASH_REMATCH[1]}"
    elif [[ "$val" =~ ^\'(.*)\'$ ]]; then
        val="${BASH_REMATCH[1]}"
    fi
    printf '%s' "$val"
}

extract_port_from_addr() {
    local addr="$1"
    local default_port="$2"
    local p="${addr##*:}"
    if [[ "$p" =~ ^[0-9]+$ ]]; then
        echo "$p"
    else
        echo "$default_port"
    fi
}

upgrade_rustfs() {
    info "Starting RustFS upgrade and security hardening check..."
    check_package_manager_conflicts

    [[ -f "$RUSTFS_BIN_PATH" ]] || err "RustFS is not installed at $RUSTFS_BIN_PATH. Run 'install' first." "$EXIT_GENERAL_ERR"

    # Download and verify the new version before stopping the running daemon.
    download_and_verify_rustfs

    local current_ver_raw
    current_ver_raw=$("$RUSTFS_BIN_PATH" --version 2>/dev/null | head -n1 || true)
    if [[ "$FORCE_ACTION" != "1" && "$current_ver_raw" == *"$RESOLVED_VERSION"* ]] &&
       grep -q "^User=${RUSTFS_USER}$" "$RUSTFS_SERVICE_FILE" 2>/dev/null &&
       grep -q "^ProtectSystem=full$" "$RUSTFS_SERVICE_FILE" 2>/dev/null &&
       ! grep -q "^EnvironmentFile=-" "$RUSTFS_SERVICE_FILE" 2>/dev/null; then
        local existing_ak_chk existing_sk_chk
        existing_ak_chk=$(read_existing_env_var "RUSTFS_ACCESS_KEY" "$RUSTFS_CONFIG_FILE")
        existing_sk_chk=$(read_existing_env_var "RUSTFS_SECRET_KEY" "$RUSTFS_CONFIG_FILE")
        if ! is_forbidden_credential "$existing_ak_chk" && ! is_forbidden_credential "$existing_sk_chk"; then
            info "RustFS is already at v${RESOLVED_VERSION} with hardened systemd unit; skipping restart (use --force to reinstall)."
            return 0
        fi
    fi

    # Inspect existing configuration for legacy placeholder or default credentials.
    local existing_vol existing_log existing_ak existing_sk existing_addr existing_caddr existing_cen
    existing_vol=$(read_existing_env_var "RUSTFS_VOLUMES" "$RUSTFS_CONFIG_FILE")
    existing_log=$(read_existing_env_var "RUSTFS_OBS_LOG_DIRECTORY" "$RUSTFS_CONFIG_FILE")
    existing_ak=$(read_existing_env_var "RUSTFS_ACCESS_KEY" "$RUSTFS_CONFIG_FILE")
    existing_sk=$(read_existing_env_var "RUSTFS_SECRET_KEY" "$RUSTFS_CONFIG_FILE")
    existing_addr=$(read_existing_env_var "RUSTFS_ADDRESS" "$RUSTFS_CONFIG_FILE")
    existing_caddr=$(read_existing_env_var "RUSTFS_CONSOLE_ADDRESS" "$RUSTFS_CONFIG_FILE")
    existing_cen=$(read_existing_env_var "RUSTFS_CONSOLE_ENABLE" "$RUSTFS_CONFIG_FILE")

    existing_vol="${existing_vol:-/data/rustfs0}"
    existing_log="${existing_log%/}"
    existing_log="${existing_log:-$LOG_DIR}"
    existing_addr="${existing_addr:-:9000}"
    existing_caddr="${existing_caddr:-:9001}"
    existing_cen="${existing_cen:-true}"

    prepare_and_validate_volumes "$existing_vol" 0 0
    existing_log=$(validate_safe_storage_path "$existing_log" "Existing RUSTFS_OBS_LOG_DIRECTORY")

    local rotated_creds=0
    if [[ "$existing_ak" == "<your access key>" || "$existing_sk" == "<your secret key>" ]] ||
       is_forbidden_credential "$existing_ak" || is_forbidden_credential "$existing_sk"; then
        log_error "[SECURITY ALERT] Insecure placeholder or default credentials detected in $RUSTFS_CONFIG_FILE."
        if [[ "$ROTATE_PLACEHOLDER_CREDS" == "1" ]]; then
            FINAL_ACCESS_KEY=$(generate_random_token 'A-Z0-9' 20)
            FINAL_SECRET_KEY=$(generate_random_token 'A-Za-z0-9_-' 40)
            rotated_creds=1
            info "Automatically rotating insecure placeholder credentials to strong random keys."
        else
            err "Refusing to complete upgrade while insecure placeholder credentials remain in $RUSTFS_CONFIG_FILE." "$EXIT_GENERAL_ERR"
        fi
    else
        FINAL_ACCESS_KEY="$existing_ak"
        FINAL_SECRET_KEY="$existing_sk"
    fi

    # Back up binary, service file, and config file for atomic rollback.
    local backup_bin="${TMP_DIR}/rustfs.bin.bak"
    local backup_svc="${TMP_DIR}/rustfs.service.bak"
    local backup_cfg="${TMP_DIR}/rustfs.cfg.bak"
    cp -pf "$RUSTFS_BIN_PATH" "$backup_bin"
    [[ -f "$RUSTFS_SERVICE_FILE" ]] && cp -pf "$RUSTFS_SERVICE_FILE" "$backup_svc"
    [[ -f "$RUSTFS_CONFIG_FILE" ]] && cp -pf "$RUSTFS_CONFIG_FILE" "$backup_cfg"

    info "Stopping RustFS service for upgrade..."
    systemctl stop rustfs 2>/dev/null || info "rustfs.service was not active prior to upgrade."

    # Migrate legacy User=root installation to User=rustfs safely.
    ensure_rustfs_system_user
    install -d -m 0750 -o "$RUSTFS_USER" -g "$RUSTFS_GROUP" "$RUSTFS_WORK_DIR"
    restore_selinux_context "$RUSTFS_WORK_DIR"
    prepare_and_validate_volumes "$existing_vol" 1 1
    existing_vol="$VALIDATED_VOLUMES_STR"
    local rw_paths_for_unit="$VALIDATED_RW_PATHS_STR"
    prepare_owned_directory_as_rustfs "$existing_log" "Log directory" 1

    install_rustfs_binary_atomic

    local s3_p console_p
    s3_p=$(extract_port_from_addr "$existing_addr" 9000)
    console_p=$(extract_port_from_addr "$existing_caddr" 9001)

    if [[ "$rotated_creds" == "1" ]]; then
        RUSTFS_PORT="$s3_p"
        CONSOLE_PORT="$console_p"
        if [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
            rotate_credentials_in_existing_config_atomic "$FINAL_ACCESS_KEY" "$FINAL_SECRET_KEY"
        else
            write_config_file_atomic "$FINAL_ACCESS_KEY" "$FINAL_SECRET_KEY" "$existing_vol" "$existing_addr" "$existing_caddr" "$existing_cen" "$existing_log"
        fi
        write_credentials_output_file
    elif [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
        chown "root:${RUSTFS_GROUP}" "$RUSTFS_CONFIG_FILE"
        chmod 0640 "$RUSTFS_CONFIG_FILE"
    fi

    write_systemd_service_atomic "$rw_paths_for_unit" "$existing_log" "$s3_p" "$console_p" "$existing_cen"

    systemctl daemon-reload || err "systemctl daemon-reload failed." "$EXIT_SERVICE_ERR"
    systemctl enable rustfs >/dev/null || err "systemctl enable rustfs failed." "$EXIT_SERVICE_ERR"

    if ! systemctl start rustfs || ! verify_service_healthy; then
        log_error "Upgraded service failed to start; rolling back binary, systemd unit, and configuration..."
        cp -pf "$backup_bin" "$RUSTFS_BIN_PATH" || true
        [[ -f "$backup_svc" ]] && cp -pf "$backup_svc" "$RUSTFS_SERVICE_FILE" || true
        [[ -f "$backup_cfg" ]] && cp -pf "$backup_cfg" "$RUSTFS_CONFIG_FILE" || true
        systemctl daemon-reload || true
        systemctl start rustfs || err "Rollback restart failed. Inspect 'journalctl -u rustfs'." "$EXIT_SERVICE_ERR"
        err "Upgrade to v${RESOLVED_VERSION} failed; previous installation was restored and restarted." "$EXIT_SERVICE_ERR"
    fi

    info "RustFS upgraded to v${RESOLVED_VERSION} and hardened (User=${RUSTFS_USER}, ProtectSystem=full)."
    if [[ "$rotated_creds" == "1" ]]; then
        echo ""
        printf '%b[IMPORTANT] Insecure placeholder credentials were rotated. Save your new root credentials:%b\n' "$C_BOLD" "$C_RESET"
        echo "  Access Key : ${FINAL_ACCESS_KEY}"
        echo "  Secret Key : ${FINAL_SECRET_KEY}"
        [[ -n "$CREDENTIALS_OUT_FILE" ]] && echo "  Saved To   : ${CREDENTIALS_OUT_FILE} (mode 0600)"
        echo ""
    fi
}

uninstall_rustfs() {
    info "Starting RustFS uninstallation..."
    check_package_manager_conflicts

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
        existing_vol=$(read_existing_env_var "RUSTFS_VOLUMES" "$RUSTFS_CONFIG_FILE")
        existing_log=$(read_existing_env_var "RUSTFS_OBS_LOG_DIRECTORY" "$RUSTFS_CONFIG_FILE")
        existing_log="${existing_log%/}"
    fi

    if [[ -f "$RUSTFS_SERVICE_FILE" || -f "$LEGACY_SERVICE_FILE" ]]; then
        systemctl stop rustfs 2>/dev/null || true
        systemctl disable rustfs 2>/dev/null || true
        rm -f "$RUSTFS_SERVICE_FILE" "$LEGACY_SERVICE_FILE"
        systemctl daemon-reload || true
        systemctl reset-failed rustfs 2>/dev/null || true
        info "Removed systemd service unit."
    fi

    if [[ -f "$RUSTFS_CONFIG_FILE" ]]; then
        rm -f "$RUSTFS_CONFIG_FILE"
        info "Removed configuration file $RUSTFS_CONFIG_FILE."
    fi

    if [[ -f "$RUSTFS_BIN_PATH" ]]; then
        rm -f "$RUSTFS_BIN_PATH"
        info "Removed binary $RUSTFS_BIN_PATH."
    fi

    if [[ "$PURGE_DATA" == "1" ]]; then
        if [[ -n "$existing_vol" ]]; then
            local purge_tokens=() ptok safe_p
            read -r -a purge_tokens <<<"$existing_vol"
            for ptok in "${purge_tokens[@]}"; do
                if [[ "$ptok" =~ ^https?:// || "$ptok" == *"{"* ]]; then
                    info "Skipping automatic purge for non-plain volume expression: $ptok"
                else
                    safe_p=$(validate_safe_storage_path "$ptok" "Purge data directory")
                    rm -rf -- "$safe_p"
                    info "Purged data directory: $safe_p"
                fi
            done
        fi
        if [[ -n "$existing_log" ]]; then
            existing_log=$(validate_safe_storage_path "$existing_log" "Purge log directory")
            rm -rf -- "$existing_log"
            info "Purged log directory: $existing_log"
        fi
        rm -rf -- "$RUSTFS_WORK_DIR"
    else
        info "Preserved data directory (${existing_vol:-/data/rustfs0}), logs (${existing_log:-$LOG_DIR}), and system user '$RUSTFS_USER' (preventing UID reuse)."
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
    echo "Service Unit : $([[ -f "$RUSTFS_SERVICE_FILE" ]] && echo "$RUSTFS_SERVICE_FILE" || echo 'not found')"
    echo "Config File  : $([[ -f "$RUSTFS_CONFIG_FILE" ]] && stat -c '%n (%a %U:%G)' "$RUSTFS_CONFIG_FILE" 2>/dev/null || echo 'not found')"
    echo "System User  : $(id "$RUSTFS_USER" 2>/dev/null || echo 'not created')"
    if [[ -f "$RUSTFS_SERVICE_FILE" || -f "$LEGACY_SERVICE_FILE" || -f "$PKG_DEB_SERVICE_FILE" ]]; then
        if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
            systemctl status rustfs --no-pager || true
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

    run_preflight_checks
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

    case "$ACTION" in
        install)   install_rustfs ;;
        upgrade)   upgrade_rustfs ;;
        uninstall) uninstall_rustfs ;;
        status)    status_rustfs ;;
        *)         err "Unsupported action: $ACTION" "$EXIT_INVALID_ARGS" ;;
    esac
}

main "$@"
