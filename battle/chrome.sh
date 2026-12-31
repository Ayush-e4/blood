#!/bin/sh
# Starts Chrome for relive inside the container, which takes the place of Chrome's own sandbox.
# While recording, a second control channel lets a script act as the user. The flags are noted, so
# that the speed test can start the same Chrome without relive.
if [ -n "${ACT_AS_USER:-}" ]; then
  printf '%s\n' "$@" > "$TMPDIR/flags"
  set -- "$@" --headless=new --window-size=1280,900 --remote-debugging-port=0
fi
exec google-chrome "$@" --no-sandbox
