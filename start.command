#!/bin/bash
# Double-click (or run ./start.command) to open Fashion Study locally with the bundled textbook.
cd "$(dirname "$0")"
PORT=8765
( sleep 1; open "http://localhost:$PORT/" ) &
python3 -m http.server "$PORT"
