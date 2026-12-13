# MatLap Szerver — Telepítési útmutató

A MatLap szerver változata böngészőből **bárhonnan elérhető**, és támogatja a **valós idejű, többfelhasználós közös szerkesztést** mind a dokumentumokon, mind a Miro-stílusú rajztáblán (élő kurzorokkal).  
A **Desktop `MatLap.exe`** is képes közvetlenül csatlakozni ugyanahhoz a szerverhez a **👥 Közös** gombbal!

## 1. Indítás Dockerrel (ajánlott, 1 parancs)
A `server/` mappában futtasd:
```bash
docker compose up -d --build
```
Ezután a MatLap elérhető a `http://<szerver-ip>:3000` címen. A szobák `.matlap` fájljai tartósan mentődnek a `matlap_data` kötetbe.

## 2. Indítás Node.js-sel (Linux VPS / Windows Server / Raspberry Pi)
```bash
cd server
npm install
npm start
```
Alapértelmezett port: `3000` (módosítható: `PORT=8080 npm start`).

## 3. HTTPS elérés bárhonnan (példa Caddy reverse proxy-val)
```caddyfile
matlap.sajatdomain.hu {
    reverse_proxy localhost:3000
}
```
A Caddy automatikusan kezeli a HTTPS tanúsítványt és a WebSocket (`wss://`) kapcsolatot is. Ezután a Desktop `MatLap.exe`-ben elég beírni a `wss://matlap.sajatdomain.hu` címet!
