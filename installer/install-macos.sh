#!/usr/bin/env bash
set -euo pipefail

APP_BUNDLE="$HOME/Applications/MatLap.app"
RES_DIR="$APP_BUNDLE/Contents/Resources/app"
MACOS_DIR="$APP_BUNDLE/Contents/MacOS"
REPO_TARBALL="https://github.com/Akos0717/MatLap/archive/refs/heads/main.tar.gz"

echo "=== MatLap Telepito (macOS) ==="
mkdir -p "$RES_DIR/js" "$MACOS_DIR"

SRC_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  SRC_DIR="$(dirname "$SCRIPT_DIR")"
fi

if [[ -n "$SRC_DIR" && -f "$SRC_DIR/index.html" && -d "$SRC_DIR/js" ]]; then
  echo "Helyi fajlok masolasa..."
  cp -f "$SRC_DIR/index.html" "$SRC_DIR/styles.css" "$SRC_DIR/version.json" "$RES_DIR/"
  cp -f "$SRC_DIR/js/"*.js "$RES_DIR/js/"
else
  echo "MatLap letoltese GitHubrol..."
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  curl -fsSL "$REPO_TARBALL" -o "$TMP_DIR/matlap.tar.gz"
  mkdir -p "$TMP_DIR/src"
  tar -xzf "$TMP_DIR/matlap.tar.gz" --strip-components=1 -C "$TMP_DIR/src"
  cp -f "$TMP_DIR/src/index.html" "$TMP_DIR/src/styles.css" "$TMP_DIR/src/version.json" "$RES_DIR/"
  cp -f "$TMP_DIR/src/js/"*.js "$RES_DIR/js/"
fi

# Create Info.plist with .matlap document association
cat > "$APP_BUNDLE/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>MatLap</string>
  <key>CFBundleDisplayName</key><string>MatLap</string>
  <key>CFBundleIdentifier</key><string>hu.matlap.desktop</string>
  <key>CFBundleVersion</key><string>1.2.0</string>
  <key>CFBundleShortVersionString</key><string>1.2.0</string>
  <key>CFBundleExecutable</key><string>MatLap</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleDocumentTypes</key>
  <array>
    <dict>
      <key>CFBundleTypeName</key><string>MatLap Jegyzet</string>
      <key>CFBundleTypeRole</key><string>Editor</string>
      <key>CFBundleTypeExtensions</key><array><string>matlap</string></array>
    </dict>
  </array>
</dict>
</plist>
EOF

# Create launcher executable
cat > "$MACOS_DIR/MatLap" << 'EOF'
#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")/../Resources/app" && pwd)"

if [[ "${1:-}" == "--update" ]]; then
  curl -fsSL "https://raw.githubusercontent.com/Akos0717/MatLap/main/installer/install-macos.sh" | bash
  exit 0
fi

URL="file://$DIR/index.html"
if [[ -n "${1:-}" && -f "${1:-}" ]]; then
  B64="$(base64 < "$1" | tr -d '\n')"
  FNAME="$(basename "$1")"
  ENC_B64="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$B64" 2>/dev/null || echo "$B64")"
  ENC_NAME="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$FNAME" 2>/dev/null || echo "$FNAME")"
  URL="${URL}#open=${ENC_B64}&file=${ENC_NAME}"
fi

for APP in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
           "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
           "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"; do
  if [[ -x "$APP" ]]; then
    "$APP" --app="$URL" --window-size=1280,840 >/dev/null 2>&1 &
    exit 0
  fi
done

open "$URL"
EOF
chmod +x "$MACOS_DIR/MatLap"

echo ""
echo "Sikeres telepites: $APP_BUNDLE"
echo "Megnyithatod a Launchpad / Applications mappabol!"
echo "Frissites barmikor: \"$MACOS_DIR/MatLap\" --update"
open "$APP_BUNDLE"
