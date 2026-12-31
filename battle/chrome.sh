#!/bin/sh
# Starts Chrome for relive inside the container, which takes the place of Chrome's own sandbox.
# While recording, a second control channel lets a script act as the user.
set -- "$@" --no-sandbox
if [ -n "${ACT_AS_USER:-}" ]; then
  set -- "$@" --headless=new --window-size=1280,900 --remote-debugging-port=0
fi
exec google-chrome "$@"
