#!/usr/bin/env bash
#
# sysinfo.sh — quick system report for Linux machines
# Usage: ./sysinfo.sh
# Author: movdy2 — https://movdy2.github.io

set -euo pipefail

# Colors (disabled when not a terminal)
if [[ -t 1 ]]; then
    RED='\033[0;31m'
    GREEN='\033[0;32m'
    BOLD='\033[1m'
    RESET='\033[0m'
else
    RED='' GREEN='' BOLD='' RESET=''
fi

os_name() {
    if [[ -r /etc/os-release ]]; then
        # shellcheck disable=SC1091
        . /etc/os-release
        echo "${PRETTY_NAME:-Unknown}"
    else
        uname -s
    fi
}

cpu_name() {
    if [[ -r /proc/cpuinfo ]]; then
        grep -m1 'model name' /proc/cpuinfo | cut -d: -f2 | sed 's/^ *//'
    else
        echo "Unknown"
    fi
}

echo -e "${BOLD}${RED}=== System Info ===${RESET}"
echo "Host:    $(hostname)"
echo "User:    ${USER:-$(whoami)}"
echo "OS:      $(os_name)"
echo "Kernel:  $(uname -r)"
echo "Arch:    $(uname -m)"
echo "Shell:   ${SHELL:-/bin/bash}"
echo "Uptime:  $(uptime -p 2>/dev/null || uptime)"
echo
echo -e "${BOLD}${RED}=== Hardware ===${RESET}"
echo "CPU:     $(cpu_name)"
echo "Cores:   $(nproc 2>/dev/null || echo '?')"
echo "Memory:  $(free -h 2>/dev/null | awk 'NR==2 {print $7 " available of " $2}' || echo '?')"
echo "Disk /:  $(df -h / 2>/dev/null | awk 'NR==2 {print $4 " free of " $2 " (" $5 " used)"}' || echo '?')"
echo
echo -e "${BOLD}${GREEN}Done.${RESET}"
