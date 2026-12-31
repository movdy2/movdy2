# 🛠️ Bash Scripts

My personal Bash toolkit for **Linux** — automation, system info, backups, and dev-environment setup.  
Part of my [profile README](../README.md#-bash-scripting--code-programming).

## Scripts

| Script | Description | Usage |
| :--- | :--- | :--- |
| [`sysinfo.sh`](sysinfo.sh) | Prints a clean system report: OS, kernel, CPU, memory, disk, uptime. | `./sysinfo.sh` |
| [`backup.sh`](backup.sh) | Timestamped `.tar.gz` backup of a directory, with automatic rotation (keeps newest N). | `./backup.sh <source_dir> [dest_dir] [keep_count]` |
| [`dev-setup.sh`](dev-setup.sh) | One-command Arch Linux dev environment bootstrap (git, python, node, docker, vim, tmux…). | `./dev-setup.sh [--yes]` |

## Quick Start

```bash
chmod +x scripts/*.sh
./scripts/sysinfo.sh
./scripts/backup.sh ~/projects ~/backups 7
./scripts/dev-setup.sh        # add --yes to skip the confirmation prompt
```

## Requirements

- Any Linux system with Bash 4+ (tested on Arch Linux)
- `dev-setup.sh` requires `pacman` (Arch-based distros)

## Notes

- All scripts use `set -euo pipefail` for safer execution.
- `backup.sh` is great with `cron` or a `systemd` timer for scheduled backups.
