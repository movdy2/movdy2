#!/usr/bin/env bash
#
# dev-setup.sh — bootstrap a dev environment on Arch Linux
# Usage: ./dev-setup.sh [--yes]
# Installs: git, base-devel, python, nodejs, docker, vim, tmux, neofetch
# Safe to re-run: pacman skips already-installed packages.

set -euo pipefail

ASSUME_YES=0
[[ "${1:-}" == "--yes" ]] && ASSUME_YES=1

if [[ ! -r /etc/os-release ]] || ! grep -qi 'arch' /etc/os-release; then
    echo "Warning: this script targets Arch Linux (detected non-Arch system)." >&2
    echo "Continuing anyway in 3 seconds... (Ctrl+C to abort)" >&2
    sleep 3
fi

PACKAGES=(
    git base-devel python python-pip nodejs npm
    docker vim tmux neofetch htop curl wget unzip
)

echo "Packages to install:"
printf '  %s\n' "${PACKAGES[@]}"

if [[ "$ASSUME_YES" -eq 0 ]]; then
    read -rp "Proceed with installation? [y/N] " reply
    [[ "$reply" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 0; }
fi

echo "Updating system..."
sudo pacman -Syu --noconfirm

echo "Installing dev tools..."
sudo pacman -S --needed --noconfirm "${PACKAGES[@]}"

echo "Enabling Docker service..."
sudo systemctl enable --now docker 2>/dev/null || echo "  (docker service: start manually with 'sudo systemctl start docker')"

echo
echo "Done! Installed versions:"
git --version
python --version
node --version 2>/dev/null || true
docker --version 2>/dev/null || true
