#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$HOME/.local/share/matlap"
BIN_DIR="$HOME/.local/bin"
DESKTOP_DIR="$HOME/.local/share/applications"
MIME_DIR="$HOME/.local/share/mime/packages"
REPO_TARBALL="https://github.com/Akos0717/MatLap/archive/refs/heads/main.tar.gz"

echo "=== MatLap Telepito (Linux) ==="
mkdir -p "$APP_DIR/js" "$BIN_DIR" "$DESKTOP_DIR" "$MIME_DIR"

SRC_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  SRC_DIR="$(dirname "$SCRIPT_DIR")"
fi

if [[ -n "$SRC_DIR" && -f "$SRC_DIR/index.html" && -d "$SRC_DIR/js" ]]; then
  echo "Helyi fajlok masolasa..."
  cp -f "$SRC_DIR/index.html" "$SRC_DIR/styles.css" "$SRC_DIR/version.json" "$APP_DIR/"
  cp -f "$SRC_DIR/js/"*.js "$APP_DIR/js/"
else
  echo "MatLap letoltese GitHubrol..."
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT

  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$REPO_TARBALL" -o "$TMP_DIR/matlap.tar.gz"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "$TMP_DIR/matlap.tar.gz" "$REPO_TARBALL"
  else
    echo "Hiba: curl vagy wget szukseges a letolteshez!" >&2
    exit 1
  fi

  mkdir -p "$TMP_DIR/src"
  tar -xzf "$TMP_DIR/matlap.tar.gz" --strip-components=1 -C "$TMP_DIR/src"
  cp -f "$TMP_DIR/src/index.html" "$TMP_DIR/src/styles.css" "$TMP_DIR/src/version.json" "$APP_DIR/"
  cp -f "$TMP_DIR/src/js/"*.js "$APP_DIR/js/"
fi

# Create executable launcher with .matlap file opening & --update support
cat > "$BIN_DIR/matlap" << 'EOF'
#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$HOME/.local/share/matlap"

if [[ "${1:-}" == "--update" ]]; then
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "https://raw.githubusercontent.com/Akos0717/MatLap/main/installer/install-linux.sh" | bash
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- "https://raw.githubusercontent.com/Akos0717/MatLap/main/installer/install-linux.sh" | bash
  else
    echo "Hiba: curl vagy wget szukseges a frissiteshez!" >&2
    exit 1
  fi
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

for BROWSER in chromium chromium-browser google-chrome google-chrome-stable brave brave-browser microsoft-edge microsoft-edge-stable vivaldi vivaldi-stable; do
  if command -v "$BROWSER" >/dev/null 2>&1; then
    nohup "$BROWSER" --app="$URL" --window-size=1280,840 >/dev/null 2>&1 </dev/null &
    disown 2>/dev/null || true
    exit 0
  fi
done

if command -v xdg-open >/dev/null 2>&1; then
  nohup xdg-open "$URL" >/dev/null 2>&1 </dev/null &
  disown 2>/dev/null || true
  exit 0
fi

for FALLBACK in firefox librewolf zen-browser epiphany falkon; do
  if command -v "$FALLBACK" >/dev/null 2>&1; then
    nohup "$FALLBACK" "$URL" >/dev/null 2>&1 </dev/null &
    disown 2>/dev/null || true
    exit 0
  fi
done

echo "Hiba: nem talalhato tamogatott bongeszo vagy xdg-open!" >&2
exit 1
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

case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *)
    echo ""
    echo "Megjegyzes: $BIN_DIR nincs a PATH-ban."
    echo "Add hozza a shell konfiguraciodhoz (~/.bashrc vagy ~/.zshrc):"
    echo "  export PATH=\"\$HOME/.local/bin:\$PATH\""
    echo "Vagy inditsd kozvetlenul: $BIN_DIR/matlap"
    ;;
esac
