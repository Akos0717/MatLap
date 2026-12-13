/**
 * MatLap Miro-Style Infinite Whiteboard
 * Features: Select/Move/Resize with bounding box & handles, Sticky Notes,
 * Frames, Shapes (rect, rounded, diamond, circle, triangle, line, arrow),
 * Pen, Highlighter, Text, Function Graph, Eraser, Undo/Redo, Duplicate,
 * Minimap, HiDPI Region Crop-to-Document, and Live Multiplayer Cursors.
 */
window.MatLapWhiteboard = (function () {
  'use strict';

  const STICKY_COLORS = {
    yellow: { bg: '#fef08a', border: '#eab308', text: '#422006' },
    green:  { bg: '#bbf7d0', border: '#22c55e', text: '#052e16' },
    blue:   { bg: '#bfdbfe', border: '#3b82f6', text: '#172554' },
    pink:   { bg: '#fbcfe8', border: '#ec4899', text: '#500724' },
    purple: { bg: '#e9d5ff', border: '#a855f7', text: '#3b0764' }
  };

  function uid() {
    return 'w_' + Math.random().toString(36).slice(2, 10);
  }

  function createWhiteboard(canvas, overlayEl, options) {
    const getScope = options.getScope || (() => ({ vars: {}, funcs: {} }));
    const onCropCapture = options.onCropCapture || (() => {});
    const onChange = options.onChange || (() => {});
    const onCursorMove = options.onCursorMove || (() => {});
    const onZoomChange = options.onZoomChange || (() => {});

    let items = [];
    let undoStack = [];
    let redoStack = [];
    let selectedIds = new Set();
    let remoteCursors = new Map(); // id -> { name, color, x, y, ts }

    const view = { x: 0, y: 0, scale: 1 };
    const toolState = {
      tool: 'select', // select | pen | highlighter | sticky | frame | line | arrow | rect | rrect | diamond | circle | triangle | text | eraser | pan | crop
      color: '#2563eb',
      stickyColor: 'yellow',
      width: 2.5,
      includeGridInCrop: true
    };

    let isDown = false;
    let isPanning = false;
    let dragMode = null; // 'move' | 'resize' | 'marquee' | 'draw' | 'crop' | 'erase'
    let dragStartWorld = { x: 0, y: 0 };
    let dragOrigMap = new Map(); // id -> cloned item
    let marqueeRect = null; // world coords { x0, y0, x1, y1 }
    let panLastX = 0;
    let panLastY = 0;
    let activeItem = null;
    let cropRect = null;
    let spacePressed = false;
    let activeTextEditor = null;
    let lastCursorEmit = 0;

    function isDark() {
      return document.documentElement.getAttribute('data-theme') === 'dark';
    }

    function toWorld(sx, sy, w, h) {
      return {
        x: view.x + (sx - w / 2) / view.scale,
        y: view.y + (sy - h / 2) / view.scale
      };
    }

    function toScreen(wx, wy, w, h) {
      return {
        x: w / 2 + (wx - view.x) * view.scale,
        y: h / 2 + (wy - view.y) * view.scale
      };
    }

    function pushUndo() {
      undoStack.push(JSON.stringify(items));
      if (undoStack.length > 50) undoStack.shift();
      redoStack = [];
    }

    function undo() {
      if (undoStack.length === 0) return;
      redoStack.push(JSON.stringify(items));
      items = JSON.parse(undoStack.pop());
      selectedIds.clear();
      onChange();
      draw();
    }

    function redo() {
      if (redoStack.length === 0) return;
      undoStack.push(JSON.stringify(items));
      items = JSON.parse(redoStack.pop());
      selectedIds.clear();
      onChange();
      draw();
    }

    function deleteSelected() {
      if (selectedIds.size === 0) return;
      pushUndo();
      items = items.filter(it => !selectedIds.has(it.id));
      selectedIds.clear();
      onChange();
      draw();
    }

    function duplicateSelected() {
      if (selectedIds.size === 0) return;
      const srcs = items.filter(it => selectedIds.has(it.id));
      if (srcs.length === 0) return;
      pushUndo();
      const nextSel = new Set();
      srcs.forEach(src => {
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = uid();
        shiftItem(copy, 24 / view.scale, 24 / view.scale);
        items.push(copy);
        nextSel.add(copy.id);
      });
      selectedIds = nextSel;
      onChange();
      draw();
    }

    function clearAll() {
      if (items.length === 0) return;
      pushUndo();
      items = [];
      selectedIds.clear();
      onChange();
      draw();
    }

    function getData() {
      return { items, view: { x: view.x, y: view.y, scale: view.scale } };
    }

    function setData(data, preserveView = false) {
      if (data && Array.isArray(data.items)) {
        items = JSON.parse(JSON.stringify(data.items)).map(it => {
          if (!it.id) it.id = uid();
          return it;
        });
        if (!preserveView && data.view) {
          view.x = Number(data.view.x) || 0;
          view.y = Number(data.view.y) || 0;
          view.scale = Number(data.view.scale) || 1;
        }
      } else if (!preserveView) {
        items = [];
        view.x = 0; view.y = 0; view.scale = 1;
      }
      if (!preserveView) {
        undoStack = [];
        redoStack = [];
        selectedIds.clear();
        closeTextEditor(false);
      }
      onZoomChange(Math.round(view.scale * 100));
      draw();
    }

    function setRemoteCursors(map) {
      remoteCursors = map;
      draw();
    }

    function addGraph(expr) {
      const cleaned = (expr || '').trim();
      if (!cleaned) return;
      pushUndo();
      const item = {
        id: uid(),
        type: 'graph',
        expr: cleaned,
        x: view.x - 190 / view.scale,
        y: view.y - 135 / view.scale,
        w: 380 / view.scale,
        h: 270 / view.scale,
        color: toolState.color
      };
      items.push(item);
      selectedIds = new Set([item.id]);
      onChange();
      draw();
    }

    function fitToContent() {
      if (items.length === 0) {
        view.x = 0; view.y = 0; view.scale = 1;
        onZoomChange(100);
        draw();
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      items.forEach(it => {
        const b = getItemBounds(it);
        if (!b) return;
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      });
      if (!Number.isFinite(minX)) return;
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(100, maxX - minX + 120);
      const ch = Math.max(100, maxY - minY + 120);
      view.x = (minX + maxX) / 2;
      view.y = (minY + maxY) / 2;
      view.scale = Math.min(2, Math.max(0.25, Math.min(rect.width / cw, rect.height / ch)));
      onZoomChange(Math.round(view.scale * 100));
      draw();
    }

    // ===== Stroke Simplification & Compact Storage (85-90% smaller .matlap files!) =====
    function round1(n) {
      return Math.round(n * 10) / 10;
    }

    function getStrokePoints(item) {
      // Support both new compact flat array `pts: [x0,y0,x1,y1,...]` and legacy `points: [{x,y}]`
      if (Array.isArray(item.pts)) {
        const out = [];
        for (let i = 0; i + 1 < item.pts.length; i += 2) {
          out.push({ x: item.pts[i], y: item.pts[i + 1] });
        }
        return out;
      }
      return Array.isArray(item.points) ? item.points : [];
    }

    function setStrokePoints(item, pts) {
      const flat = [];
      for (let i = 0; i < pts.length; i++) {
        flat.push(round1(pts[i].x), round1(pts[i].y));
      }
      item.pts = flat;
      delete item.points;
    }

    function perpDist(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    }

    function simplifyRDP(pts, eps) {
      if (pts.length <= 2) return pts;
      let maxD = 0, idx = 0;
      const first = pts[0], last = pts[pts.length - 1];
      for (let i = 1; i < pts.length - 1; i++) {
        const d = perpDist(pts[i], first, last);
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD > eps) {
        const left = simplifyRDP(pts.slice(0, idx + 1), eps);
        const right = simplifyRDP(pts.slice(idx), eps);
        return left.slice(0, -1).concat(right);
      }
      return [first, last];
    }

    // ===== Geometry & Bounds Helpers =====
    function getItemBounds(it) {
      if (it.type === 'stroke') {
        const pts = getStrokePoints(it);
        if (pts.length === 0) return null;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        pts.forEach(p => {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        });
        return { x: minX - 6, y: minY - 6, w: Math.max(12, maxX - minX + 12), h: Math.max(12, maxY - minY + 12) };
      }
      if (it.type === 'shape') {
        const x = Math.min(it.x0, it.x1);
        const y = Math.min(it.y0, it.y1);
        return { x, y, w: Math.max(12, Math.abs(it.x1 - it.x0)), h: Math.max(12, Math.abs(it.y1 - it.y0)) };
      }
      if (it.type === 'sticky' || it.type === 'frame' || it.type === 'graph') {
        return { x: it.x, y: it.y, w: it.w, h: it.h };
      }
      if (it.type === 'text') {
        const lines = String(it.text || '').split('\n');
        const fs = it.fontSize || 18;
        const maxLen = Math.max(4, ...lines.map(l => l.length));
        return { x: it.x - 4, y: it.y - 4, w: maxLen * fs * 0.62 + 12, h: lines.length * fs * 1.35 + 8 };
      }
      return null;
    }

    function shiftItem(it, dx, dy) {
      if (it.type === 'stroke') {
        const pts = getStrokePoints(it).map(p => ({ x: p.x + dx, y: p.y + dy }));
        setStrokePoints(it, pts);
      } else if (it.type === 'shape') {
        it.x0 = round1(it.x0 + dx); it.y0 = round1(it.y0 + dy);
        it.x1 = round1(it.x1 + dx); it.y1 = round1(it.y1 + dy);
      } else {
        it.x = round1(it.x + dx); it.y = round1(it.y + dy);
      }
    }

    function hitTestItem(wx, wy) {
      const pad = 8 / view.scale;
      const ordered = items.filter(i => i.type !== 'frame').reverse()
        .concat(items.filter(i => i.type === 'frame').reverse());
      for (const it of ordered) {
        if (it.type === 'stroke') {
          const pts = getStrokePoints(it);
          if (pts.some(p => Math.hypot(p.x - wx, p.y - wy) < 12 / view.scale)) return it;
        } else if (it.type === 'frame') {
          // Only hit frame on its border or top title bar so marquee selection works inside frames!
          const b = getItemBounds(it);
          if (!b) continue;
          const border = 14 / view.scale;
          const inOuter = wx >= b.x - pad && wx <= b.x + b.w + pad && wy >= b.y - 24 / view.scale && wy <= b.y + b.h + pad;
          const inInner = wx > b.x + border && wx < b.x + b.w - border && wy > b.y + border && wy < b.y + b.h - border;
          if (inOuter && !inInner) return it;
        } else {
          const b = getItemBounds(it);
          if (b && wx >= b.x - pad && wx <= b.x + b.w + pad && wy >= b.y - pad && wy <= b.y + b.h + pad) {
            return it;
          }
        }
      }
      return null;
    }

    function hitTestResizeHandle(it, wx, wy) {
      if (!it || it.type === 'stroke' || it.type === 'text') return false;
      const b = getItemBounds(it);
      if (!b) return false;
      const hx = b.x + b.w;
      const hy = b.y + b.h;
      return Math.hypot(wx - hx, wy - hy) < 12 / view.scale;
    }

    // ===== Rendering =====
    function drawGrid(ctx, w, h, vX, vY, scale, dark) {
      ctx.fillStyle = dark ? '#161b24' : '#f9fafb';
      ctx.fillRect(0, 0, w, h);

      let gridStep = 28;
      while (gridStep * scale < 16) gridStep *= 2;
      while (gridStep * scale > 64) gridStep /= 2;

      const left = vX - (w / 2) / scale;
      const right = vX + (w / 2) / scale;
      const top = vY - (h / 2) / scale;
      const bottom = vY + (h / 2) / scale;

      ctx.lineWidth = 1;
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.055)' : 'rgba(37,99,235,0.075)';
      ctx.beginPath();
      for (let gx = Math.floor(left / gridStep) * gridStep; gx <= right; gx += gridStep) {
        const sx = Math.round(w / 2 + (gx - vX) * scale) + 0.5;
        ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
      }
      for (let gy = Math.floor(top / gridStep) * gridStep; gy <= bottom; gy += gridStep) {
        const sy = Math.round(h / 2 + (gy - vY) * scale) + 0.5;
        ctx.moveTo(0, sy); ctx.lineTo(w, sy);
      }
      ctx.stroke();

      const majorStep = gridStep * 5;
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.11)' : 'rgba(37,99,235,0.14)';
      ctx.beginPath();
      for (let gx = Math.floor(left / majorStep) * majorStep; gx <= right; gx += majorStep) {
        const sx = Math.round(w / 2 + (gx - vX) * scale) + 0.5;
        ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
      }
      for (let gy = Math.floor(top / majorStep) * majorStep; gy <= bottom; gy += majorStep) {
        const sy = Math.round(h / 2 + (gy - vY) * scale) + 0.5;
        ctx.moveTo(0, sy); ctx.lineTo(w, sy);
      }
      ctx.stroke();
    }

    function drawRoundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    function wrapCanvasText(ctx, text, maxWidth) {
      const paragraphs = String(text || '').split('\n');
      const lines = [];
      paragraphs.forEach(p => {
        const words = p.split(' ');
        let cur = '';
        words.forEach(word => {
          const test = cur ? cur + ' ' + word : word;
          if (ctx.measureText(test).width > maxWidth && cur) {
            lines.push(cur);
            cur = word;
          } else {
            cur = test;
          }
        });
        lines.push(cur);
      });
      return lines;
    }

    function drawItem(ctx, item, dark) {
      if (item.type === 'frame') {
        ctx.save();
        ctx.fillStyle = dark ? 'rgba(30, 38, 52, 0.55)' : 'rgba(255, 255, 255, 0.72)';
        ctx.strokeStyle = dark ? '#475569' : '#94a3b8';
        ctx.lineWidth = 1.8;
        drawRoundRect(ctx, item.x, item.y, item.w, item.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
        ctx.font = '600 14px "Segoe UI", sans-serif';
        ctx.textBaseline = 'bottom';
        ctx.fillText(item.title || 'Keret', item.x + 4, item.y - 6);
        ctx.restore();
        return;
      }

      if (item.type === 'sticky') {
        const pal = STICKY_COLORS[item.stickyColor] || STICKY_COLORS.yellow;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.16)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = pal.bg;
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1.2;
        drawRoundRect(ctx, item.x, item.y, item.w, item.h, 8);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();

        ctx.fillStyle = pal.text;
        const fs = 15;
        ctx.font = `500 ${fs}px "Segoe UI", sans-serif`;
        ctx.textBaseline = 'top';
        const lines = wrapCanvasText(ctx, item.text || 'Dupla klikk íráshoz...', item.w - 24);
        lines.forEach((ln, i) => {
          if (item.y + 14 + i * 20 < item.y + item.h - 10) {
            ctx.fillText(ln, item.x + 12, item.y + 12 + i * 20);
          }
        });
        ctx.restore();
        return;
      }

      if (item.type === 'stroke') {
        const pts = getStrokePoints(item);
        if (pts.length < 2) return;
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = item.alpha !== undefined ? item.alpha : 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        if (pts.length === 2) {
          ctx.lineTo(pts[1].x, pts[1].y);
        } else {
          // Smooth quadratic Bézier interpolation through simplified points
          for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i].x + pts[i + 1].x) / 2;
            const my = (pts[i].y + pts[i + 1].y) / 2;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
          }
          ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        }
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (item.type === 'shape') {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const x = Math.min(item.x0, item.x1);
        const y = Math.min(item.y0, item.y1);
        const w = Math.abs(item.x1 - item.x0);
        const h = Math.abs(item.y1 - item.y0);

        if (item.shape === 'line' || item.shape === 'arrow') {
          ctx.beginPath();
          ctx.moveTo(item.x0, item.y0);
          ctx.lineTo(item.x1, item.y1);
          ctx.stroke();
          if (item.shape === 'arrow') {
            const ang = Math.atan2(item.y1 - item.y0, item.x1 - item.x0);
            const head = Math.max(11, item.width * 4.2);
            ctx.beginPath();
            ctx.moveTo(item.x1, item.y1);
            ctx.lineTo(item.x1 - head * Math.cos(ang - 0.45), item.y1 - head * Math.sin(ang - 0.45));
            ctx.moveTo(item.x1, item.y1);
            ctx.lineTo(item.x1 - head * Math.cos(ang + 0.45), item.y1 - head * Math.sin(ang + 0.45));
            ctx.stroke();
          }
        } else if (item.shape === 'rect') {
          ctx.strokeRect(x, y, w, h);
        } else if (item.shape === 'rrect') {
          drawRoundRect(ctx, x, y, w, h, 14);
          ctx.stroke();
        } else if (item.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y);
          ctx.lineTo(x + w, y + h / 2);
          ctx.lineTo(x + w / 2, y + h);
          ctx.lineTo(x, y + h / 2);
          ctx.closePath();
          ctx.stroke();
        } else if (item.shape === 'triangle') {
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y);
          ctx.lineTo(x + w, y + h);
          ctx.lineTo(x, y + h);
          ctx.closePath();
          ctx.stroke();
        } else if (item.shape === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (item.type === 'text') {
        ctx.save();
        ctx.fillStyle = item.color || (dark ? '#edf1f7' : '#14181f');
        const fs = item.fontSize || 18;
        ctx.font = `${fs}px "Cambria Math", "Segoe UI", sans-serif`;
        ctx.textBaseline = 'top';
        String(item.text || '').split('\n').forEach((ln, i) => {
          ctx.fillText(ln, item.x, item.y + i * (fs * 1.35));
        });
        ctx.restore();
        return;
      }

      if (item.type === 'graph') {
        drawGraphItem(ctx, item, dark);
      }
    }

    function drawGraphItem(ctx, item, dark) {
      ctx.save();
      const { x, y, w, h } = item;
      ctx.fillStyle = dark ? 'rgba(27, 32, 41, 0.94)' : 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = dark ? '#3b4457' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      const cx = x + w / 2;
      const cy = y + h / 2;
      const gScale = Math.min(w, h) / 12;

      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let u = -12; u <= 12; u++) {
        ctx.moveTo(cx + u * gScale, y); ctx.lineTo(cx + u * gScale, y + h);
        ctx.moveTo(x, cy - u * gScale); ctx.lineTo(x + w, cy - u * gScale);
      }
      ctx.stroke();

      ctx.strokeStyle = dark ? '#7c8ba1' : '#64748b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, cy); ctx.lineTo(x + w, cy);
      ctx.moveTo(cx, y); ctx.lineTo(cx, y + h);
      ctx.stroke();

      const scope = getScope() || { vars: {}, funcs: {} };
      const colors = [item.color || '#2563eb', '#dc2626', '#16a34a', '#9333ea'];
      const parts = String(item.expr || '').split(';').map(s => s.trim()).filter(Boolean);

      parts.forEach((rawExpr, idx) => {
        const cleaned = rawExpr.replace(/^[a-zA-Z]\s*(\(\s*x\s*\))?\s*=\s*/, '');
        let ast;
        try { ast = window.MatLapEngine.parse(cleaned); } catch (_) { return; }
        if (!ast) return;

        ctx.strokeStyle = colors[idx % colors.length];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let down = false;
        let prevSy = null;
        for (let i = 0; i <= 160; i++) {
          const sx = x + (i / 160) * w;
          const mx = (sx - cx) / gScale;
          let my;
          try {
            my = window.MatLapEngine.evaluateAST(ast, {
              vars: Object.assign({}, scope.vars, { x: mx }),
              funcs: scope.funcs
            });
          } catch (_) { my = NaN; }
          if (!Number.isFinite(my)) { down = false; continue; }
          const sy = cy - my * gScale;
          if (down && prevSy !== null && Math.abs(sy - prevSy) > h * 0.9) down = false;
          if (!down) { ctx.moveTo(sx, sy); down = true; }
          else ctx.lineTo(sx, sy);
          prevSy = sy;
        }
        ctx.stroke();
      });

      ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
      ctx.font = '12px "Cascadia Code", Consolas, monospace';
      ctx.fillText(item.expr, x + 8, y + 16);
      ctx.restore();
    }

    function drawSelectionBox(ctx, item) {
      const b = getItemBounds(item);
      if (!b) return;
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.6 / view.scale;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      // Bottom-right resize handle
      if (item.type !== 'stroke' && item.type !== 'text') {
        const hs = 8 / view.scale;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
        ctx.strokeRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
      }
      ctx.restore();
    }

    function drawMinimap(ctx, w, h, dark) {
      if (items.length === 0) return;
      const mw = 150, mh = 96;
      const mx = w - mw - 14, my = h - mh - 14;
      ctx.save();
      ctx.fillStyle = dark ? 'rgba(22, 26, 34, 0.88)' : 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = dark ? '#3b4457' : '#cbd5e1';
      ctx.lineWidth = 1;
      drawRoundRect(ctx, mx, my, mw, mh, 8);
      ctx.fill();
      ctx.stroke();

      let minX = view.x - (w / 2) / view.scale;
      let maxX = view.x + (w / 2) / view.scale;
      let minY = view.y - (h / 2) / view.scale;
      let maxY = view.y + (h / 2) / view.scale;

      items.forEach(it => {
        const b = getItemBounds(it);
        if (!b) return;
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      });

      const spanX = Math.max(200, maxX - minX);
      const spanY = Math.max(200, maxY - minY);
      const s = Math.min((mw - 14) / spanX, (mh - 14) / spanY);
      const ox = mx + mw / 2 - ((minX + maxX) / 2) * s;
      const oy = my + mh / 2 - ((minY + maxY) / 2) * s;

      items.forEach(it => {
        const b = getItemBounds(it);
        if (!b) return;
        ctx.fillStyle = it.type === 'sticky' ? '#facc15' : (it.color || '#2563eb');
        ctx.globalAlpha = 0.65;
        ctx.fillRect(ox + b.x * s, oy + b.y * s, Math.max(3, b.w * s), Math.max(3, b.h * s));
      });
      ctx.globalAlpha = 1;

      // Current viewport rect on minimap
      const vx = view.x - (w / 2) / view.scale;
      const vy = view.y - (h / 2) / view.scale;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(ox + vx * s, oy + vy * s, (w / view.scale) * s, (h / view.scale) * s);
      ctx.restore();
    }

    function drawRemoteCursors(ctx, w, h) {
      const now = Date.now();
      remoteCursors.forEach((c) => {
        if (now - c.ts > 12000) return;
        const pt = toScreen(c.x, c.y, w, h);
        ctx.save();
        ctx.fillStyle = c.color || '#ec4899';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 12, pt.y + 8);
        ctx.lineTo(pt.x + 6, pt.y + 9);
        ctx.lineTo(pt.x + 3, pt.y + 15);
        ctx.closePath();
        ctx.fill();

        const label = c.name || 'Vendég';
        ctx.font = '600 11px "Segoe UI", sans-serif';
        const tw = ctx.measureText(label).width;
        drawRoundRect(ctx, pt.x + 10, pt.y + 12, tw + 12, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pt.x + 16, pt.y + 21);
        ctx.restore();
      });
    }

    function draw() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const dark = isDark();

      drawGrid(ctx, w, h, view.x, view.y, view.scale, dark);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-view.x, -view.y);

      // Draw frames behind everything else (Miro layer order)
      items.filter(i => i.type === 'frame').forEach(it => drawItem(ctx, it, dark));
      items.filter(i => i.type !== 'frame').forEach(it => drawItem(ctx, it, dark));
      if (activeItem) drawItem(ctx, activeItem, dark);

      if (selectedIds.size > 0) {
        items.forEach(it => {
          if (selectedIds.has(it.id)) drawSelectionBox(ctx, it);
        });
      }

      // Miro marquee box selection rectangle (in world coordinates)
      if (marqueeRect) {
        const mx = Math.min(marqueeRect.x0, marqueeRect.x1);
        const my = Math.min(marqueeRect.y0, marqueeRect.y1);
        const mw = Math.abs(marqueeRect.x1 - marqueeRect.x0);
        const mh = Math.abs(marqueeRect.y1 - marqueeRect.y0);
        ctx.save();
        ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.8 / view.scale;
        ctx.setLineDash([6 / view.scale, 4 / view.scale]);
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeRect(mx, my, mw, mh);
        ctx.restore();
      }
      ctx.restore();

      if (cropRect) {
        const x = Math.min(cropRect.x0, cropRect.x1);
        const y = Math.min(cropRect.y0, cropRect.y1);
        const cw = Math.abs(cropRect.x1 - cropRect.x0);
        const ch = Math.abs(cropRect.y1 - cropRect.y0);
        ctx.save();
        ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeRect(x, y, cw, ch);
        ctx.restore();
      }

      drawRemoteCursors(ctx, w, h);
      drawMinimap(ctx, w, h, dark);
    }

    // ===== High-Res Region Crop to PNG =====
    function captureCropRegion(rectScreen) {
      const rect = canvas.getBoundingClientRect();
      const sx0 = Math.min(rectScreen.x0, rectScreen.x1);
      const sy0 = Math.min(rectScreen.y0, rectScreen.y1);
      const cw = Math.abs(rectScreen.x1 - rectScreen.x0);
      const ch = Math.abs(rectScreen.y1 - rectScreen.y0);
      if (cw < 16 || ch < 16) return;

      const worldTopLeft = toWorld(sx0, sy0, rect.width, rect.height);
      const worldBotRight = toWorld(sx0 + cw, sy0 + ch, rect.width, rect.height);
      const worldCenterX = (worldTopLeft.x + worldBotRight.x) / 2;
      const worldCenterY = (worldTopLeft.y + worldBotRight.y) / 2;

      const exportScale = 2;
      const off = document.createElement('canvas');
      off.width = Math.round(cw * exportScale);
      off.height = Math.round(ch * exportScale);
      const ctx = off.getContext('2d');
      ctx.scale(exportScale, exportScale);

      const dark = isDark();
      if (toolState.includeGridInCrop) {
        drawGrid(ctx, cw, ch, worldCenterX, worldCenterY, view.scale, dark);
      } else {
        ctx.fillStyle = dark ? '#1b2029' : '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
      }

      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-worldCenterX, -worldCenterY);
      items.filter(i => i.type === 'frame').forEach(it => drawItem(ctx, it, dark));
      items.filter(i => i.type !== 'frame').forEach(it => drawItem(ctx, it, dark));
      ctx.restore();

      onCropCapture(off.toDataURL('image/png'));
    }

    // ===== Text / Sticky / Frame Inline Editor =====
    function closeTextEditor(commit = true) {
      if (!activeTextEditor) return;
      const { ta, wx, wy, existingItem, mode } = activeTextEditor;
      const val = ta.value.trim();
      ta.remove();
      activeTextEditor = null;
      if (commit && (val || existingItem)) {
        pushUndo();
        if (existingItem) {
          if (mode === 'frame') existingItem.title = val || 'Keret';
          else existingItem.text = val;
        } else if (val) {
          const nt = {
            id: uid(),
            type: 'text',
            x: wx,
            y: wy,
            text: val,
            color: toolState.color,
            fontSize: Math.max(16, Math.round(18 / Math.sqrt(view.scale)))
          };
          items.push(nt);
          selectedIds = new Set([nt.id]);
        }
        onChange();
        draw();
      }
    }

    function openTextEditor(sx, sy, wx, wy, existingItem = null, mode = 'text') {
      closeTextEditor(true);
      const openedAt = Date.now();
      const ta = document.createElement('textarea');
      ta.className = 'wb-text-input';
      const maxLeft = Math.max(8, overlayEl.clientWidth - 200);
      const maxTop = Math.max(8, overlayEl.clientHeight - 60);
      ta.style.left = `${Math.min(Math.max(8, sx), maxLeft)}px`;
      ta.style.top = `${Math.min(Math.max(8, sy), maxTop)}px`;
      ta.style.color = mode === 'sticky' ? '#1e293b' : (isDark() ? '#edf1f7' : toolState.color);
      ta.placeholder = mode === 'frame' ? 'Keret címe...' : 'Írj szöveget / képletet... (Enter: kész)';
      if (existingItem) ta.value = mode === 'frame' ? (existingItem.title || '') : (existingItem.text || '');
      overlayEl.appendChild(ta);
      activeTextEditor = { ta, wx, wy, existingItem, mode };

      // Prevent pointer events on textarea from bubbling to canvas
      ta.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      ta.addEventListener('mousedown', (ev) => ev.stopPropagation());

      // Focus cleanly on next animation frame so pointerdown never steals focus back
      requestAnimationFrame(() => {
        ta.focus();
        if (existingItem) ta.select();
      });

      ta.addEventListener('blur', () => {
        // Ignore immediate accidental blur right after creation
        if (Date.now() - openedAt < 180) {
          requestAnimationFrame(() => { if (activeTextEditor && activeTextEditor.ta === ta) ta.focus(); });
          return;
        }
        closeTextEditor(true);
      });
      ta.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); closeTextEditor(false); }
        else if (e.key === 'Enter' && (e.ctrlKey || !e.shiftKey)) { e.preventDefault(); closeTextEditor(true); }
      });
    }

    // ===== Pointer & Keyboard Events =====
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('dblclick', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wpt = toWorld(sx, sy, rect.width, rect.height);
      const hit = hitTestItem(wpt.x, wpt.y);
      if (hit && (hit.type === 'text' || hit.type === 'sticky' || hit.type === 'frame')) {
        const scr = toScreen(hit.x, hit.y, rect.width, rect.height);
        openTextEditor(scr.x, scr.y, hit.x, hit.y, hit, hit.type);
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wpt = toWorld(sx, sy, rect.width, rect.height);

      if (e.button === 1 || e.button === 2 || spacePressed || toolState.tool === 'pan') {
        isPanning = true;
        panLastX = e.clientX;
        panLastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      if (toolState.tool === 'text') {
        e.preventDefault();
        openTextEditor(sx, sy, wpt.x, wpt.y, null, 'text');
        return;
      }

      closeTextEditor(true);
      isDown = true;
      canvas.setPointerCapture(e.pointerId);

      if (toolState.tool === 'select') {
        // Resize handle check (only when single item is selected)
        if (selectedIds.size === 1) {
          const singleId = Array.from(selectedIds)[0];
          const currentSel = items.find(i => i.id === singleId);
          if (currentSel && hitTestResizeHandle(currentSel, wpt.x, wpt.y)) {
            dragMode = 'resize';
            dragStartWorld = wpt;
            dragOrigMap = new Map([[currentSel.id, JSON.parse(JSON.stringify(currentSel))]]);
            pushUndo();
            return;
          }
        }

        const hit = hitTestItem(wpt.x, wpt.y);
        if (hit) {
          if (e.shiftKey) {
            if (selectedIds.has(hit.id)) selectedIds.delete(hit.id);
            else selectedIds.add(hit.id);
          } else if (!selectedIds.has(hit.id)) {
            selectedIds = new Set([hit.id]);
          }
          dragMode = 'move';
          dragStartWorld = wpt;
          dragOrigMap = new Map();
          items.forEach(it => {
            if (selectedIds.has(it.id)) dragOrigMap.set(it.id, JSON.parse(JSON.stringify(it)));
          });
          pushUndo();
        } else {
          // Start Miro marquee box selection!
          if (!e.shiftKey) selectedIds.clear();
          dragMode = 'marquee';
          marqueeRect = { x0: wpt.x, y0: wpt.y, x1: wpt.x, y1: wpt.y };
        }
        draw();
        return;
      }

      if (toolState.tool === 'sticky') {
        e.preventDefault();
        pushUndo();
        const sticky = {
          id: uid(),
          type: 'sticky',
          x: round1(wpt.x - 90 / view.scale),
          y: round1(wpt.y - 75 / view.scale),
          w: round1(180 / view.scale),
          h: round1(150 / view.scale),
          stickyColor: toolState.stickyColor,
          text: ''
        };
        items.push(sticky);
        selectedIds = new Set([sticky.id]);
        isDown = false;
        onChange();
        draw();
        const scr = toScreen(sticky.x, sticky.y, rect.width, rect.height);
        openTextEditor(scr.x, scr.y, sticky.x, sticky.y, sticky, 'sticky');
        return;
      }

      if (toolState.tool === 'crop') {
        dragMode = 'crop';
        cropRect = { x0: sx, y0: sy, x1: sx, y1: sy };
        draw();
        return;
      }

      if (toolState.tool === 'eraser') {
        dragMode = 'erase';
        const hit = hitTestItem(wpt.x, wpt.y);
        if (hit) {
          pushUndo();
          items = items.filter(i => i.id !== hit.id);
          selectedIds.delete(hit.id);
          onChange();
          draw();
        }
        return;
      }

      dragMode = 'draw';
      if (toolState.tool === 'frame') {
        activeItem = {
          id: uid(),
          type: 'frame',
          x: wpt.x, y: wpt.y, w: 10, h: 10,
          title: 'Keret'
        };
      } else if (toolState.tool === 'pen' || toolState.tool === 'highlighter') {
        activeItem = {
          id: uid(),
          type: 'stroke',
          color: toolState.color,
          width: (toolState.tool === 'highlighter' ? toolState.width * 5 : toolState.width) / view.scale,
          alpha: toolState.tool === 'highlighter' ? 0.32 : 1,
          points: [wpt]
        };
      } else if (['line', 'arrow', 'rect', 'rrect', 'diamond', 'circle', 'triangle'].includes(toolState.tool)) {
        activeItem = {
          id: uid(),
          type: 'shape',
          shape: toolState.tool,
          color: toolState.color,
          width: toolState.width / view.scale,
          x0: wpt.x, y0: wpt.y, x1: wpt.x, y1: wpt.y
        };
      }
      draw();
    });

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wpt = toWorld(sx, sy, rect.width, rect.height);

      // Throttled remote cursor broadcast (20fps)
      const now = Date.now();
      if (now - lastCursorEmit > 50) {
        lastCursorEmit = now;
        onCursorMove(wpt.x, wpt.y);
      }

      if (isPanning) {
        view.x -= (e.clientX - panLastX) / view.scale;
        view.y -= (e.clientY - panLastY) / view.scale;
        panLastX = e.clientX;
        panLastY = e.clientY;
        draw();
        return;
      }

      if (!isDown) return;

      if (dragMode === 'crop' && cropRect) {
        cropRect.x1 = sx;
        cropRect.y1 = sy;
        draw();
        return;
      }

      if (dragMode === 'erase') {
        const hit = hitTestItem(wpt.x, wpt.y);
        if (hit) {
          pushUndo();
          items = items.filter(i => i.id !== hit.id);
          selectedIds.delete(hit.id);
          onChange();
          draw();
        }
        return;
      }

      if (dragMode === 'marquee' && marqueeRect) {
        marqueeRect.x1 = wpt.x;
        marqueeRect.y1 = wpt.y;
        const rx0 = Math.min(marqueeRect.x0, marqueeRect.x1);
        const ry0 = Math.min(marqueeRect.y0, marqueeRect.y1);
        const rx1 = Math.max(marqueeRect.x0, marqueeRect.x1);
        const ry1 = Math.max(marqueeRect.y0, marqueeRect.y1);
        const nextSel = new Set();
        items.forEach(it => {
          const b = getItemBounds(it);
          if (!b) return;
          const overlaps = b.x <= rx1 && (b.x + b.w) >= rx0 && b.y <= ry1 && (b.y + b.h) >= ry0;
          if (overlaps) nextSel.add(it.id);
        });
        selectedIds = nextSel;
        draw();
        return;
      }

      if (dragMode === 'move' && dragOrigMap.size > 0) {
        const dx = wpt.x - dragStartWorld.x;
        const dy = wpt.y - dragStartWorld.y;
        dragOrigMap.forEach((orig, id) => {
          const target = items.find(i => i.id === id);
          if (target) {
            Object.assign(target, JSON.parse(JSON.stringify(orig)));
            shiftItem(target, dx, dy);
          }
        });
        draw();
        return;
      }

      if (dragMode === 'resize' && dragOrigMap.size === 1) {
        const [id, orig] = Array.from(dragOrigMap.entries())[0];
        const target = items.find(i => i.id === id);
        if (target) {
          const dx = wpt.x - dragStartWorld.x;
          const dy = wpt.y - dragStartWorld.y;
          if (target.type === 'shape') {
            target.x1 = round1(orig.x1 + dx);
            target.y1 = round1(orig.y1 + dy);
          } else {
            target.w = round1(Math.max(60 / view.scale, orig.w + dx));
            target.h = round1(Math.max(50 / view.scale, orig.h + dy));
          }
          draw();
        }
        return;
      }

      if (dragMode === 'draw' && activeItem) {
        if (activeItem.type === 'stroke') {
          const last = activeItem.points[activeItem.points.length - 1];
          // Skip redundant micro-movements (< 2px) while drawing
          if (!last || Math.hypot(wpt.x - last.x, wpt.y - last.y) >= 2 / view.scale) {
            activeItem.points.push(wpt);
          }
        } else if (activeItem.type === 'shape') {
          activeItem.x1 = round1(wpt.x);
          activeItem.y1 = round1(wpt.y);
        } else if (activeItem.type === 'frame') {
          activeItem.w = round1(Math.max(80, wpt.x - activeItem.x));
          activeItem.h = round1(Math.max(60, wpt.y - activeItem.y));
        }
        draw();
      }
    });

    canvas.addEventListener('pointerup', () => {
      if (isPanning) { isPanning = false; return; }
      if (!isDown) return;
      isDown = false;

      if (dragMode === 'crop' && cropRect) {
        const finalRect = cropRect;
        cropRect = null;
        dragMode = null;
        draw();
        captureCropRegion(finalRect);
        return;
      }

      if (dragMode === 'marquee') {
        marqueeRect = null;
        dragMode = null;
        draw();
        return;
      }

      if (dragMode === 'move' || dragMode === 'resize') {
        dragMode = null;
        dragOrigMap.clear();
        onChange();
        draw();
        return;
      }

      if (dragMode === 'draw' && activeItem) {
        if (activeItem.type === 'stroke') {
          // Compress stroke with Ramer-Douglas-Peucker + flat 0.1-rounded array
          const simplified = simplifyRDP(activeItem.points, 1.3 / view.scale);
          activeItem.width = round1(activeItem.width);
          setStrokePoints(activeItem, simplified);
        }
        pushUndo();
        items.push(activeItem);
        selectedIds = new Set([activeItem.id]);
        activeItem = null;
        dragMode = null;
        onChange();
        draw();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = toWorld(sx, sy, rect.width, rect.height);

      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      view.scale = Math.min(Math.max(view.scale * factor, 0.2), 6);

      const after = toWorld(sx, sy, rect.width, rect.height);
      view.x += (before.x - after.x);
      view.y += (before.y - after.y);
      onZoomChange(Math.round(view.scale * 100));
      draw();
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.target.matches('input, textarea')) spacePressed = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') spacePressed = false;
    });
    window.addEventListener('blur', () => { spacePressed = false; });

    return {
      draw,
      undo,
      redo,
      deleteSelected,
      duplicateSelected,
      selectAll: () => {
        selectedIds = new Set(items.map(it => it.id));
        draw();
      },
      clearAll,
      addGraph,
      fitToContent,
      getData,
      setData,
      setRemoteCursors,
      setTool: (t) => {
        toolState.tool = t;
        canvas.style.cursor = t === 'select' ? 'default' : t === 'pan' ? 'grab' : t === 'text' ? 'text' : 'crosshair';
      },
      setColor: (c) => { toolState.color = c; },
      setStickyColor: (c) => { toolState.stickyColor = c; },
      setWidth: (w) => { toolState.width = Number(w) || 2.5; },
      setIncludeGridInCrop: (flag) => { toolState.includeGridInCrop = !!flag; },
      resetView: () => { view.x = 0; view.y = 0; view.scale = 1; onZoomChange(100); draw(); }
    };
  }

  return { createWhiteboard };
})();
