/**
 * MatLap 2D Math Typography Renderer & LaTeX Exporter
 * Converts Math AST into stacked fractions, radicals, exponents, subscripts,
 * integrals, sums, and Greek symbols — plus LaTeX output.
 */
window.MatLapRenderer = (function () {
  'use strict';

  const GREEK_MAP = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ',
    nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ',
    tau: 'τ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ',
    Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    inf: '∞'
  };

  const OP_DISPLAY = {
    '+': '+',
    '-': '−',
    '*': '·',
    '+-': '±',
    '=': '=',
    '<': '<',
    '>': '>',
    '<=': '≤',
    '>=': '≥',
    '!=': '≠'
  };

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatVarHtml(name) {
    if (name.includes('_')) {
      const [base, ...rest] = name.split('_');
      const sub = rest.join('_');
      const bSym = GREEK_MAP[base] || esc(base);
      const cls = GREEK_MAP[base] ? '' : 'm-var';
      return `<span class="m-atom"><span class="${cls}">${bSym}</span><sub class="m-sub">${esc(sub)}</sub></span>`;
    }
    if (GREEK_MAP[name]) {
      return `<span>${GREEK_MAP[name]}</span>`;
    }
    if (name === 'e' || name === 'i') {
      return `<span class="m-var">${esc(name)}</span>`;
    }
    return `<span class="m-var">${esc(name)}</span>`;
  }

  function stripOuterGroup(node) {
    return node && node.type === 'group' ? node.expr : node;
  }

  function renderNodeHtml(node, parentPrec = 0) {
    if (!node) return '';
    const prec = { '+': 1, '-': 1, '+-': 1, '*': 2, '/': 2, '^': 3 };

    switch (node.type) {
      case 'num':
        return `<span>${esc(node.raw !== undefined ? node.raw : String(node.value))}</span>`;

      case 'var':
        return formatVarHtml(node.name);

      case 'group':
        return `<span class="m-paren">(</span>${renderNodeHtml(node.expr, 0)}<span class="m-paren">)</span>`;

      case 'matrix': {
        const cols = node.rows[0] ? node.rows[0].length : 1;
        const cells = node.rows.map(row =>
          row.map(cell => `<span class="m-mat-cell">${renderNodeHtml(cell, 0)}</span>`).join('')
        ).join('');
        return `<span class="m-mat"><span class="m-mat-grid" style="grid-template-columns:repeat(${cols},auto)">${cells}</span></span>`;
      }

      case 'unary': {
        const inner = renderNodeHtml(node.arg, 2.5);
        return `<span>−</span>${inner}`;
      }

      case 'rel': {
        const sym = OP_DISPLAY[node.op] || esc(node.op);
        return `${renderNodeHtml(node.left, 0)}<span class="m-op">${sym}</span>${renderNodeHtml(node.right, 0)}`;
      }

      case 'rel_chain': {
        let html = renderNodeHtml(node.parts[0], 0);
        for (let i = 0; i < node.ops.length; i++) {
          const sym = OP_DISPLAY[node.ops[i]] || esc(node.ops[i]);
          html += `<span class="m-op">${sym}</span>${renderNodeHtml(node.parts[i + 1], 0)}`;
        }
        return html;
      }

      case 'stmt_list': {
        const sepHtml = `<span class="m-op">${esc(node.sep)}</span><span style="display:inline-block;width:0.45em"></span>`;
        return node.items.map(item => renderNodeHtml(item, 0)).join(sepHtml);
      }

      case 'bin': {
        // Stacked fraction
        if (node.op === '/') {
          const num = renderNodeHtml(stripOuterGroup(node.left), 0);
          const den = renderNodeHtml(stripOuterGroup(node.right), 0);
          return `<span class="m-frac"><span class="m-frac-num">${num}</span><span class="m-frac-den">${den}</span></span>`;
        }

        // Exponent / superscript
        if (node.op === '^') {
          const base = renderNodeHtml(node.left, 3.5);
          const exp = renderNodeHtml(stripOuterGroup(node.right), 0);
          return `<span class="m-atom">${base}<sup class="m-sup">${exp}</sup></span>`;
        }

        const p = prec[node.op] || 0;
        const leftHtml = renderNodeHtml(node.left, p);
        const rightHtml = renderNodeHtml(node.right, p + 0.1);

        let body;
        if (node.op === '*' && node.implicit) {
          // Omit dot for clean implicit multiplication like 2x, 3(x+1)
          const needSpace = node.left.type === 'var' && node.right.type === 'var';
          body = `${leftHtml}${needSpace ? ' ' : ''}${rightHtml}`;
        } else {
          const sym = OP_DISPLAY[node.op] || esc(node.op);
          body = `${leftHtml}<span class="m-op">${sym}</span>${rightHtml}`;
        }

        return p < parentPrec
          ? `<span class="m-paren">(</span>${body}<span class="m-paren">)</span>`
          : body;
      }

      case 'call': {
        if (node.isFactorial) {
          return `${renderNodeHtml(node.args[0], 4)}<span>!</span>`;
        }
        if (node.isTransposePower) {
          return `<span class="m-atom">${renderNodeHtml(node.args[0], 3.5)}<sup class="m-sup">T</sup></span>`;
        }
        if (node.name === 'sqrt' && node.args.length === 1) {
          const svg = `<svg class="m-sqrt-svg" viewBox="0 0 14 24" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 14 L 4 12.5 L 7.5 22 L 13 1.2 L 14 1.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          return `<span class="m-sqrt">${svg}<span class="m-sqrt-body">${renderNodeHtml(stripOuterGroup(node.args[0]), 0)}</span></span>`;
        }
        if (node.name === 'cbrt' && node.args.length === 1) {
          const svg = `<svg class="m-sqrt-svg" viewBox="0 0 14 24" preserveAspectRatio="none" aria-hidden="true"><path d="M 1 14 L 4 12.5 L 7.5 22 L 13 1.2 L 14 1.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          return `<span class="m-sqrt"><span class="m-sqrt-index">3</span>${svg}<span class="m-sqrt-body">${renderNodeHtml(stripOuterGroup(node.args[0]), 0)}</span></span>`;
        }
        if (node.name === 'abs' && node.args.length === 1) {
          return `<span class="m-paren">|</span>${renderNodeHtml(stripOuterGroup(node.args[0]), 0)}<span class="m-paren">|</span>`;
        }
        if (node.name === 'diff' && node.args.length >= 1) {
          const v = node.args[1] && node.args[1].type === 'var' ? node.args[1].name : 'x';
          const frac = `<span class="m-frac"><span class="m-frac-num">d</span><span class="m-frac-den">d<span class="m-var">${esc(v)}</span></span></span>`;
          return `${frac}<span class="m-paren">(</span>${renderNodeHtml(node.args[0], 0)}<span class="m-paren">)</span>`;
        }
        if (node.name === 'int' && node.args.length >= 3) {
          let expr, v = 'x', a, b;
          if (node.args.length === 3) [expr, a, b] = node.args;
          else { [expr, , a, b] = node.args; v = node.args[1].name || 'x'; }
          return `<span class="m-bigop">∫</span><span class="m-sub">${renderNodeHtml(a, 0)}</span><span class="m-sup">${renderNodeHtml(b, 0)}</span> ${renderNodeHtml(expr, 0)} d<span class="m-var">${esc(v)}</span>`;
        }
        if (node.name === 'sum' && node.args.length >= 3) {
          let expr, v = 'k', a, b;
          if (node.args.length === 3) [expr, a, b] = node.args;
          else { [expr, , a, b] = node.args; v = node.args[1].name || 'k'; }
          return `<span class="m-bigop">∑</span><span class="m-sub"><span class="m-var">${esc(v)}</span>=${renderNodeHtml(a, 0)}</span><span class="m-sup">${renderNodeHtml(b, 0)}</span> ${renderNodeHtml(expr, 0)}`;
        }
        const argsHtml = node.args.map(a => renderNodeHtml(a, 0)).join('<span class="m-op">,</span>');
        return `<span class="m-fn">${esc(node.name)}</span><span class="m-paren">(</span>${argsHtml}<span class="m-paren">)</span>`;
      }

      default:
        return '';
    }
  }

  function renderMathHtml(raw) {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    try {
      const ast = window.MatLapEngine.parse(trimmed);
      if (!ast) return '';
      return renderNodeHtml(ast, 0);
    } catch (_) {
      // Mid-typing graceful prettified fallback
      const pretty = esc(trimmed)
        .replace(/\bpi\b/g, 'π')
        .replace(/\binf\b/g, '∞')
        .replace(/<=/g, '≤')
        .replace(/>=/g, '≥')
        .replace(/!=/g, '≠')
        .replace(/\+-/g, '±')
        .replace(/\*/g, '·');
      return `<span>${pretty}</span>`;
    }
  }

  // ===== LaTeX Exporter =====
  function nodeToLatex(node) {
    if (!node) return '';
    switch (node.type) {
      case 'num': return node.raw !== undefined ? node.raw : String(node.value);
      case 'var': {
        if (GREEK_MAP[node.name]) return `\\${node.name}`;
        return node.name;
      }
      case 'group': return `\\left(${nodeToLatex(node.expr)}\\right)`;
      case 'matrix': {
        const body = node.rows.map(r => r.map(nodeToLatex).join(' & ')).join(' \\\\ ');
        return `\\begin{bmatrix} ${body} \\end{bmatrix}`;
      }
      case 'unary': return `-${nodeToLatex(node.arg)}`;
      case 'rel': {
        const map = { '<=': '\\le', '>=': '\\ge', '!=': '\\ne' };
        return `${nodeToLatex(node.left)} ${map[node.op] || node.op} ${nodeToLatex(node.right)}`;
      }
      case 'rel_chain': {
        const map = { '<=': '\\le', '>=': '\\ge', '!=': '\\ne' };
        let out = nodeToLatex(node.parts[0]);
        for (let i = 0; i < node.ops.length; i++) {
          out += ` ${map[node.ops[i]] || node.ops[i]} ${nodeToLatex(node.parts[i + 1])}`;
        }
        return out;
      }
      case 'stmt_list':
        return node.items.map(nodeToLatex).join(`${node.sep} \\quad `);
      case 'bin': {
        if (node.op === '/') return `\\frac{${nodeToLatex(stripOuterGroup(node.left))}}{${nodeToLatex(stripOuterGroup(node.right))}}`;
        if (node.op === '^') return `${nodeToLatex(node.left)}^{${nodeToLatex(stripOuterGroup(node.right))}}`;
        if (node.op === '*') return node.implicit ? `${nodeToLatex(node.left)}${nodeToLatex(node.right)}` : `${nodeToLatex(node.left)} \\cdot ${nodeToLatex(node.right)}`;
        if (node.op === '+-') return `${nodeToLatex(node.left)} \\pm ${nodeToLatex(node.right)}`;
        return `${nodeToLatex(node.left)} ${node.op} ${nodeToLatex(node.right)}`;
      }
      case 'call': {
        if (node.isFactorial) return `${nodeToLatex(node.args[0])}!`;
        if (node.name === 'sqrt') return `\\sqrt{${nodeToLatex(stripOuterGroup(node.args[0]))}}`;
        if (node.name === 'abs') return `\\left|${nodeToLatex(stripOuterGroup(node.args[0]))}\\right|`;
        if (node.name === 'diff') {
          const v = node.args[1] && node.args[1].type === 'var' ? node.args[1].name : 'x';
          return `\\frac{d}{d${v}}\\left(${nodeToLatex(node.args[0])}\\right)`;
        }
        if (node.name === 'int' && node.args.length >= 3) {
          const [expr, a, b] = node.args.length === 3 ? node.args : [node.args[0], node.args[2], node.args[3]];
          return `\\int_{${nodeToLatex(a)}}^{${nodeToLatex(b)}} ${nodeToLatex(expr)} \\, dx`;
        }
        return `\\operatorname{${node.name}}\\left(${node.args.map(nodeToLatex).join(', ')}\\right)`;
      }
      default: return '';
    }
  }

  function toLatex(raw) {
    try {
      const ast = window.MatLapEngine.parse(raw);
      return ast ? nodeToLatex(ast) : raw;
    } catch (_) {
      return raw;
    }
  }

  function renderMatrixValueHtml(mat) {
    if (!mat || !mat.data) return '';
    const cols = mat.cols || 1;
    const cells = mat.data.map(row =>
      row.map(v => `<span class="m-mat-cell">${esc(window.MatLapEngine.formatMatrixCell(v))}</span>`).join('')
    ).join('');
    return `<span class="m-mat m-mat-res"><span class="m-mat-grid" style="grid-template-columns:repeat(${cols},auto)">${cells}</span></span>`;
  }

  return {
    renderMathHtml,
    renderMatrixValueHtml,
    toLatex
  };
})();
