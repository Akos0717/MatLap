/**
 * MatLap Real-Time Collaboration Client (WebSocket)
 * Works identically in Desktop MatLap.exe (WebView2) and in the MatLap Server web app.
 */
window.MatLapCollab = (function () {
  'use strict';

  let ws = null;
  let connected = false;
  let myId = null;
  let currentRoom = '';
  let currentName = '';
  let currentServer = '';
  let remoteCursors = new Map();
  let peers = [];
  let callbacks = {};
  let docDebounce = null;
  let boardDebounce = null;

  function init(cbs) {
    callbacks = cbs || {};
  }

  function getDefaultServerUrl() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${window.location.host}`;
    }
    return localStorage.getItem('matlap_collab_server') || 'ws://localhost:3000';
  }

  function connect(serverUrl, roomId, userName, initialDoc, authInfo = null) {
    disconnect();

    let url = (serverUrl || '').trim();
    if (!url) url = getDefaultServerUrl();
    if (!/^wss?:\/\//i.test(url)) {
      url = (url.startsWith('localhost') || url.startsWith('127.') || url.startsWith('192.168.') || url.startsWith('10.'))
        ? 'ws://' + url
        : 'wss://' + url;
    }

    currentServer = url;
    currentRoom = (roomId || 'kozos').trim();
    currentName = (userName || (authInfo && authInfo.username) || 'Felhasználó').trim();

    try {
      localStorage.setItem('matlap_collab_server', currentServer);
      localStorage.setItem('matlap_collab_name', currentName);
    } catch (_) {}

    callbacks.onStatus?.('connecting', 'Csatlakozás...');

    try {
      ws = new WebSocket(currentServer);
    } catch (err) {
      callbacks.onStatus?.('error', 'Érvénytelen szerver cím');
      return;
    }

    ws.onopen = () => {
      connected = true;
      if (authInfo && authInfo.mode && authInfo.username && authInfo.password) {
        ws.send(JSON.stringify({
          type: authInfo.mode, // 'login' | 'register'
          username: authInfo.username,
          password: authInfo.password
        }));
      } else {
        ws.send(JSON.stringify({
          type: 'join',
          room: currentRoom,
          name: currentName,
          doc: initialDoc || null
        }));
        callbacks.onStatus?.('connected', `Csatlakozva: ${currentRoom}`);
      }
    };

    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch (_) { return; }

      if (msg.type === 'auth_ok') {
        currentName = msg.name || currentName;
        ws.send(JSON.stringify({
          type: 'join',
          room: currentRoom,
          name: currentName,
          doc: initialDoc || null
        }));
        callbacks.onStatus?.('connected', `Bejelentkezve (${currentName}) · Szoba: ${currentRoom}`);
        return;
      }
      if (msg.type === 'auth_err') {
        callbacks.onStatus?.('error', msg.message || 'Hitelesítési hiba');
        disconnect();
        return;
      }

      if (msg.type === 'welcome') {
        myId = msg.clientId;
        peers = msg.peers || [];
        callbacks.onPeers?.(peers);
        if (msg.doc) {
          callbacks.onRemoteDoc?.(msg.doc);
        }
      } else if (msg.type === 'peers') {
        peers = msg.peers || [];
        // Prune cursors of disconnected peers
        const activeIds = new Set(peers.map(p => p.id));
        for (const k of remoteCursors.keys()) {
          if (!activeIds.has(k)) remoteCursors.delete(k);
        }
        callbacks.onPeers?.(peers);
        callbacks.onCursors?.(remoteCursors);
      } else if (msg.type === 'doc_update' && msg.from !== myId) {
        callbacks.onRemoteDoc?.(msg.doc);
      } else if (msg.type === 'board_update' && msg.from !== myId) {
        callbacks.onRemoteBoard?.(msg.board);
      } else if (msg.type === 'cursor' && msg.from !== myId) {
        remoteCursors.set(msg.from, {
          name: msg.name,
          color: msg.color,
          x: msg.x,
          y: msg.y,
          ts: Date.now()
        });
        callbacks.onCursors?.(remoteCursors);
      }
    };

    ws.onerror = () => {
      callbacks.onStatus?.('error', 'Nem sikerült csatlakozni a szerverhez');
    };

    ws.onclose = () => {
      const wasConnected = connected;
      connected = false;
      ws = null;
      peers = [];
      remoteCursors.clear();
      callbacks.onPeers?.([]);
      callbacks.onCursors?.(remoteCursors);
      if (wasConnected) callbacks.onStatus?.('disconnected', 'Kapcsolat bontva');
    };
  }

  function disconnect() {
    if (ws) {
      try { ws.close(); } catch (_) {}
      ws = null;
    }
    connected = false;
    peers = [];
    remoteCursors.clear();
    callbacks.onPeers?.([]);
    callbacks.onCursors?.(remoteCursors);
    callbacks.onStatus?.('disconnected', 'Nincs csatlakozva');
  }

  function sendDocUpdate(docObj) {
    if (!connected || !ws || ws.readyState !== WebSocket.OPEN) return;
    clearTimeout(docDebounce);
    docDebounce = setTimeout(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'doc_update', doc: docObj }));
      }
    }, 120);
  }

  function sendBoardUpdate(boardObj) {
    if (!connected || !ws || ws.readyState !== WebSocket.OPEN) return;
    clearTimeout(boardDebounce);
    boardDebounce = setTimeout(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'board_update', board: boardObj }));
      }
    }, 60);
  }

  function sendCursor(x, y) {
    if (!connected || !ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'cursor', x, y }));
  }

  return {
    init,
    connect,
    disconnect,
    sendDocUpdate,
    sendBoardUpdate,
    sendCursor,
    getDefaultServerUrl,
    isConnected: () => connected,
    getRoom: () => currentRoom,
    getPeers: () => peers
  };
})();
