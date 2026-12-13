/**
 * MatLap Math Engine
 * Zero-dependency parser, AST evaluator, exact rational approximator,
 * linear/quadratic/numeric equation solver, symbolic differentiator,
 * definite integrator, and step-by-step algebraic equivalence checker.
 */
window.MatLapEngine = (function () {
  'use strict';

  const BUILTIN_CONSTANTS = {
    pi: Math.PI,
    'π': Math.PI,
    e: Math.E,
    tau: Math.PI * 2,
    phi: (1 + Math.sqrt(5)) / 2,
    inf: Infinity,
    '∞': Infinity
  };

  function factorial(n) {
    if (n < 0 || !Number.isFinite(n)) return NaN;
    if (Math.abs(n - Math.round(n)) > 1e-9) return NaN;
    n = Math.round(n);
    if (n > 170) return Infinity;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { const t = b; b = a % b; a = t; }
    return a;
  }

  const BUILTIN_FUNCS = {
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    tg: (x) => Math.tan(x),
    cot: (x) => 1 / Math.tan(x),
    ctg: (x) => 1 / Math.tan(x),
    asin: (x) => Math.asin(x),
    acos: (x) => Math.acos(x),
    atan: (x) => Math.atan(x),
    sinh: (x) => Math.sinh(x),
    cosh: (x) => Math.cosh(x),
    tanh: (x) => Math.tanh(x),
    sqrt: (x) => Math.sqrt(x),
    cbrt: (x) => Math.cbrt(x),
    abs: (x) => Math.abs(x),
    ln: (x) => Math.log(x),
    log: (x, base) => base === undefined ? Math.log10(x) : Math.log(x) / Math.log(base),
    log10: (x) => Math.log10(x),
    log2: (x) => Math.log2(x),
    exp: (x) => Math.exp(x),
    floor: (x) => Math.floor(x),
    ceil: (x) => Math.ceil(x),
    round: (x) => Math.round(x),
    sign: (x) => Math.sign(x),
    min: (...a) => Math.min(...a),
    max: (...a) => Math.max(...a),
    gcd: (a, b) => gcd(a, b),
    lcm: (a, b) => Math.abs(Math.round(a * b)) / (gcd(a, b) || 1),
    fact: (n) => factorial(n),
    nCr: (n, r) => factorial(n) / (factorial(r) * factorial(n - r)),
    nPr: (n, r) => factorial(n) / factorial(n - r),
    deg: (x) => x * 180 / Math.PI,
    rad: (x) => x * Math.PI / 180
  };

  const SPECIAL_FUNCS = new Set([
    'diff', 'int', 'sum', 'solve', 'simplify',
    'det', 'inv', 'transpose', 'T', 'tr', 'rref', 'rank',
    'eye', 'I', 'zeros', 'ones', 'dot', 'cross', 'norm'
  ]);

  // ===== Matrix Operations =====
  function isMatrix(v) {
    return !!(v && typeof v === 'object' && v.__mat === true);
  }

  function makeMatrix(data) {
    if (!Array.isArray(data) || data.length === 0 || !Array.isArray(data[0]) || data[0].length === 0) {
      throw new Error('Üres mátrix');
    }
    const cols = data[0].length;
    for (let r = 0; r < data.length; r++) {
      if (data[r].length !== cols) throw new Error('A mátrix sorainak hossza nem egyezik');
    }
    return { __mat: true, rows: data.length, cols, data };
  }

  function matClone(m) {
    return makeMatrix(m.data.map(row => row.slice()));
  }

  function matAdd(a, b, sign = 1) {
    if (a.rows !== b.rows || a.cols !== b.cols) {
      throw new Error(`Mátrix méret hiba (${a.rows}×${a.cols} és ${b.rows}×${b.cols})`);
    }
    return makeMatrix(a.data.map((row, r) => row.map((v, c) => v + sign * b.data[r][c])));
  }

  function matScale(m, s) {
    return makeMatrix(m.data.map(row => row.map(v => v * s)));
  }

  function matMul(a, b) {
    if (a.cols !== b.rows) {
      throw new Error(`Nem szorozható össze: ${a.rows}×${a.cols} és ${b.rows}×${b.cols}`);
    }
    const out = [];
    for (let r = 0; r < a.rows; r++) {
      const row = [];
      for (let c = 0; c < b.cols; c++) {
        let sum = 0;
        for (let k = 0; k < a.cols; k++) sum += a.data[r][k] * b.data[k][c];
        row.push(Math.abs(sum) < 1e-12 ? 0 : sum);
      }
      out.push(row);
    }
    return makeMatrix(out);
  }

  function matTranspose(m) {
    const out = [];
    for (let c = 0; c < m.cols; c++) {
      const row = [];
      for (let r = 0; r < m.rows; r++) row.push(m.data[r][c]);
      out.push(row);
    }
    return makeMatrix(out);
  }

  function matEye(n) {
    n = Math.round(n);
    if (n < 1 || n > 12) throw new Error('Egységmátrix mérete 1 és 12 között lehet');
    const out = [];
    for (let r = 0; r < n; r++) {
      const row = new Array(n).fill(0);
      row[r] = 1;
      out.push(row);
    }
    return makeMatrix(out);
  }

  function matFill(rows, cols, val) {
    rows = Math.round(rows);
    cols = Math.round(cols === undefined ? rows : cols);
    if (rows < 1 || cols < 1 || rows > 12 || cols > 12) throw new Error('Mátrix méret 1 és 12 között lehet');
    return makeMatrix(Array.from({ length: rows }, () => new Array(cols).fill(val)));
  }

  function matTrace(m) {
    if (m.rows !== m.cols) throw new Error('A nyom (tr) csak négyzetes mátrixra értelmezett');
    let sum = 0;
    for (let i = 0; i < m.rows; i++) sum += m.data[i][i];
    return sum;
  }

  function matDet(m) {
    if (m.rows !== m.cols) throw new Error('A determináns csak négyzetes mátrixra értelmezett');
    const n = m.rows;
    const a = m.data.map(r => r.slice());
    let det = 1;
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let r = i + 1; r < n; r++) {
        if (Math.abs(a[r][i]) > Math.abs(a[pivot][i])) pivot = r;
      }
      if (Math.abs(a[pivot][i]) < 1e-12) return 0;
      if (pivot !== i) {
        const tmp = a[i]; a[i] = a[pivot]; a[pivot] = tmp;
        det = -det;
      }
      det *= a[i][i];
      for (let r = i + 1; r < n; r++) {
        const factor = a[r][i] / a[i][i];
        for (let c = i; c < n; c++) a[r][c] -= factor * a[i][c];
      }
    }
    return Math.abs(det) < 1e-12 ? 0 : det;
  }

  function matRref(m) {
    const a = m.data.map(r => r.slice());
    const rows = m.rows, cols = m.cols;
    let lead = 0;
    for (let r = 0; r < rows; r++) {
      if (lead >= cols) break;
      let i = r;
      while (i < rows && Math.abs(a[i][lead]) < 1e-11) i++;
      if (i === rows) {
        lead++;
        r--;
        continue;
      }
      if (i !== r) { const tmp = a[r]; a[r] = a[i]; a[i] = tmp; }
      const pv = a[r][lead];
      for (let c = 0; c < cols; c++) a[r][c] /= pv;
      for (let k = 0; k < rows; k++) {
        if (k !== r) {
          const f = a[k][lead];
          for (let c = 0; c < cols; c++) a[k][c] -= f * a[r][c];
        }
      }
      lead++;
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.abs(a[r][c]) < 1e-11) a[r][c] = 0;
      }
    }
    return makeMatrix(a);
  }

  function matRank(m) {
    const r = matRref(m);
    let rank = 0;
    for (let i = 0; i < r.rows; i++) {
      if (r.data[i].some(v => Math.abs(v) > 1e-9)) rank++;
    }
    return rank;
  }

  function matInv(m) {
    if (m.rows !== m.cols) throw new Error('Inverz csak négyzetes mátrixra létezik');
    const n = m.rows;
    const aug = m.data.map((row, r) => {
      const id = new Array(n).fill(0);
      id[r] = 1;
      return row.concat(id);
    });
    const red = matRref(makeMatrix(aug));
    // Verify left half is identity
    for (let i = 0; i < n; i++) {
      if (Math.abs(red.data[i][i] - 1) > 1e-8) {
        throw new Error('A mátrix szinguláris (det = 0), nincs inverze');
      }
    }
    return makeMatrix(red.data.map(row => row.slice(n)));
  }

  function matPow(m, exp) {
    if (m.rows !== m.cols) throw new Error('Hatványozás csak négyzetes mátrixra értelmezett');
    if (!Number.isInteger(exp)) throw new Error('Mátrix kitevője egész szám kell legyen');
    if (exp === 0) return matEye(m.rows);
    let base = exp < 0 ? matInv(m) : matClone(m);
    let k = Math.abs(exp);
    let res = matEye(m.rows);
    while (k > 0) {
      if (k & 1) res = matMul(res, base);
      k >>= 1;
      if (k > 0) base = matMul(base, base);
    }
    return res;
  }

  function matFlatten(m) {
    return m.data.reduce((acc, r) => acc.concat(r), []);
  }

  function matEqual(a, b) {
    if (a.rows !== b.rows || a.cols !== b.cols) return false;
    for (let r = 0; r < a.rows; r++) {
      for (let c = 0; c < a.cols; c++) {
        if (Math.abs(a.data[r][c] - b.data[r][c]) > 1e-7) return false;
      }
    }
    return true;
  }

  function formatMatrixCell(v) {
    if (!Number.isFinite(v)) return String(v);
    if (Math.abs(v) < 1e-11) return '0';
    if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    const frac = toFraction(v, 100);
    if (frac && frac.den > 1) return `${frac.num}/${frac.den}`;
    return String(parseFloat(v.toFixed(4)));
  }

  function formatMatrixPlain(m) {
    return '[' + m.data.map(r => '[' + r.map(formatMatrixCell).join(', ') + ']').join(', ') + ']';
  }

  // ===== Tokenizer =====
  function normalizeInput(str) {
    return str
      .replace(/−|–|—/g, '-')
      .replace(/×|·/g, '*')
      .replace(/÷/g, '/')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/√/g, 'sqrt')
      .replace(/≤/g, '<=')
      .replace(/≥/g, '>=')
      .replace(/≠/g, '!=')
      .replace(/⇒|=>/g, '')
      .trim();
  }

  function tokenize(raw) {
    const str = normalizeInput(raw);
    const tokens = [];
    let i = 0;

    while (i < str.length) {
      const ch = str[i];
      if (/\s/.test(ch)) { i++; continue; }

      // Number
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(str[i + 1] || ''))) {
        let num = '';
        let hasDot = false;
        while (i < str.length && (/[0-9]/.test(str[i]) || (!hasDot && str[i] === '.'))) {
          if (str[i] === '.') hasDot = true;
          num += str[i++];
        }
        tokens.push({ type: 'num', value: parseFloat(num), raw: num });
        continue;
      }

      // Identifier (letters, greek, underscore + digits like x_1)
      if (/[a-zA-Zα-ωΑ-Ωπ∞]/.test(ch)) {
        let id = '';
        while (i < str.length && /[a-zA-Z0-9_α-ωΑ-Ωπ∞]/.test(str[i])) {
          id += str[i++];
        }
        tokens.push({ type: 'id', value: id });
        continue;
      }

      // Two-char operators
      const two = str.slice(i, i + 2);
      if (two === '<=' || two === '>=' || two === '!=' || two === '+-') {
        tokens.push({ type: 'op', value: two });
        i += 2;
        continue;
      }

      // Single-char operators & delimiters
      if ('+-*/^=!<>(),|[];'.includes(ch)) {
        const isDelim = '(),[];'.includes(ch);
        tokens.push({ type: isDelim ? ch : 'op', value: ch });
        i++;
        continue;
      }

      throw new Error(`Ismeretlen karakter: "${ch}"`);
    }

    // Insert implicit multiplication tokens:
    // 2x -> 2*x, 2(x+1) -> 2*(x+1), (x+1)(x-1) -> (x+1)*(x-1), x(x+1) if x is not a function
    const out = [];
    for (let j = 0; j < tokens.length; j++) {
      const prev = out[out.length - 1];
      const curr = tokens[j];
      if (prev && needsImplicitMul(prev, curr, tokens[j + 1])) {
        out.push({ type: 'op', value: '*', implicit: true });
      }
      out.push(curr);
    }
    return out;
  }

  function isKnownFuncName(name) {
    return Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, name) || SPECIAL_FUNCS.has(name);
  }

  function needsImplicitMul(prev, curr) {
    const prevIsVal = prev.type === 'num' || prev.type === ')' || prev.type === ']' || (prev.type === 'op' && prev.value === '!');
    const currIsStart = curr.type === 'id' || curr.type === '(' || curr.type === '[' || curr.type === 'num';

    if (prevIsVal && currIsStart) {
      if (prev.type === 'num' && curr.type === 'num') return false;
      return true;
    }
    if (prev.type === 'id' && curr.type === 'id') {
      return !isKnownFuncName(prev.value);
    }
    if (prev.type === 'id' && curr.type === 'num') {
      return true;
    }
    return false;
  }

  // ===== Parser =====
  function parse(raw) {
    // Support d/dx(expr) shorthand -> diff(expr, x)
    const preprocessed = raw.replace(/\bd\s*\/\s*d([a-zA-Z])\s*\(/g, 'diff_shorthand_$1(');
    const tokens = tokenize(preprocessed);
    let pos = 0;

    function peek() { return tokens[pos]; }
    function consume() { return tokens[pos++]; }

    function parseStatementList() {
      const first = parseRelation();
      const t = peek();
      if (!t) return first;
      const isSemi = t.type === ';';
      const isCommaAfterRel = t.type === ',' && (first.type === 'rel' || first.type === 'rel_chain');
      if (isSemi || isCommaAfterRel) {
        const sep = t.type;
        const items = [first];
        while (peek() && peek().type === sep) {
          consume();
          if (!peek()) break;
          items.push(parseRelation());
        }
        if (items.length === 1) return items[0];
        return { type: 'stmt_list', sep, items };
      }
      return first;
    }

    function parseRelation() {
      const first = parseAddSub();
      const t = peek();
      if (t && t.type === 'op' && ['=', '<', '>', '<=', '>=', '!='].includes(t.value)) {
        const ops = [];
        const parts = [first];
        while (peek() && peek().type === 'op' && ['=', '<', '>', '<=', '>=', '!='].includes(peek().value)) {
          ops.push(consume().value);
          parts.push(parseAddSub());
        }
        if (ops.length === 1) {
          return { type: 'rel', op: ops[0], left: parts[0], right: parts[1] };
        }
        return { type: 'rel_chain', ops, parts };
      }
      return first;
    }

    function parseAddSub() {
      let node = parseMulDiv();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-' || peek().value === '+-')) {
        const op = consume().value;
        const right = parseMulDiv();
        node = { type: 'bin', op, left: node, right };
      }
      return node;
    }

    function parseMulDiv() {
      let node = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const tok = consume();
        const right = parseUnary();
        node = { type: 'bin', op: tok.value, left: node, right, implicit: !!tok.implicit };
      }
      return node;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const arg = parseUnary();
        if (op === '+') return arg;
        return { type: 'unary', op: '-', arg };
      }
      return parsePower();
    }

    function parsePower() {
      let base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        // Support A^T for matrix transpose
        if (peek() && peek().type === 'id' && peek().value === 'T') {
          consume();
          return { type: 'call', name: 'transpose', args: [base], isTransposePower: true };
        }
        const exp = parseUnary(); // right-associative, allows x^-2
        return { type: 'bin', op: '^', left: base, right: exp };
      }
      return base;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek() && peek().type === 'op' && peek().value === '!') {
        consume();
        node = { type: 'call', name: 'fact', args: [node], isFactorial: true };
      }
      return node;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Váratlan kifejezés vége');

      if (t.type === 'num') {
        consume();
        return { type: 'num', value: t.value, raw: t.raw };
      }

      if (t.type === 'id') {
        consume();
        if (peek() && peek().type === '(') {
          consume(); // '('
          const args = [];
          if (peek() && peek().type !== ')') {
            args.push(parseRelation());
            while (peek() && peek().type === ',') {
              consume();
              args.push(parseRelation());
            }
          }
          if (!peek() || peek().type !== ')') throw new Error('Hiányzó zárójel: )');
          consume(); // ')'
          // Handle d/dx(...) shorthand
          const dm = t.value.match(/^diff_shorthand_([a-zA-Z])$/);
          if (dm) {
            return { type: 'call', name: 'diff', args: [args[0], { type: 'var', name: dm[1] }] };
          }
          return { type: 'call', name: t.value, args };
        }
        return { type: 'var', name: t.value };
      }

      if (t.type === '(') {
        consume();
        const expr = parseRelation();
        if (!peek() || peek().type !== ')') throw new Error('Hiányzó zárójel: )');
        consume();
        return { type: 'group', expr };
      }

      if (t.type === '[') {
        consume(); // '['
        const rows = [];
        if (peek() && peek().type === '[') {
          // Nested form: [[1, 2], [3, 4]]
          while (peek() && peek().type === '[') {
            consume(); // inner '['
            const row = [];
            if (peek() && peek().type !== ']') {
              row.push(parseAddSub());
              while (peek() && peek().type === ',') {
                consume();
                row.push(parseAddSub());
              }
            }
            if (!peek() || peek().type !== ']') throw new Error('Hiányzó szögletes zárójel: ]');
            consume(); // inner ']'
            rows.push(row);
            if (peek() && (peek().type === ',' || peek().type === ';')) consume();
          }
        } else {
          // Semicolon form: [1, 2; 3, 4] or row vector [1, 2, 3]
          let currentRow = [];
          if (peek() && peek().type !== ']') {
            currentRow.push(parseAddSub());
            while (peek() && (peek().type === ',' || peek().type === ';')) {
              const sep = consume().type;
              if (sep === ';') {
                rows.push(currentRow);
                currentRow = [];
              }
              if (peek() && peek().type !== ']') {
                currentRow.push(parseAddSub());
              }
            }
            if (currentRow.length > 0) rows.push(currentRow);
          }
        }
        if (!peek() || peek().type !== ']') throw new Error('Hiányzó szögletes zárójel: ]');
        consume(); // outer ']'
        if (rows.length === 0) throw new Error('Üres mátrix');
        return { type: 'matrix', rows };
      }

      throw new Error(`Váratlan elem: "${t.value}"`);
    }

    if (tokens.length === 0) return null;
    const ast = parseStatementList();
    if (pos < tokens.length) {
      throw new Error(`Váratlan elem: "${tokens[pos].value}"`);
    }
    return ast;
  }

  // ===== AST Utilities =====
  function collectFreeVars(node, scopeVars, out = new Set()) {
    if (!node) return out;
    switch (node.type) {
      case 'num': break;
      case 'var':
        if (!Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, node.name) &&
            !(scopeVars && Object.prototype.hasOwnProperty.call(scopeVars, node.name))) {
          out.add(node.name);
        }
        break;
      case 'group':
        collectFreeVars(node.expr, scopeVars, out);
        break;
      case 'matrix':
        node.rows.forEach(row => row.forEach(cell => collectFreeVars(cell, scopeVars, out)));
        break;
      case 'unary':
        collectFreeVars(node.arg, scopeVars, out);
        break;
      case 'bin':
      case 'rel':
        collectFreeVars(node.left, scopeVars, out);
        collectFreeVars(node.right, scopeVars, out);
        break;
      case 'rel_chain':
        node.parts.forEach(p => collectFreeVars(p, scopeVars, out));
        break;
      case 'stmt_list':
        node.items.forEach(item => collectFreeVars(item, scopeVars, out));
        break;
      case 'call':
        if (node.name === 'diff' && node.args.length >= 1) {
          const v = node.args[1] && node.args[1].type === 'var' ? node.args[1].name : 'x';
          const inner = collectFreeVars(node.args[0], scopeVars, new Set());
          inner.forEach(k => { if (k !== v) out.add(k); });
        } else if (node.name === 'sum' && node.args.length === 4 && node.args[1].type === 'var') {
          const bound = node.args[1].name;
          const inner = collectFreeVars(node.args[0], scopeVars, new Set());
          inner.forEach(k => { if (k !== bound) out.add(k); });
          collectFreeVars(node.args[2], scopeVars, out);
          collectFreeVars(node.args[3], scopeVars, out);
        } else if (node.name === 'int') {
          const bound = node.args.length === 4 && node.args[1].type === 'var' ? node.args[1].name : 'x';
          const inner = collectFreeVars(node.args[0], scopeVars, new Set());
          inner.forEach(k => { if (k !== bound) out.add(k); });
        } else {
          if (!isKnownFuncName(node.name) && node.args.length === 1 && node.name.length === 1 &&
              !(scopeVars && Object.prototype.hasOwnProperty.call(scopeVars, node.name))) {
            out.add(node.name);
          }
          node.args.forEach(a => collectFreeVars(a, scopeVars, out));
        }
        break;
    }
    return out;
  }

  // ===== Numerical Evaluator =====
  function evaluateAST(node, scope = { vars: {}, funcs: {} }) {
    if (!node) return NaN;
    switch (node.type) {
      case 'num': return node.value;
      case 'group': return evaluateAST(node.expr, scope);
      case 'matrix': {
        const data = node.rows.map(row => row.map(cell => {
          const v = evaluateAST(cell, scope);
          if (isMatrix(v)) throw new Error('Beágyazott mátrix nem támogatott');
          return v;
        }));
        return makeMatrix(data);
      }
      case 'var': {
        if (scope.vars && Object.prototype.hasOwnProperty.call(scope.vars, node.name)) {
          return scope.vars[node.name];
        }
        if (Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, node.name)) {
          return BUILTIN_CONSTANTS[node.name];
        }
        throw new Error(`Ismeretlen változó: ${node.name}`);
      }
      case 'unary': {
        const v = evaluateAST(node.arg, scope);
        if (isMatrix(v)) return node.op === '-' ? matScale(v, -1) : v;
        return node.op === '-' ? -v : v;
      }
      case 'bin': {
        const l = evaluateAST(node.left, scope);
        const r = evaluateAST(node.right, scope);
        if (isMatrix(l) || isMatrix(r)) {
          switch (node.op) {
            case '+':
              if (isMatrix(l) && isMatrix(r)) return matAdd(l, r, 1);
              throw new Error('Mátrix csak mátrixszal adható össze');
            case '-':
              if (isMatrix(l) && isMatrix(r)) return matAdd(l, r, -1);
              throw new Error('Mátrixból csak mátrix vonható ki');
            case '*':
              if (isMatrix(l) && isMatrix(r)) return matMul(l, r);
              if (isMatrix(l) && typeof r === 'number') return matScale(l, r);
              if (typeof l === 'number' && isMatrix(r)) return matScale(r, l);
              throw new Error('Érvénytelen mátrix szorzás');
            case '/':
              if (isMatrix(l) && typeof r === 'number') return matScale(l, 1 / r);
              if (isMatrix(l) && isMatrix(r)) return matMul(l, matInv(r));
              throw new Error('Érvénytelen mátrix osztás');
            case '^':
              if (isMatrix(l) && typeof r === 'number') return matPow(l, r);
              throw new Error('Érvénytelen mátrix hatványozás');
            default:
              throw new Error(`Nem támogatott mátrix művelet: ${node.op}`);
          }
        }
        switch (node.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': return l / r;
          case '^': return Math.pow(l, r);
          default: throw new Error(`Nem támogatott művelet: ${node.op}`);
        }
      }
      case 'call': {
        const name = node.name;
        if (name === 'int') return evalIntegral(node, scope);
        if (name === 'sum') return evalSum(node, scope);
        if (name === 'diff') {
          const v = node.args[1] && node.args[1].type === 'var' ? node.args[1].name : 'x';
          const dAst = simplifyAST(differentiateAST(node.args[0], v));
          return evaluateAST(dAst, scope);
        }
        // Matrix & vector functions
        if (['det', 'inv', 'transpose', 'T', 'tr', 'rref', 'rank', 'eye', 'I', 'zeros', 'ones', 'dot', 'cross', 'norm'].includes(name)) {
          const argVals = node.args.map(a => evaluateAST(a, scope));
          if (name === 'det') { if (!isMatrix(argVals[0])) throw new Error('det() mátrixot vár'); return matDet(argVals[0]); }
          if (name === 'inv') { if (!isMatrix(argVals[0])) throw new Error('inv() mátrixot vár'); return matInv(argVals[0]); }
          if (name === 'transpose' || name === 'T') { if (!isMatrix(argVals[0])) throw new Error('transpose() mátrixot vár'); return matTranspose(argVals[0]); }
          if (name === 'tr') { if (!isMatrix(argVals[0])) throw new Error('tr() mátrixot vár'); return matTrace(argVals[0]); }
          if (name === 'rref') { if (!isMatrix(argVals[0])) throw new Error('rref() mátrixot vár'); return matRref(argVals[0]); }
          if (name === 'rank') { if (!isMatrix(argVals[0])) throw new Error('rank() mátrixot vár'); return matRank(argVals[0]); }
          if (name === 'eye' || name === 'I') return matEye(argVals[0]);
          if (name === 'zeros') return matFill(argVals[0], argVals[1], 0);
          if (name === 'ones') return matFill(argVals[0], argVals[1], 1);
          if (name === 'norm') {
            if (!isMatrix(argVals[0])) throw new Error('norm() vektort/mátrixot vár');
            const flat = matFlatten(argVals[0]);
            return Math.sqrt(flat.reduce((s, x) => s + x * x, 0));
          }
          if (name === 'dot') {
            if (!isMatrix(argVals[0]) || !isMatrix(argVals[1])) throw new Error('dot() két vektort vár');
            const u = matFlatten(argVals[0]), v = matFlatten(argVals[1]);
            if (u.length !== v.length) throw new Error('A vektorok hossza nem egyezik');
            return u.reduce((s, x, i) => s + x * v[i], 0);
          }
          if (name === 'cross') {
            if (!isMatrix(argVals[0]) || !isMatrix(argVals[1])) throw new Error('cross() két 3D vektort vár');
            const u = matFlatten(argVals[0]), v = matFlatten(argVals[1]);
            if (u.length !== 3 || v.length !== 3) throw new Error('cross() csak 3 elemű vektorokra értelmezett');
            return makeMatrix([[u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]]]);
          }
        }
        if (scope.funcs && Object.prototype.hasOwnProperty.call(scope.funcs, name)) {
          const fn = scope.funcs[name];
          const argVals = node.args.map(a => evaluateAST(a, scope));
          const childVars = Object.assign({}, scope.vars);
          fn.params.forEach((p, idx) => { childVars[p] = argVals[idx]; });
          return evaluateAST(fn.body, { vars: childVars, funcs: scope.funcs });
        }
        if (Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, name)) {
          const argVals = node.args.map(a => evaluateAST(a, scope));
          return BUILTIN_FUNCS[name](...argVals);
        }
        // Fallback: if single-letter name is actually a variable in scope, treat as implicit multiplication f(x) -> f*(x)
        if (node.args.length === 1 && scope.vars && Object.prototype.hasOwnProperty.call(scope.vars, name)) {
          return scope.vars[name] * evaluateAST(node.args[0], scope);
        }
        throw new Error(`Ismeretlen függvény: ${name}()`);
      }
      default:
        throw new Error('Nem kiértékelhető kifejezés');
    }
  }

  function evalIntegral(node, scope) {
    let expr, varName = 'x', aNode, bNode;
    if (node.args.length === 3) {
      [expr, aNode, bNode] = node.args;
    } else if (node.args.length === 4 && node.args[1].type === 'var') {
      [expr, , aNode, bNode] = node.args;
      varName = node.args[1].name;
    } else {
      throw new Error('Használat: int(kifejezés, a, b) vagy int(kifejezés, x, a, b)');
    }
    const a = evaluateAST(aNode, scope);
    const b = evaluateAST(bNode, scope);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    // Composite Simpson's rule with N=400
    const N = 400;
    const h = (b - a) / N;
    const f = (x) => evaluateAST(expr, { vars: Object.assign({}, scope.vars, { [varName]: x }), funcs: scope.funcs });
    let sum = f(a) + f(b);
    for (let i = 1; i < N; i++) {
      const x = a + i * h;
      sum += (i % 2 === 0 ? 2 : 4) * f(x);
    }
    return (h / 3) * sum;
  }

  function evalSum(node, scope) {
    let expr, varName = 'k', aNode, bNode;
    if (node.args.length === 3) {
      [expr, aNode, bNode] = node.args;
    } else if (node.args.length === 4 && node.args[1].type === 'var') {
      [expr, , aNode, bNode] = node.args;
      varName = node.args[1].name;
    } else {
      throw new Error('Használat: sum(kifejezés, 1, n) vagy sum(kifejezés, k, 1, n)');
    }
    const a = Math.round(evaluateAST(aNode, scope));
    const b = Math.round(evaluateAST(bNode, scope));
    if (Math.abs(b - a) > 100000) throw new Error('Túl nagy összegzési tartomány');
    let total = 0;
    for (let k = a; k <= b; k++) {
      total += evaluateAST(expr, { vars: Object.assign({}, scope.vars, { [varName]: k }), funcs: scope.funcs });
    }
    return total;
  }

  // ===== Symbolic Differentiation & Simplification =====
  function numNode(v) { return { type: 'num', value: v, raw: String(v) }; }
  function binNode(op, left, right) { return { type: 'bin', op, left, right }; }

  function differentiateAST(node, v) {
    if (!node) return numNode(0);
    switch (node.type) {
      case 'num': return numNode(0);
      case 'group': return differentiateAST(node.expr, v);
      case 'var': return numNode(node.name === v ? 1 : 0);
      case 'unary':
        return { type: 'unary', op: node.op, arg: differentiateAST(node.arg, v) };
      case 'bin': {
        const u = node.left, w = node.right;
        const du = differentiateAST(u, v);
        const dw = differentiateAST(w, v);
        if (node.op === '+' || node.op === '-') {
          return binNode(node.op, du, dw);
        }
        if (node.op === '*') {
          return binNode('+', binNode('*', du, w), binNode('*', u, dw));
        }
        if (node.op === '/') {
          return binNode('/',
            binNode('-', binNode('*', du, w), binNode('*', u, dw)),
            binNode('^', w, numNode(2))
          );
        }
        if (node.op === '^') {
          const wHasV = collectFreeVars(w, {}).has(v);
          const uHasV = collectFreeVars(u, {}).has(v);
          if (!wHasV) {
            // Power rule: w * u^(w-1) * du
            return binNode('*', binNode('*', w, binNode('^', u, binNode('-', w, numNode(1)))), du);
          }
          if (!uHasV) {
            // Exponential rule: u^w * ln(u) * dw
            return binNode('*', binNode('*', node, { type: 'call', name: 'ln', args: [u] }), dw);
          }
          // General: u^w * (dw * ln(u) + w * du / u)
          return binNode('*', node, binNode('+',
            binNode('*', dw, { type: 'call', name: 'ln', args: [u] }),
            binNode('/', binNode('*', w, du), u)
          ));
        }
        return numNode(0);
      }
      case 'call': {
        const u = node.args[0];
        const du = differentiateAST(u, v);
        switch (node.name) {
          case 'sin': return binNode('*', { type: 'call', name: 'cos', args: [u] }, du);
          case 'cos': return binNode('*', { type: 'unary', op: '-', arg: { type: 'call', name: 'sin', args: [u] } }, du);
          case 'tan':
          case 'tg': return binNode('/', du, binNode('^', { type: 'call', name: 'cos', args: [u] }, numNode(2)));
          case 'ln': return binNode('/', du, u);
          case 'exp': return binNode('*', node, du);
          case 'sqrt': return binNode('/', du, binNode('*', numNode(2), node));
          default: throw new Error(`Nem deriválható függvény: ${node.name}`);
        }
      }
      default: return numNode(0);
    }
  }

  function simplifyAST(node) {
    if (!node) return node;
    if (node.type === 'group') return simplifyAST(node.expr);
    if (node.type === 'unary') {
      const a = simplifyAST(node.arg);
      if (a.type === 'num') return numNode(-a.value);
      if (a.type === 'unary' && a.op === '-') return a.arg;
      return { type: 'unary', op: '-', arg: a };
    }
    if (node.type === 'call') {
      return { type: 'call', name: node.name, args: node.args.map(simplifyAST), isFactorial: node.isFactorial };
    }
    if (node.type === 'bin') {
      const l = simplifyAST(node.left);
      const r = simplifyAST(node.right);
      if (l.type === 'num' && r.type === 'num') {
        if (node.op === '+') return numNode(l.value + r.value);
        if (node.op === '-') return numNode(l.value - r.value);
        if (node.op === '*') return numNode(l.value * r.value);
        if (node.op === '^') return numNode(Math.pow(l.value, r.value));
        if (node.op === '/' && r.value !== 0 && Number.isInteger(l.value / r.value)) {
          return numNode(l.value / r.value);
        }
      }
      if (node.op === '+') {
        if (l.type === 'num' && l.value === 0) return r;
        if (r.type === 'num' && r.value === 0) return l;
      }
      if (node.op === '-') {
        if (r.type === 'num' && r.value === 0) return l;
        if (l.type === 'num' && l.value === 0) return simplifyAST({ type: 'unary', op: '-', arg: r });
      }
      if (node.op === '*') {
        if ((l.type === 'num' && l.value === 0) || (r.type === 'num' && r.value === 0)) return numNode(0);
        if (l.type === 'num' && l.value === 1) return r;
        if (r.type === 'num' && r.value === 1) return l;
        if (l.type === 'num' && l.value === -1) return simplifyAST({ type: 'unary', op: '-', arg: r });
        if (r.type === 'num' && r.value === -1) return simplifyAST({ type: 'unary', op: '-', arg: l });
        // Combine constant factors: (2 * x) * 3 -> 6 * x
        if (r.type === 'num' && l.type !== 'num') return simplifyAST(binNode('*', r, l));
        if (l.type === 'num' && r.type === 'bin' && r.op === '*' && r.left.type === 'num') {
          return simplifyAST(binNode('*', numNode(l.value * r.left.value), r.right));
        }
      }
      if (node.op === '/') {
        if (l.type === 'num' && l.value === 0) return numNode(0);
        if (r.type === 'num' && r.value === 1) return l;
      }
      if (node.op === '^') {
        if (r.type === 'num' && r.value === 0) return numNode(1);
        if (r.type === 'num' && r.value === 1) return l;
        if (l.type === 'num' && l.value === 0) return numNode(0);
      }
      return binNode(node.op, l, r);
    }
    return node;
  }

  function astToString(node, parentPrec = 0) {
    if (!node) return '';
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
    switch (node.type) {
      case 'num': return formatPlainNumber(node.value);
      case 'var': return node.name;
      case 'group': return `(${astToString(node.expr, 0)})`;
      case 'unary': {
        const inner = astToString(node.arg, 2);
        return `-${inner}`;
      }
      case 'bin': {
        const p = prec[node.op] || 0;
        const lStr = astToString(node.left, p);
        const rStr = astToString(node.right, node.op === '^' ? p : p + 0.1);
        let out;
        if (node.op === '*' && node.left.type === 'num' && (node.right.type === 'var' || node.right.type === 'call' || (node.right.type === 'bin' && node.right.op === '^'))) {
          out = `${lStr}${rStr}`;
        } else if (node.op === '^') {
          out = `${lStr}^${rStr}`;
        } else {
          out = `${lStr} ${node.op === '*' ? '·' : node.op} ${rStr}`;
        }
        return p < parentPrec ? `(${out})` : out;
      }
      case 'call':
        if (node.isFactorial) return `${astToString(node.args[0], 4)}!`;
        return `${node.name}(${node.args.map(a => astToString(a, 0)).join(', ')})`;
      case 'rel':
        return `${astToString(node.left, 0)} ${node.op} ${astToString(node.right, 0)}`;
      case 'rel_chain': {
        let out = astToString(node.parts[0], 0);
        for (let i = 0; i < node.ops.length; i++) {
          out += ` ${node.ops[i]} ${astToString(node.parts[i + 1], 0)}`;
        }
        return out;
      }
      case 'stmt_list':
        return node.items.map(item => astToString(item, 0)).join(node.sep === ';' ? '; ' : ', ');
      default: return '';
    }
  }

  // ===== Number & Rational Formatting =====
  function formatPlainNumber(n) {
    if (!Number.isFinite(n)) {
      if (Number.isNaN(n)) return 'NaN';
      return n > 0 ? '∞' : '-∞';
    }
    if (Math.abs(n) < 1e-12) return '0';
    if (Math.abs(n - Math.round(n)) < 1e-10) return String(Math.round(n));
    return String(parseFloat(n.toPrecision(10)));
  }

  function toFraction(x, maxDen = 1000) {
    if (!Number.isFinite(x)) return null;
    if (Math.abs(x - Math.round(x)) < 1e-10) return null;
    const sign = x < 0 ? -1 : 1;
    let val = Math.abs(x);
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = val;
    for (let iter = 0; iter < 15; iter++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
      if (Math.abs(val - h1 / k1) < 1e-10) {
        return { num: sign * h1, den: k1 };
      }
      const frac = b - a;
      if (frac < 1e-12) break;
      b = 1 / frac;
    }
    return null;
  }

  function formatResultNumber(n) {
    if (!Number.isFinite(n)) {
      if (Number.isNaN(n)) return 'Nem értelmezett';
      return n > 0 ? '∞' : '-∞';
    }
    if (Math.abs(n) < 1e-12) return '0';
    if (Math.abs(n - Math.round(n)) < 1e-10) return String(Math.round(n));
    const frac = toFraction(n, 200);
    const dec = parseFloat(n.toFixed(6));
    if (frac && frac.den > 1) {
      return `${frac.num}/${frac.den}  (≈ ${dec})`;
    }
    return String(parseFloat(n.toPrecision(8)));
  }

  // ===== Equation Solver =====
  function solveEquation(leftAst, rightAst, varName, scope) {
    const f = (x) => {
      const s = { vars: Object.assign({}, scope.vars, { [varName]: x }), funcs: scope.funcs };
      return evaluateAST(leftAst, s) - evaluateAST(rightAst, s);
    };

    // Probe degree (linear or quadratic check via finite differences)
    let y0, y1, y2, y3, ym1;
    try {
      y0 = f(0); y1 = f(1); y2 = f(2); y3 = f(3); ym1 = f(-1);
    } catch (_) {
      y0 = NaN;
    }

    if ([y0, y1, y2, y3, ym1].every(Number.isFinite)) {
      // Check quadratic fit: f(x) = a*x^2 + b*x + c
      const c = y0;
      const a = (y1 + ym1 - 2 * y0) / 2;
      const b = (y1 - ym1) / 2;
      const err2 = Math.abs(f(2) - (4 * a + 2 * b + c));
      const err3 = Math.abs(f(3) - (9 * a + 3 * b + c));
      const errPi = Math.abs(f(1.37) - (a * 1.37 * 1.37 + b * 1.37 + c));

      if (err2 < 1e-7 && err3 < 1e-7 && errPi < 1e-7) {
        // Linear case
        if (Math.abs(a) < 1e-10) {
          if (Math.abs(b) < 1e-10) {
            return Math.abs(c) < 1e-10
              ? { kind: 'identity', display: 'Azonosság (minden valós szám)', roots: null }
              : { kind: 'none', display: 'Nincs megoldás (∅)', roots: [] };
          }
          const root = -c / b;
          return {
            kind: 'roots',
            roots: [root],
            display: `${varName} = ${formatResultNumber(root)}`
          };
        }
        // Quadratic case
        const disc = b * b - 4 * a * c;
        if (disc > 1e-10) {
          const sq = Math.sqrt(disc);
          const r1 = (-b - sq) / (2 * a);
          const r2 = (-b + sq) / (2 * a);
          const sorted = [r1, r2].sort((u, v) => u - v);
          return {
            kind: 'roots',
            roots: sorted,
            display: `${varName}₁ = ${formatPlainNumber(sorted[0])},  ${varName}₂ = ${formatPlainNumber(sorted[1])}`
          };
        } else if (Math.abs(disc) <= 1e-10) {
          const r = -b / (2 * a);
          return {
            kind: 'roots',
            roots: [r],
            display: `${varName} = ${formatResultNumber(r)} (kettős gyök)`
          };
        } else {
          const re = -b / (2 * a);
          const im = Math.sqrt(-disc) / Math.abs(2 * a);
          return {
            kind: 'complex',
            roots: [],
            display: `Nincs valós gyök (Δ = ${formatPlainNumber(disc)}, ${varName} = ${formatPlainNumber(re)} ± ${formatPlainNumber(im)}i)`
          };
        }
      }
    }

    // General numeric root finder on [-50, 50]
    const roots = [];
    const N = 400;
    const minX = -50, maxX = 50;
    const step = (maxX - minX) / N;

    function safeF(x) {
      try { const v = f(x); return Number.isFinite(v) ? v : NaN; } catch (_) { return NaN; }
    }

    function bisect(lo, hi) {
      let flo = safeF(lo);
      for (let it = 0; it < 50; it++) {
        const mid = (lo + hi) / 2;
        const fm = safeF(mid);
        if (!Number.isFinite(fm)) return NaN;
        if (Math.abs(fm) < 1e-11 || (hi - lo) < 1e-11) return mid;
        if ((flo > 0 && fm > 0) || (flo < 0 && fm < 0)) {
          lo = mid; flo = fm;
        } else {
          hi = mid;
        }
      }
      return (lo + hi) / 2;
    }

    let prevX = minX;
    let prevY = safeF(prevX);
    for (let i = 1; i <= N; i++) {
      const x = minX + i * step;
      const y = safeF(x);
      if (Number.isFinite(y) && Math.abs(y) < 1e-9) {
        addUniqueRoot(roots, x);
      } else if (Number.isFinite(prevY) && Number.isFinite(y) && prevY * y < 0) {
        const r = bisect(prevX, x);
        if (Number.isFinite(r) && Math.abs(safeF(r)) < 1e-5) {
          addUniqueRoot(roots, r);
        }
      }
      prevX = x;
      prevY = y;
    }

    if (roots.length === 0) {
      return { kind: 'none', roots: [], display: 'Nem találtam valós megoldást [-50, 50]-ben' };
    }
    if (roots.length === 1) {
      return { kind: 'roots', roots, display: `${varName} ≈ ${formatResultNumber(roots[0])}` };
    }
    const list = roots.slice(0, 4).map((r, idx) => `${varName}${toSub(idx + 1)} ≈ ${formatPlainNumber(r)}`).join(',  ');
    return { kind: 'roots', roots, display: list + (roots.length > 4 ? ' …' : '') };
  }

  function addUniqueRoot(arr, r) {
    if (!arr.some(existing => Math.abs(existing - r) < 1e-4)) {
      arr.push(r);
    }
  }

  function toSub(n) {
    const subs = '₀₁₂₃₄₅₆₇₈₉';
    return String(n).split('').map(c => subs[parseInt(c, 10)] || c).join('');
  }

  function areExpressionsEquivalent(astA, astB, freeVars, scope) {
    if (freeVars.length === 0) {
      try {
        const v1 = evaluateAST(astA, scope);
        const v2 = evaluateAST(astB, scope);
        if (isMatrix(v1) && isMatrix(v2)) return matEqual(v1, v2);
        if (typeof v1 === 'number' && typeof v2 === 'number' && Number.isFinite(v1) && Number.isFinite(v2)) {
          return Math.abs(v1 - v2) < 1e-7 * Math.max(1, Math.abs(v1), Math.abs(v2));
        }
        return false;
      } catch (_) {
        return false;
      }
    }

    if (freeVars.length === 1) {
      const v = freeVars[0];
      const pts = [-3.4, -1.7, -0.3, 0.6, 1.8, 3.2, 4.9];
      let valid = 0;
      for (const x of pts) {
        try {
          const s = { vars: Object.assign({}, scope.vars, { [v]: x }), funcs: scope.funcs };
          const v1 = evaluateAST(astA, s);
          const v2 = evaluateAST(astB, s);
          if (isMatrix(v1) && isMatrix(v2)) {
            if (!matEqual(v1, v2)) return false;
            valid++;
            continue;
          }
          if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
          const tol = 1e-5 * Math.max(1, Math.abs(v1), Math.abs(v2));
          if (Math.abs(v1 - v2) > tol) return false;
          valid++;
        } catch (_) {}
      }
      return valid >= 3;
    }

    // Multiple free variables: test deterministic sample tuples
    let valid = 0;
    for (let t = 0; t < 7; t++) {
      const extra = {};
      for (let j = 0; j < freeVars.length; j++) {
        // Deterministic non-zero values spread across [-3.8, 3.8]
        const rawVal = Math.sin((t + 1) * 1.73 + (j + 1) * 2.41) * 3.5 + 0.37 * ((t + j) % 2 === 0 ? 1 : -1);
        extra[freeVars[j]] = Math.abs(rawVal) < 0.15 ? 0.85 : rawVal;
      }
      try {
        const s = { vars: Object.assign({}, scope.vars, extra), funcs: scope.funcs };
        const v1 = evaluateAST(astA, s);
        const v2 = evaluateAST(astB, s);
        if (isMatrix(v1) && isMatrix(v2)) {
          if (!matEqual(v1, v2)) return false;
          valid++;
          continue;
        }
        if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
        const tol = 1e-5 * Math.max(1, Math.abs(v1), Math.abs(v2));
        if (Math.abs(v1 - v2) > tol) return false;
        valid++;
      } catch (_) {}
    }
    return valid >= 4;
  }

  function solveEquationChain(parts, varName, scope) {
    const pairResults = [];
    for (let i = 0; i < parts.length - 1; i++) {
      pairResults.push(solveEquation(parts[i], parts[i + 1], varName, scope));
    }

    if (pairResults.every(r => r.kind === 'identity')) {
      return { kind: 'identity', display: 'Azonosság (minden valós szám)', roots: null };
    }
    if (pairResults.some(r => r.kind === 'none' || r.kind === 'complex')) {
      return { kind: 'none', display: 'Nincs megoldás (∅)', roots: [] };
    }

    // Intersect candidate roots from the non-identity pair with the fewest roots
    const rootPairs = pairResults.filter(r => r.kind === 'roots' && Array.isArray(r.roots));
    if (rootPairs.length === 0) {
      return { kind: 'none', display: 'Nincs megoldás (∅)', roots: [] };
    }
    rootPairs.sort((a, b) => a.roots.length - b.roots.length);
    const candidates = rootPairs[0].roots;

    const common = [];
    for (const r of candidates) {
      const s = { vars: Object.assign({}, scope.vars, { [varName]: r }), funcs: scope.funcs };
      let ok = true;
      let prevVal = null;
      for (let i = 0; i < parts.length; i++) {
        let val;
        try {
          val = evaluateAST(parts[i], s);
        } catch (_) {
          ok = false;
          break;
        }
        if (!Number.isFinite(val)) {
          ok = false;
          break;
        }
        if (prevVal !== null) {
          const tol = 1e-4 * Math.max(1, Math.abs(prevVal), Math.abs(val));
          if (Math.abs(val - prevVal) > tol) {
            ok = false;
            break;
          }
        }
        prevVal = val;
      }
      if (ok) addUniqueRoot(common, r);
    }

    common.sort((u, v) => u - v);
    if (common.length === 0) {
      return { kind: 'none', roots: [], display: 'Nincs megoldás (∅)' };
    }
    if (common.length === 1) {
      return { kind: 'roots', roots: common, display: `${varName} = ${formatResultNumber(common[0])}` };
    }
    const list = common.slice(0, 4).map((r, idx) => `${varName}${toSub(idx + 1)} = ${formatPlainNumber(r)}`).join(',  ');
    return { kind: 'roots', roots: common, display: list + (common.length > 4 ? ' …' : '') };
  }

  // ===== Step-by-Step Algebraic Equivalence Checker =====
  function checkStepEquivalence(prevEval, currEval, scope) {
    if (!prevEval || !currEval || !prevEval.ast || !currEval.ast) return null;
    if (prevEval.kind === 'error' || currEval.kind === 'error') return null;

    // Case 1: Both are equations in the same variable
    if (prevEval.kind === 'equation' && currEval.kind === 'equation' && prevEval.freeVar === currEval.freeVar) {
      const v = prevEval.freeVar;
      // Both are identities
      if (prevEval.roots === null && currEval.roots === null) {
        return { status: 'ok', message: 'Helyes lépés' };
      }
      // Compare solved root sets if both solved cleanly
      if (Array.isArray(prevEval.roots) && Array.isArray(currEval.roots)) {
        if (prevEval.roots.length === currEval.roots.length && prevEval.roots.length > 0) {
          const allMatch = prevEval.roots.every((r, i) => Math.abs(r - currEval.roots[i]) < 1e-4);
          if (allMatch) return { status: 'ok', message: 'Helyes lépés' };
        }
        // Check if current step is selecting one valid branch of previous roots (e.g. x = 2 after (x-2)(x-3)=0)
        if (currEval.roots.length === 1 && prevEval.roots.length > 1) {
          if (prevEval.roots.some(r => Math.abs(r - currEval.roots[0]) < 1e-4)) {
            return { status: 'ok', message: 'Helyes ág' };
          }
        }
        return { status: 'warn', message: 'Ellenőrizd a lépést!' };
      }
      // Fallback: check if (L1-R1)/(L2-R2) is constant across test points
      if (prevEval.ast.type === 'rel' && currEval.ast.type === 'rel') {
        const pts = [-3.1, -1.3, 0.7, 2.4, 5.2];
        let ratio = null;
        let valid = 0;
        for (const x of pts) {
          try {
            const s = { vars: Object.assign({}, scope.vars, { [v]: x }), funcs: scope.funcs };
            const d1 = evaluateAST(prevEval.ast.left, s) - evaluateAST(prevEval.ast.right, s);
            const d2 = evaluateAST(currEval.ast.left, s) - evaluateAST(currEval.ast.right, s);
            if (!Number.isFinite(d1) || !Number.isFinite(d2) || Math.abs(d2) < 1e-9) continue;
            const r = d1 / d2;
            if (ratio === null) ratio = r;
            else if (Math.abs(r - ratio) > 1e-5) return { status: 'warn', message: 'Ellenőrizd a lépést!' };
            valid++;
          } catch (_) {}
        }
        if (valid >= 3) return { status: 'ok', message: 'Helyes lépés' };
      }
    }

    // Case 2: Both are symbolic expressions in the same single variable (e.g. expanding/simplifying)
    if (prevEval.kind === 'symbolic' && currEval.kind === 'symbolic' && prevEval.freeVar && prevEval.freeVar === currEval.freeVar) {
      const v = prevEval.freeVar;
      const pts = [-3.4, -1.7, -0.3, 0.6, 1.8, 3.2, 4.9];
      let valid = 0;
      for (const x of pts) {
        try {
          const s = { vars: Object.assign({}, scope.vars, { [v]: x }), funcs: scope.funcs };
          const v1 = evaluateAST(prevEval.ast, s);
          const v2 = evaluateAST(currEval.ast, s);
          if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
          if (Math.abs(v1 - v2) > 1e-5) return { status: 'warn', message: 'Nem egyenértékű kifejezés' };
          valid++;
        } catch (_) {}
      }
      if (valid >= 4) return { status: 'ok', message: 'Egyenértékű átalakítás' };
    }

    return null;
  }

  // ===== High-Level Document Evaluator =====
  function evaluateDocument(blocks, enableStepCheck = true) {
    const scope = { vars: {}, funcs: {} };
    const results = new Map();
    let prevMathEval = null;

    for (const block of blocks) {
      if (block.type !== 'math') {
        // Headings reset step-check chain; text comments do NOT break a derivation chain
        if (block.type === 'heading') prevMathEval = null;
        continue;
      }

      const raw = (block.content || '').trim();
      if (!raw) {
        results.set(block.id, { kind: 'empty', ast: null, display: '' });
        prevMathEval = null;
        continue;
      }

      const ev = evaluateLine(raw, scope);
      if (enableStepCheck && prevMathEval) {
        ev.stepCheck = checkStepEquivalence(prevMathEval, ev, scope);
      }
      results.set(block.id, ev);
      prevMathEval = ev;
    }

    return { results, scope };
  }

  function evaluateLine(raw, scope) {
    let ast;
    try {
      ast = parse(raw);
    } catch (err) {
      return { kind: 'error', ast: null, display: err.message };
    }
    if (!ast) return { kind: 'empty', ast: null, display: '' };
    return evaluateAstNode(ast, raw, scope);
  }

  function evaluateRelChain(ast, raw, scope) {
    const parts = ast.parts;
    const ops = ast.ops;
    const allEq = ops.every(op => op === '=');

    // Mixed or inequality chain: e.g. 1 < 2 <= 3 or 0 < x < 5
    if (!allEq) {
      const free = collectFreeVars(ast, scope.vars);
      if (free.size === 0) {
        try {
          const vals = parts.map(p => evaluateAST(p, scope));
          let ok = true;
          for (let i = 0; i < ops.length; i++) {
            const l = vals[i];
            const r = vals[i + 1];
            const op = ops[i];
            if (isMatrix(l) || isMatrix(r)) {
              if (!isMatrix(l) || !isMatrix(r)) { ok = false; break; }
              if (op === '=') { if (!matEqual(l, r)) { ok = false; break; } }
              else if (op === '!=') { if (matEqual(l, r)) { ok = false; break; } }
              else { throw new Error(`Nem támogatott mátrix összehasonlítás: ${op}`); }
            } else {
              if (op === '=' && !(Math.abs(l - r) < 1e-8)) { ok = false; break; }
              else if (op === '<' && !(l < r)) { ok = false; break; }
              else if (op === '>' && !(l > r)) { ok = false; break; }
              else if (op === '<=' && !(l <= r + 1e-10)) { ok = false; break; }
              else if (op === '>=' && !(l >= r - 1e-10)) { ok = false; break; }
              else if (op === '!=' && !(Math.abs(l - r) > 1e-10)) { ok = false; break; }
            }
          }
          return { kind: 'check', ast, display: ok ? 'Igaz ✓' : 'Hamis ✗', isInfo: false };
        } catch (err) {
          return { kind: 'error', ast, display: err.message };
        }
      }
      return { kind: 'symbolic', ast, display: 'Egyenlőtlenség-lánc', isInfo: true };
    }

    // All ops are '=': E_0 = E_1 = ... = E_k
    // a. Function definition chain: f(x) = (x+1)^2 = x^2 + 2x + 1
    if (parts[0].type === 'call' && !isKnownFuncName(parts[0].name) && parts[0].args.every(a => a.type === 'var')) {
      const fnName = parts[0].name;
      const params = parts[0].args.map(a => a.name);
      const rhsParts = parts.slice(1);
      const rhsFreeSet = new Set(params);
      rhsParts.forEach(p => collectFreeVars(p, scope.vars, rhsFreeSet));
      const testVars = Array.from(rhsFreeSet);
      let allEquiv = true;
      for (let i = 0; i < rhsParts.length - 1; i++) {
        if (!areExpressionsEquivalent(rhsParts[i], rhsParts[i + 1], testVars, scope)) {
          allEquiv = false;
          break;
        }
      }
      scope.funcs[fnName] = { params, body: rhsParts[rhsParts.length - 1] };
      return {
        kind: 'funcdef',
        ast,
        display: allEquiv
          ? `${fnName}(${params.join(', ')}) definiálva ✓`
          : `${fnName}(${params.join(', ')}) definiálva (⚠ eltérő lépés!)`,
        isInfo: allEquiv,
        canPlot: params.length === 1,
        plotExpr: params.length === 1 ? `${fnName}(x)` : null
      };
    }

    // b. Plottable curve chain: y = (x+1)^2 = x^2 + 2x + 1
    if (parts[0].type === 'var' && parts[0].name === 'y') {
      const rhsParts = parts.slice(1);
      const rhsFree = new Set();
      rhsParts.forEach(p => collectFreeVars(p, scope.vars, rhsFree));
      if (rhsFree.size === 1 && rhsFree.has('x')) {
        let allEquiv = true;
        for (let i = 0; i < rhsParts.length - 1; i++) {
          if (!areExpressionsEquivalent(rhsParts[i], rhsParts[i + 1], ['x'], scope)) {
            allEquiv = false;
            break;
          }
        }
        return {
          kind: 'curve',
          ast,
          display: allEquiv ? 'Függvény (rajzolható) ✓' : 'Függvény (⚠ eltérő lépés!)',
          isInfo: allEquiv,
          canPlot: true,
          plotExpr: astToString(rhsParts[rhsParts.length - 1])
        };
      }
    }

    // c. Variable assignment chain: a = b = 5, or c = 3 + 4 = 7, or a = b = 2 + 3 = 5
    let assignCount = 0;
    while (
      assignCount < parts.length - 1 &&
      parts[assignCount].type === 'var' &&
      parts[assignCount].name !== 'x' &&
      !Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, parts[assignCount].name)
    ) {
      assignCount++;
    }
    if (assignCount >= 1) {
      const targetNames = parts.slice(0, assignCount).map(p => p.name);
      const hasUndefinedTarget = targetNames.some(
        name => !(scope.vars && Object.prototype.hasOwnProperty.call(scope.vars, name))
      );
      const rhsParts = parts.slice(assignCount);
      const rhsFree = new Set();
      rhsParts.forEach(p => collectFreeVars(p, scope.vars, rhsFree));

      if (hasUndefinedTarget && rhsFree.size === 0) {
        try {
          const rhsVals = rhsParts.map(p => evaluateAST(p, scope));
          for (let i = 0; i < rhsVals.length - 1; i++) {
            const a = rhsVals[i];
            const b = rhsVals[i + 1];
            if (isMatrix(a) && isMatrix(b)) {
              if (!matEqual(a, b)) {
                return { kind: 'check', ast, display: 'Hamis ✗ (mátrixok nem egyenlők)', isInfo: false };
              }
            } else if (typeof a === 'number' && typeof b === 'number') {
              if (!(Math.abs(a - b) < 1e-8)) {
                return {
                  kind: 'check',
                  ast,
                  display: `Hamis (${formatPlainNumber(a)} ≠ ${formatPlainNumber(b)})`,
                  isInfo: false
                };
              }
            } else {
              return { kind: 'check', ast, display: 'Hamis ✗', isInfo: false };
            }
          }
          const finalVal = rhsVals[rhsVals.length - 1];
          if (isMatrix(finalVal)) {
            targetNames.forEach(name => { scope.vars[name] = finalVal; });
            const label = targetNames.join(', ');
            return {
              kind: 'assign',
              ast,
              value: finalVal,
              matrixValue: rhsParts.length === 1 && rhsParts[0].type === 'matrix' ? null : finalVal,
              display: `${label} (${finalVal.rows}×${finalVal.cols}) mentve ✓`,
              isInfo: rhsParts.length === 1 && rhsParts[0].type === 'matrix'
            };
          }
          if (Number.isFinite(finalVal)) {
            targetNames.forEach(name => { scope.vars[name] = finalVal; });
            const label = targetNames.join(', ');
            const isSimpleLit = rhsParts.length === 1 && (rhsParts[0].type === 'num' || (rhsParts[0].type === 'unary' && rhsParts[0].arg.type === 'num'));
            return {
              kind: 'assign',
              ast,
              value: finalVal,
              display: isSimpleLit ? `${label} = ${formatPlainNumber(finalVal)} mentve` : `${label} = ${formatResultNumber(finalVal)} ✓`,
              isInfo: isSimpleLit
            };
          }
        } catch (err) {
          if (raw.includes('[')) {
            return { kind: 'error', ast, display: err.message };
          }
          /* fall through to equation chain */
        }
      }
    }

    // d. Numeric / Matrix equality chain (0 free vars): 2 + 3 = 1 + 4 = 5
    const free = collectFreeVars(ast, scope.vars, new Set());
    if (free.size === 0) {
      try {
        const vals = parts.map(p => evaluateAST(p, scope));
        for (let i = 0; i < vals.length - 1; i++) {
          const a = vals[i];
          const b = vals[i + 1];
          if (isMatrix(a) && isMatrix(b)) {
            if (!matEqual(a, b)) {
              return { kind: 'check', ast, display: 'Hamis ✗ (mátrixok nem egyenlők)', isInfo: false };
            }
          } else if (typeof a === 'number' && typeof b === 'number') {
            if (!(Math.abs(a - b) < 1e-8)) {
              return {
                kind: 'check',
                ast,
                display: `Hamis (${formatPlainNumber(a)} ≠ ${formatPlainNumber(b)})`,
                isInfo: false
              };
            }
          } else {
            return { kind: 'check', ast, display: 'Hamis ✗', isInfo: false };
          }
        }
        const firstVal = vals[0];
        if (isMatrix(firstVal)) {
          return { kind: 'check', ast, value: firstVal, display: 'Igaz ✓ (mátrixok egyenlők)', isInfo: false };
        }
        return {
          kind: 'check',
          ast,
          value: firstVal,
          display: `Igaz (${formatPlainNumber(firstVal)})`,
          isInfo: false
        };
      } catch (err) {
        return { kind: 'error', ast, display: err.message };
      }
    }

    // e. Equation chain in 1 free variable: 2(x + 3) = 2x + 6 = 14
    if (free.size === 1) {
      const v = Array.from(free)[0];
      const solved = solveEquationChain(parts, v, scope);
      return {
        kind: 'equation',
        ast,
        freeVar: v,
        roots: solved.roots,
        display: `⇒ ${solved.display}`
      };
    }

    // f. Multi-variable equality chain (e.g. algebraic identity (a+b)^2 = a^2 + 2ab + b^2 = ...)
    const freeList = Array.from(free);
    let allId = true;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!areExpressionsEquivalent(parts[i], parts[i + 1], freeList, scope)) {
        allId = false;
        break;
      }
    }
    if (allId) {
      return { kind: 'check', ast, display: 'Azonosság ✓', isInfo: false };
    }
    return { kind: 'symbolic', ast, display: `${free.size} ismeretlenes egyenletlánc`, isInfo: true };
  }

  function evaluateAstNode(ast, raw, scope) {
    if (!ast) return { kind: 'empty', ast: null, display: '' };

    // 0. Multiple statements on one line separated by ';' or ',' (e.g. a = 5; b = 12 or x = 2, y = 3)
    if (ast.type === 'stmt_list') {
      const subResults = ast.items.map(item => evaluateAstNode(item, astToString(item), scope));
      const firstErr = subResults.find(r => r.kind === 'error');
      if (firstErr) return firstErr;

      const displays = [];
      subResults.forEach((r, idx) => {
        if (!r.display) return;
        if (idx > 0 && displays.length > 0 && displays[0].startsWith('⇒ ') && r.display.startsWith('⇒ ')) {
          displays.push(r.display.slice(2));
        } else {
          displays.push(r.display);
        }
      });

      const last = subResults[subResults.length - 1];
      const allInfo = subResults.every(r => r.isInfo);
      return {
        kind: 'multi',
        ast,
        results: subResults,
        value: last && typeof last.value === 'number' ? last.value : undefined,
        display: displays.join(';  '),
        isInfo: allInfo
      };
    }

    // 1. Explicit solve(...) — supports both equations AND linear systems solve(A, b)
    if (ast.type === 'call' && ast.name === 'solve' && ast.args.length >= 1) {
      if (ast.args.length === 2) {
        try {
          const A = evaluateAST(ast.args[0], scope);
          const b = evaluateAST(ast.args[1], scope);
          if (isMatrix(A) && isMatrix(b)) {
            const bCol = b.rows === 1 && b.cols === A.rows ? matTranspose(b) : b;
            const xSol = matMul(matInv(A), bCol);
            return { kind: 'matrix', ast, value: xSol, matrixValue: xSol, display: `⇒ ${formatMatrixPlain(xSol)}` };
          }
        } catch (err) {
          if (err.message.includes('szinguláris') || err.message.includes('méret') || err.message.includes('szorozható')) {
            return { kind: 'error', ast, display: err.message };
          }
        }
      }
      const target = ast.args[0];
      if (target.type === 'rel_chain' && target.ops.every(op => op === '=')) {
        const free = collectFreeVars(target, scope.vars, new Set());
        const v = (ast.args[1] && ast.args[1].type === 'var') ? ast.args[1].name : (free.has('x') ? 'x' : Array.from(free)[0] || 'x');
        const solved = solveEquationChain(target.parts, v, scope);
        return { kind: 'equation', ast: target, freeVar: v, roots: solved.roots, display: `⇒ ${solved.display}` };
      }
      const left = target.type === 'rel' ? target.left : target;
      const right = target.type === 'rel' ? target.right : numNode(0);
      const free = collectFreeVars(left, scope.vars, new Set());
      collectFreeVars(right, scope.vars, free);
      const v = (ast.args[1] && ast.args[1].type === 'var') ? ast.args[1].name : (free.has('x') ? 'x' : Array.from(free)[0] || 'x');
      const solved = solveEquation(left, right, v, scope);
      return { kind: 'equation', ast: { type: 'rel', op: '=', left, right }, freeVar: v, roots: solved.roots, display: `⇒ ${solved.display}` };
    }

    // 2. Explicit diff(...)
    if (ast.type === 'call' && ast.name === 'diff' && ast.args.length >= 1) {
      try {
        const v = (ast.args[1] && ast.args[1].type === 'var') ? ast.args[1].name : 'x';
        const dAst = simplifyAST(differentiateAST(ast.args[0], v));
        return { kind: 'symbolic', ast: dAst, freeVar: v, display: `= ${astToString(dAst)}`, canPlot: true, plotExpr: astToString(dAst) };
      } catch (err) {
        return { kind: 'error', ast, display: err.message };
      }
    }

    // 3. Explicit simplify(...)
    if (ast.type === 'call' && ast.name === 'simplify' && ast.args.length === 1) {
      const sAst = simplifyAST(ast.args[0]);
      return { kind: 'symbolic', ast: sAst, display: `= ${astToString(sAst)}` };
    }

    // 3.5. Chained equalities / inequalities: a = b = c, 2(x+3) = 2x+6 = 14, 0 < x < 5
    if (ast.type === 'rel_chain') {
      return evaluateRelChain(ast, raw, scope);
    }

    // 4. Relational / Assignment / Function Definition
    if (ast.type === 'rel' && ast.op === '=') {
      // 4a. Function definition: f(x) = ...
      if (ast.left.type === 'call' && !isKnownFuncName(ast.left.name) && ast.left.args.every(a => a.type === 'var')) {
        const fnName = ast.left.name;
        const params = ast.left.args.map(a => a.name);
        scope.funcs[fnName] = { params, body: ast.right };
        const plotExpr = params.length === 1 && params[0] === 'x' ? astToString(ast.right) : null;
        return {
          kind: 'funcdef',
          ast,
          display: `${fnName}(${params.join(', ')}) definiálva`,
          isInfo: true,
          canPlot: params.length === 1,
          plotExpr: params.length === 1 ? `${fnName}(x)` : null
        };
      }

      // 4b. y = f(x) plottable curve
      if (ast.left.type === 'var' && ast.left.name === 'y') {
        const rhsFree = collectFreeVars(ast.right, scope.vars);
        if (rhsFree.size === 1 && rhsFree.has('x')) {
          return {
            kind: 'curve',
            ast,
            display: 'Függvény (rajzolható)',
            isInfo: true,
            canPlot: true,
            plotExpr: astToString(ast.right)
          };
        }
      }

      // 4c. Variable assignment: a = 5 or A = [[1,2],[3,4]]
      if (ast.left.type === 'var') {
        const lhsName = ast.left.name;
        const rhsFree = collectFreeVars(ast.right, scope.vars);
        if (rhsFree.size === 0 && lhsName !== 'x') {
          try {
            const val = evaluateAST(ast.right, scope);
            if (isMatrix(val)) {
              scope.vars[lhsName] = val;
              const isLit = ast.right.type === 'matrix';
              return {
                kind: isLit ? 'assign' : 'matrix',
                ast,
                value: val,
                matrixValue: isLit ? null : val,
                display: isLit ? `${lhsName} (${val.rows}×${val.cols}) mentve` : formatMatrixPlain(val),
                isInfo: isLit
              };
            }
            if (Number.isFinite(val)) {
              scope.vars[lhsName] = val;
              const isLiteral = ast.right.type === 'num' || (ast.right.type === 'unary' && ast.right.arg.type === 'num');
              return {
                kind: 'assign',
                ast,
                value: val,
                display: isLiteral ? `${lhsName} mentve` : `= ${formatResultNumber(val)}`,
                isInfo: isLiteral
              };
            }
          } catch (err) {
            if (ast.right.type === 'matrix' || raw.includes('[')) {
              return { kind: 'error', ast, display: err.message };
            }
            /* fall through to equation */
          }
        }
      }

      // 4d. Equation solving!
      const free = collectFreeVars(ast.left, scope.vars, new Set());
      collectFreeVars(ast.right, scope.vars, free);

      if (free.size === 0) {
        try {
          const lVal = evaluateAST(ast.left, scope);
          const rVal = evaluateAST(ast.right, scope);
          if (isMatrix(lVal) && isMatrix(rVal)) {
            const eq = matEqual(lVal, rVal);
            return { kind: 'check', ast, display: eq ? 'Igaz ✓ (mátrixok egyenlők)' : 'Hamis ✗', isInfo: false };
          }
          const eq = Math.abs(lVal - rVal) < 1e-8;
          return {
            kind: 'check',
            ast,
            display: eq ? `Igaz (${formatPlainNumber(lVal)} = ${formatPlainNumber(rVal)})` : `Hamis (${formatPlainNumber(lVal)} ≠ ${formatPlainNumber(rVal)})`,
            isInfo: false
          };
        } catch (err) {
          return { kind: 'error', ast, display: err.message };
        }
      }

      if (free.size === 1) {
        const v = Array.from(free)[0];
        const solved = solveEquation(ast.left, ast.right, v, scope);
        return {
          kind: 'equation',
          ast,
          freeVar: v,
          roots: solved.roots,
          display: `⇒ ${solved.display}`
        };
      }

      return { kind: 'symbolic', ast, display: `${free.size} ismeretlenes egyenlet`, isInfo: true };
    }

    // 5. Inequalities (<, >, <=, >=, !=)
    if (ast.type === 'rel') {
      const free = collectFreeVars(ast, scope.vars);
      if (free.size === 0) {
        try {
          const l = evaluateAST(ast.left, scope);
          const r = evaluateAST(ast.right, scope);
          let ok = false;
          if (ast.op === '<') ok = l < r;
          else if (ast.op === '>') ok = l > r;
          else if (ast.op === '<=') ok = l <= r + 1e-10;
          else if (ast.op === '>=') ok = l >= r - 1e-10;
          else if (ast.op === '!=') ok = Math.abs(l - r) > 1e-10;
          return { kind: 'check', ast, display: ok ? 'Igaz ✓' : 'Hamis ✗' };
        } catch (err) {
          return { kind: 'error', ast, display: err.message };
        }
      }
      return { kind: 'symbolic', ast, display: 'Egyenlőtlenség', isInfo: true };
    }

    // 6. Standard Expression
    const free = collectFreeVars(ast, scope.vars);
    if (free.size === 0) {
      try {
        const val = evaluateAST(ast, scope);
        if (isMatrix(val)) {
          return { kind: 'matrix', ast, value: val, matrixValue: val, display: formatMatrixPlain(val) };
        }
        return { kind: 'value', ast, value: val, display: `= ${formatResultNumber(val)}` };
      } catch (err) {
        return { kind: 'error', ast, display: err.message };
      }
    }

    if (free.size === 1) {
      const v = Array.from(free)[0];
      return {
        kind: 'symbolic',
        ast,
        freeVar: v,
        display: v === 'x' ? 'Kifejezés (x)' : `Kifejezés (${v})`,
        isInfo: true,
        canPlot: v === 'x',
        plotExpr: v === 'x' ? raw : null
      };
    }

    return { kind: 'symbolic', ast, display: '', isInfo: true };
  }

  return {
    parse,
    evaluateAST,
    evaluateDocument,
    evaluateLine,
    differentiateAST,
    simplifyAST,
    astToString,
    formatPlainNumber,
    formatResultNumber,
    formatMatrixCell,
    formatMatrixPlain,
    isMatrix
  };
})();
