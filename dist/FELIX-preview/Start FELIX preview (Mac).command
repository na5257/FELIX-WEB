#!/bin/bash
# Double-click this file to open the FELIX website preview in your browser.
# Nothing is uploaded anywhere. The site runs only on your own computer.

DIR="$(cd "$(dirname "$0")" && pwd)"
SITE="$DIR/site"
PORT=8765

# Pick a free port in case 8765 is busy.
while lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done

URL="http://localhost:$PORT/index.html"
echo "Starting the FELIX preview..."
echo "Opening: $URL"
echo ""
echo "Keep this window open while you browse. Close it (or press Ctrl+C) to stop."

# Open the browser shortly after the server starts.
( sleep 1; open "$URL" ) &

cd "$SITE" || exit 1
# Python 3 ships with macOS.
python3 -m http.server "$PORT"
