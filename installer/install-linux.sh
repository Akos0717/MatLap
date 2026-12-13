#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$HOME/.local/share/matlap"
BIN_DIR="$HOME/.local/bin"
DESKTOP_DIR="$HOME/.local/share/applications"
MIME_DIR="$HOME/.local/share/mime/packages"
REPO_ZIP="https://github.com/Akos0717/MatLap/archive/refs/heads/main.zip"

echo "=== MatLap Telepito (Linux) ==="
mkdir -p "$APP_DIR/js" "$BIN_DIR" "$DESKTOP_DIR" "$MIME_DIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$(dirname "$SCRIPT_DIR")"

if [[ -f "$SRC_DIR/index.html" && -d "$SRC_DIR/js" ]]; then
  echo "Helyi fajlok masolasa..."
  cp -f "$SRC_DIR/index.html" "$SRC_DIR/styles.css" "$SRC_DIR/version.json" "$APP_DIR/"
  cp -f "$SRC_DIR/js/"*.js "$APP_DIR/js/"
else
  echo "MatLap letoltese GitHubrol..."
  TMP_DIR="$(mktemp -d)"
  curl -fsSL "$REPO_ZIP" -o "$TMP_DIR/matlap.zip"
  unzip -qo "$TMP_DIR/matlap.zip" -d "$TMP_DIR"
  UNPACKED="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
  cp -f "$UNPACKED/index.html" "$UNPACKED/styles.css" "$UNPACKED/version.json" "$APP_DIR/"
  cp -f "$UNPACKED/js/"*.js "$APP_DIR/js/"
  rm -rf "$TMP_DIR"
fi

# Create executable launcher with .matlap file opening & --update support
cat > "$BIN_DIR/matlap" << 'EOF'
#!/usr/bin/env bash
APP_DIR="$HOME/.local/share/matlap"

if [[ "${1:-}" == "--update" ]]; then
  curl -fsSL "https://raw.githubusercontent.com/Akos0717/MatLap/main/installer/install-linux.sh" | bash
  exit 0
fi

URL="file://$APP_DIR/index.html"
if [[ -n "${1:-}" && -f "${1:-}" ]]; then
  B64="$(base64 -w 0 "$1" 2>/dev/null || base64 "$1" | tr -d '\n')"
  FNAME="$(basename "$1")"
  ENC_B64="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$B64" 2>/dev/null || echo "$B64")"
  ENC_NAME="$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "$FNAME" 2>/dev/null || echo "$FNAME")"
  URL="${URL}#open=${ENC_B64}&file=${ENC_NAME}"
fi

for BROWSER in chromium chromium-browser google-chrome microsoft-edge brave-browser; do
  if command -v "$BROWSER" >/dev/null 2>&1; then
    exec "$BROWSER" --app="$URL" --window-size=1280,840 >/dev/null 2>&1 &
    exit 0
  fi
done

exec xdg-open "$URL" >/dev/null 2>&1 &
EOF
chmod +x "$BIN_DIR/matlap"

# Register .matlap MIME type
cat > "$MIME_DIR/matlap.xml" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="application/x-matlap">
    <comment>MatLap Matematikai Jegyzet</comment>
    <glob pattern="*.matlap"/>
  </mime-type>
</mime-info>
EOF

# Create .desktop launcher
cat > "$DESKTOP_DIR/matlap.desktop" << EOF
[Desktop Entry]
Type=Application
Name=MatLap
Comment=Billentyuzet-kozpontu matematikai jegyzetelo
Exec=$BIN_DIR/matlap %f
Terminal=false
Categories=Education;Science;Math;Office;
MimeType=application/x-matlap;
EOF

update-mime-database "$HOME/.local/share/mime" 2>/dev/null || true
update-desktop-database "$DESKTOP_DIR" 2>/dev/null || true

echo ""
echo "Sikeres telepites! Inditas: matlap (vagy az Alkalmazasok menubol)"
echo "Frissites barmikor: matlap --update"
