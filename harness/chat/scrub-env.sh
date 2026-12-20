#!/usr/bin/env bash
# Sourced by launch.sh. A provider key (Pixellab and the other drawing, sound and hosting services) must never reach a
# process the studio can read, so every name that can hold one is removed from the environment before `claude` or
# the chat bridge starts. The bridge reads the key itself, from a file, when it calls the provider, and starts
# `claude` with the same scrub (`scrubbedEnv` in bridge.mjs).
#   scrub_provider_env all          the terminal studio and the probes: nothing of the provider stays
#   scrub_provider_env keep-bridge  the chat bridge: it also keeps where the key file is and the spend cap
scrub_provider_env() {
  local mode="${1:-all}" name upper
  for name in $(compgen -e); do
    upper=$(printf '%s' "$name" | tr '[:lower:]' '[:upper:]')
    case "$upper" in
      *PIXELLAB*|*RETRO_DIFFUSION*|*ELEVENLABS*|*SUPABASE*|*VERCEL*|PIXELFORGE_SPEND*)
        if [ "$mode" = "keep-bridge" ] && { [ "$name" = "PIXELFORGE_PIXELLAB_KEY_FILE" ] || [ "$name" = "PIXELFORGE_SPEND_CAP_USD" ]; }; then
          continue
        fi
        unset "$name"
        ;;
    esac
  done
}
