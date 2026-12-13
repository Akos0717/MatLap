# MatLap

**Billentyűzet-központú matematikai jegyzetelő és feladatmegoldó alkalmazás Windows PC-re (natív Win32 + WebView2) és önálló szerver változatban.**

## Főbb funkciók
- **Természetes billentyűzetes matek bevitel & 2D megjelenítés:** emeletes törtek (`(a+b)/c`), vektoros SVG gyökjelek (`sqrt(x)`), hatványok (`x^2`), alsó indexek (`x_1`), görög betűk, integrál, szumma, deriválás (`diff`).
- **Beépített számoló, egyenletmegoldó és lépés-ellenőrző:** pontos törtek, reaktív változók, függvények, lineáris/másodfokú/numerikus egyenletmegoldó, automatikus algebrai egyenértékűség vizsgálat (`✓` / `⚠`).
- **Mátrixok és lineáris algebra:** `A = [2, 1; 5, 3]`, `det(A)`, `inv(A)`, `rref(A)`, `A^T`, `solve(A, b)`, vektorok (`dot`, `cross`, `norm`).
- **Gazdag dokumentumszerkesztő:** több lap egy dokumentumban (egymás alatt vagy bal alsó lapfülekkel), szövegbe ágyazott matek (`$x^2+1$`), kijelölés-alapú formázás, képek/SVG, táblázatok, beágyazott 2D grafikonok, többsoros kijelölés & átrendezés (`Shift+↑/↓`, `Alt+↑/↓`, `⋮⋮`).
- **Miro-stílusú végtelen rajztábla:** négyzetrácsos végtelen tér, cetlik, keretek, alakzatok, toll, kiemelő, szöveg, függvénygrafikon, négyzetes kijelölés, minimap, tömörített rajztárolás és **`✂ Dokumentumba`** kivágás.
- **Saját `.matlap` fájltípus & Füzetek:** Windows fájltársítás dupla kattintáshoz, mappás füzetkezelő (`Dokumentumok\MatLap`), közvetlen vektoros **PDF export** és **LaTeX** másolás.
- **Szerver változat (`server/`):** Node.js + WebSocket szerver Dockerrel, valós idejű többfelhasználós közös szerkesztéssel, élő kurzorokkal és jelszavas fiókokkal.

## Telepítés PC-re (ajánlott)
1. Kattints duplán az **`Install-MatLap.bat`** fájlra!
   - Telepíti a programot a `%LOCALAPPDATA%\MatLap\App` mappába (rendszergazdai jog nélkül),
   - létrehozza az **Asztal** és **Start Menü** parancsikonokat,
   - beállítja a **`.matlap`** fájltársítást,
   - bekerül a Windows **Telepített alkalmazások** közé (eltávolítóval).
2. Vagy futtathatod telepítés nélkül, közvetlenül a **`MatLap.exe`** fájllal is!

## Automatikus frissítés
- A MatLap indításkor automatikusan (és bármikor a **`⚙ Nézet → ↻ Frissítés keresése`** gombbal) ellenőrzi a legújabb verziót a GitHub repóból (`version.json`).
- Új verzió esetén egyetlen kattintással letölti, frissíti és újraindítja magát!

### Újrafordítás (opcionális, MSYS2 MinGW-w64 `g++` + `windres`)
```powershell
powershell -ExecutionPolicy Bypass -File native\build.ps1
```

## Szerver változat indítása
Részletek a [server/README.md](server/README.md) fájlban.
```bash
cd server
docker compose up -d --build
```
