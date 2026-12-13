/**
 * MatLap Interactive 2D Function Grapher
 * HTML5 Canvas plotter with pan, zoom, multi-curve support, root markers, and hover crosshair.
 */
window.MatLapGrapher = (function () {
  'use strict';

  const CURVE_COLORS = ['#2563eb', '#dc2626', '#059669', '#9333ea', '#d97706'];

  function attachGraph(canvas, coordsEl, getExprs, getScope) {
    const state = {
      centerX: 0,
      centerY: 0,
      scale: 42, // pixels per unit
      dragging: false,
      lastX: 0,
      lastY: 0,
      hoverPx: null,
      hoverPy: null
    };

    function getThemeColors() {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      return {
        bg: isDark ? '#1b2029' : '#ffffff',
        grid: isDark ? '#262e3d' : '#eef1f6',
        axis: isDark ? '#5a667d' : '#94a3b8',
        label: isDark ? '#8b98b0' : '#64748b',
        crosshair: isDark ? 'rgba(148,163,184,0.4)' : 'rgba(71,85,105,0.35)'
      };
    }

    function compileCurves() {
      const raw = (getExprs() || '').trim();
      if (!raw) return [];
      const parts = raw.split(';').map(s => s.trim()).filter(Boolean);
      const scope = getScope() || { vars: {}, funcs: {} };
      const curves = [];

      parts.forEach((exprStr, idx) => {
        // Strip leading "y =" or "f(x) =" if user typed it
        const cleaned = exprStr.replace(/^[a-zA-Z]\s*(\(\s*x\s*\))?\s*=\s*/, '');
        try {
          const ast = window.MatLapEngine.parse(cleaned);
          if (!ast) return;
          curves.push({
            label: exprStr,
            color: CURVE_COLORS[idx % CURVE_COLORS.length],
            evalY: (x) => {
              const s = { vars: Object.assign({}, scope.vars, { x }), funcs: scope.funcs };
              return window.MatLapEngine.evaluateAST(ast, s);
            }
          });
        } catch (_) { /* ignore incomplete expression while typing */ }
      });
      return curves;
    }

    function niceStep(scale) {
      const targetPx = 65;
      const rawStep = targetPx / scale;
      const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const norm = rawStep / mag;
      if (norm < 1.5) return 1 * mag;
      if (norm < 3.5) return 2 * mag;
      if (norm < 7.5) return 5 * mag;
      return 10 * mag;
    }

    function draw() {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const colors = getThemeColors();

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, w, h);

      const toPxX = (x) => w / 2 + (x - state.centerX) * state.scale;
      const toPxY = (y) => h / 2 - (y - state.centerY) * state.scale;
      const toMathX = (px) => state.centerX + (px - w / 2) / state.scale;
      const toMathY = (py) => state.centerY - (py - h / 2) / state.scale;

      // Grid
      const step = niceStep(state.scale);
      const minX = toMathX(0);
      const maxX = toMathX(w);
      const minY = toMathY(h);
      const maxY = toMathY(0);

      ctx.lineWidth = 1;
      ctx.strokeStyle = colors.grid;
      ctx.beginPath();
      for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
        const px = Math.round(toPxX(x)) + 0.5;
        ctx.moveTo(px, 0); ctx.lineTo(px, h);
      }
      for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
        const py = Math.round(toPxY(y)) + 0.5;
        ctx.moveTo(0, py); ctx.lineTo(w, py);
      }
      ctx.stroke();

      // Axes
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = colors.axis;
      const ox = toPxX(0);
      const oy = toPxY(0);
      ctx.beginPath();
      if (ox >= 0 && ox <= w) { ctx.moveTo(ox, 0); ctx.lineTo(ox, h); }
      if (oy >= 0 && oy <= h) { ctx.moveTo(0, oy); ctx.lineTo(w, oy); }
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = colors.label;
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
        if (Math.abs(x) < step * 0.01) continue;
        const px = toPxX(x);
        const ly = Math.min(Math.max(oy + 4, 4), h - 16);
        ctx.fillText(window.MatLapEngine.formatPlainNumber(x), px, ly);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
        if (Math.abs(y) < step * 0.01) continue;
        const py = toPxY(y);
        const lx = Math.min(Math.max(ox - 5, 28), w - 4);
        ctx.fillText(window.MatLapEngine.formatPlainNumber(y), lx, py);
      }

      // Plot curves
      const curves = compileCurves();
      curves.forEach((curve) => {
        ctx.strokeStyle = curve.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let penDown = false;
        let prevY = null;
        let prevPy = null;
        const roots = [];

        for (let px = 0; px <= w; px += 1.5) {
          const x = toMathX(px);
          let y;
          try { y = curve.evalY(x); } catch (_) { y = NaN; }

          if (!Number.isFinite(y)) {
            penDown = false;
            prevY = null;
            continue;
          }

          // Detect approximate root crossing
          if (prevY !== null && prevY * y <= 0 && Math.abs(y - prevY) < 50) {
            const frac = Math.abs(prevY) / (Math.abs(prevY) + Math.abs(y) + 1e-12);
            const rootX = toMathX(px - 1.5 + 1.5 * frac);
            roots.push(rootX);
          }

          const py = toPxY(y);
          // Avoid vertical asymptote lines
          if (penDown && prevPy !== null && Math.abs(py - prevPy) > h * 0.8) {
            penDown = false;
          }

          if (!penDown) {
            ctx.moveTo(px, py);
            penDown = true;
          } else {
            ctx.lineTo(px, py);
          }
          prevY = y;
          prevPy = py;
        }
        ctx.stroke();

        // Draw small root dots on x-axis
        if (oy >= 0 && oy <= h) {
          ctx.fillStyle = curve.color;
          roots.slice(0, 10).forEach((rx) => {
            ctx.beginPath();
            ctx.arc(toPxX(rx), oy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      });

      // Hover crosshair
      if (state.hoverPx !== null && state.hoverPy !== null) {
        const mx = toMathX(state.hoverPx);
        ctx.strokeStyle = colors.crosshair;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(state.hoverPx, 0); ctx.lineTo(state.hoverPx, h);
        ctx.stroke();
        ctx.setLineDash([]);

        if (curves.length > 0) {
          let y0 = NaN;
          try { y0 = curves[0].evalY(mx); } catch (_) {}
          if (Number.isFinite(y0)) {
            const py = toPxY(y0);
            if (py >= 0 && py <= h) {
              ctx.fillStyle = curves[0].color;
              ctx.beginPath();
              ctx.arc(state.hoverPx, py, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
            coordsEl.textContent = `x = ${mx.toFixed(2)},  y = ${y0.toFixed(2)}`;
          } else {
            coordsEl.textContent = `x = ${mx.toFixed(2)}`;
          }
        } else {
          const my = toMathY(state.hoverPy);
          coordsEl.textContent = `(${mx.toFixed(2)}, ${my.toFixed(2)})`;
        }
      }
    }

    // Mouse interactions
    canvas.addEventListener('mousedown', (e) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
    });

    window.addEventListener('mouseup', () => { state.dragging = false; });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      state.hoverPx = e.clientX - rect.left;
      state.hoverPy = e.clientY - rect.top;
      if (state.dragging) {
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.centerX -= dx / state.scale;
        state.centerY += dy / state.scale;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
      }
      draw();
    });

    canvas.addEventListener('mouseleave', () => {
      state.hoverPx = null;
      state.hoverPy = null;
      coordsEl.textContent = 'Görgetés: zoom · Húzás: mozgatás';
      draw();
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      state.scale = Math.min(Math.max(state.scale * factor, 4), 400);
      draw();
    }, { passive: false });

    return {
      draw,
      zoomIn: () => { state.scale = Math.min(state.scale * 1.25, 400); draw(); },
      zoomOut: () => { state.scale = Math.max(state.scale / 1.25, 4); draw(); },
      reset: () => { state.centerX = 0; state.centerY = 0; state.scale = 42; draw(); }
    };
  }

  return { attachGraph };
})();
