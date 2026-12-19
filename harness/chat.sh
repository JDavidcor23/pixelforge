#!/usr/bin/env bash
# Talk to the PixelForge studio from the editor's Build chat. Usage: harness/chat.sh <game-name>
set -euo pipefail
[ $# -eq 1 ] || { echo "Usage: harness/chat.sh <game-name>" >&2; exit 2; }
exec bash "$(dirname "${BASH_SOURCE[0]}")/launch.sh" "$1" --chat
