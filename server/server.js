/**
 * MatLap Server
 * - Serves the full MatLap web app from anywhere (HTTP/HTTPS behind reverse proxy)
 * - Real-time multi-user document & Miro whiteboard collaboration via WebSockets
 * - Persistent .matlap room storage on disk (./data/<room>.matlap)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '3000', 10);
const STATIC_DIR = process.env.MATLAP_STATIC_DIR || path.resolve(__dirname, '..');
const DATA_DIR = process.env.MATLAP_DATA_DIR || path.resolve(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.matlap': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const PEER_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#9333ea', '#d97706', '#0d9488', '#db2777'];

function sanitizeRoomId(id) {
  return String(id || 'alap').replace(/[^a-zA-Z0-9áéíóöőúüűÁÉÍÓÖŐÚÜŰ_-]/g, '_').slice(0, 64) || 'alap';
}

function getRoomFile(roomId) {
  return path.join(DATA_DIR, sanitizeRoomId(roomId) + '.matlap');
}

function loadRoomDoc(roomId) {
  const f = getRoomFile(roomId);
  if (fs.existsSync(f)) {
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) {}
  }
  return null;
}

function saveRoomDoc(roomId, doc) {
  try {
    fs.writeFileSync(getRoomFile(roomId), JSON.stringify(doc, null, 2), 'utf8');
  } catch (err) {
    console.error('Save error:', err.message);
  }
}

const USERS_FILE = path.join(DATA_DIR, 'users.json');

function loadUsers() {
  if (fs.existsSync(USERS_FILE)) {
    try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); } catch (_) {}
  }
  return {};
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function registerUser(username, password) {
  const u = String(username || '').trim();
  const p = String(password || '');
  if (u.length < 2 || u.length > 32) return { ok: false, error: 'A felhasználónév 2–32 karakter legyen.' };
  if (p.length < 4) return { ok: false, error: 'A jelszó legalább 4 karakter legyen.' };
  const users = loadUsers();
  const key = u.toLowerCase();
  if (users[key]) return { ok: false, error: 'Ez a felhasználónév már foglalt.' };
  const salt = crypto.randomBytes(16).toString('hex');
  users[key] = { name: u, salt, hash: hashPassword(p, salt), createdAt: Date.now() };
  saveUsers(users);
  return { ok: true, name: u };
}

function loginUser(username, password) {
  const u = String(username || '').trim();
  const p = String(password || '');
  const users = loadUsers();
  const rec = users[u.toLowerCase()];
  if (!rec) return { ok: false, error: 'Hibás felhasználónév vagy jelszó.' };
  const calc = hashPassword(p, rec.salt);
  if (calc !== rec.hash) return { ok: false, error: 'Hibás felhasználónév vagy jelszó.' };
  return { ok: true, name: rec.name };
}

// ===== HTTP Server =====
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // API: list saved rooms
  if (urlPath === '/api/rooms') {
    const files = fs.readdirSync(DATA_DIR)
      .filter(f => f.endsWith('.matlap'))
      .map(f => f.replace(/\.matlap$/, ''));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ rooms: files }));
    return;
  }

  // Static files (only allow safe front-end assets)
  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  if (rel.includes('..') || rel.startsWith('server') || rel.startsWith('native')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const filePath = path.join(STATIC_DIR, rel);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

// ===== WebSocket Collaboration Server =====
const wss = new WebSocketServer({ server });
const rooms = new Map(); // roomId -> { doc, clients: Map<ws, { id, name, color }> }
let nextClientNum = 1;

function getOrCreateRoom(roomId) {
  const id = sanitizeRoomId(roomId);
  if (!rooms.has(id)) {
    rooms.set(id, { doc: loadRoomDoc(id), clients: new Map() });
  }
  return { id, room: rooms.get(id) };
}

function broadcast(room, payload, excludeWs = null) {
  const raw = JSON.stringify(payload);
  for (const clientWs of room.clients.keys()) {
    if (clientWs !== excludeWs && clientWs.readyState === 1) {
      clientWs.send(raw);
    }
  }
}

function peerList(room) {
  return Array.from(room.clients.values());
}

wss.on('connection', (ws) => {
  let joinedRoomId = null;
  let joinedRoom = null;
  let clientInfo = null;
  let authedUser = null;

  ws.on('message', (data) => {
    let msg;
    try { msg = JSON.parse(data.toString()); } catch (_) { return; }

    if (msg.type === 'register') {
      const res = registerUser(msg.username, msg.password);
      if (res.ok) {
        authedUser = res.name;
        ws.send(JSON.stringify({ type: 'auth_ok', mode: 'register', name: res.name }));
      } else {
        ws.send(JSON.stringify({ type: 'auth_err', message: res.error }));
      }
      return;
    }

    if (msg.type === 'login') {
      const res = loginUser(msg.username, msg.password);
      if (res.ok) {
        authedUser = res.name;
        ws.send(JSON.stringify({ type: 'auth_ok', mode: 'login', name: res.name }));
      } else {
        ws.send(JSON.stringify({ type: 'auth_err', message: res.error }));
      }
      return;
    }

    if (msg.type === 'join') {
      const { id, room } = getOrCreateRoom(msg.room);
      joinedRoomId = id;
      joinedRoom = room;
      const num = nextClientNum++;
      clientInfo = {
        id: 'c_' + num,
        name: String(authedUser || msg.name || `Vendég ${num}`).slice(0, 32),
        color: PEER_COLORS[(num - 1) % PEER_COLORS.length]
      };

      // If room has no saved doc yet and joining client sent one, adopt it
      if (!room.doc && msg.doc) {
        room.doc = msg.doc;
        saveRoomDoc(id, room.doc);
      }

      room.clients.set(ws, clientInfo);
      ws.send(JSON.stringify({
        type: 'welcome',
        clientId: clientInfo.id,
        room: id,
        peers: peerList(room),
        doc: room.doc
      }));
      broadcast(room, { type: 'peers', peers: peerList(room) }, ws);
      return;
    }

    if (!joinedRoom || !clientInfo) return;

    if (msg.type === 'doc_update' && msg.doc) {
      joinedRoom.doc = msg.doc;
      saveRoomDoc(joinedRoomId, joinedRoom.doc);
      broadcast(joinedRoom, { type: 'doc_update', from: clientInfo.id, doc: msg.doc }, ws);
    } else if (msg.type === 'board_update' && msg.board) {
      if (joinedRoom.doc) {
        joinedRoom.doc.board = msg.board;
        saveRoomDoc(joinedRoomId, joinedRoom.doc);
      }
      broadcast(joinedRoom, { type: 'board_update', from: clientInfo.id, board: msg.board }, ws);
    } else if (msg.type === 'cursor') {
      broadcast(joinedRoom, {
        type: 'cursor',
        from: clientInfo.id,
        name: clientInfo.name,
        color: clientInfo.color,
        x: msg.x,
        y: msg.y
      }, ws);
    }
  });

  ws.on('close', () => {
    if (joinedRoom) {
      joinedRoom.clients.delete(ws);
      broadcast(joinedRoom, { type: 'peers', peers: peerList(joinedRoom) });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`MatLap Server fut: http://0.0.0.0:${PORT}`);
  console.log(`Mentett szobák mappája: ${DATA_DIR}`);
});
