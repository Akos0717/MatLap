/**
 * MatLap Application Controller
 * Multi-page math document editor with inline math in text ($...$),
 * customizable quick-symbol ribbon, display toggles (line numbers, results, step check),
 * scroll & bottom-left tab page views, and native Windows Save/Open bridge.
 */
(function () {
  'use strict';

  const THEME_KEY = 'matlap_theme_v1';
  const SETTINGS_KEY = 'matlap_settings_v1';
  const RIBBON_KEY = 'matlap_ribbon_v1';

  const DEFAULT_SETTINGS = {
    showLineNumbers: true,
    showResults: true,
    stepCheck: true,
    confirmDelete: true,
    centerMathByDefault: false,
    showFormatBar: true,
    pageViewMode: 'scroll', // 'scroll' | 'tabs'
    zoomLevel: 100
  };

  const DEFAULT_RIBBON = [
    { label: 'a/b', insert: '/', cursor: 0, title: 'Tört (a/b)' },
    { label: 'x²', insert: '^', cursor: 0, title: 'Hatvány (x^2)' },
    { label: '√x', insert: 'sqrt()', cursor: -1, title: 'Négyzetgyök (sqrt)' },
    { label: 'π', insert: 'pi', cursor: 0, title: 'Pi (pi)' },
    { label: '±', insert: '+- ', cursor: 0, title: 'Plusz-mínusz (+-)' },
    { label: '≤', insert: '<= ', cursor: 0, title: 'Kisebb vagy egyenlő (<=)' },
    { label: '≥', insert: '>= ', cursor: 0, title: 'Nagyobb vagy egyenlő (>=)' },
    { label: '≠', insert: '!= ', cursor: 0, title: 'Nem egyenlő (!=)' },
    { label: 'd/dx', insert: 'diff(, x)', cursor: -4, title: 'Derivált: diff(kifejezés, x)' },
    { label: '∫', insert: 'int(, 0, 1)', cursor: -7, title: 'Határozott integrál: int(f(x), a, b)' },
    { label: '∑', insert: 'sum(k, 1, 10)', cursor: -1, title: 'Összegzés: sum(kifejezés, 1, n)' },
    { label: 'solve', insert: 'solve()', cursor: -1, title: 'Egyenlet vagy Ax=b megoldás' },
    { label: '[ ] Mátrix', insert: '[1, 2; 3, 4]', cursor: 0, title: '2×2 mátrix: [1, 2; 3, 4]' },
    { label: 'det', insert: 'det()', cursor: -1, title: 'Mátrix determinánsa' },
    { label: 'inv', insert: 'inv()', cursor: -1, title: 'Mátrix inverze' },
    { label: 'rref', insert: 'rref()', cursor: -1, title: 'Gauss-elimináció (RREF)' },
    { label: 'Aᵀ', insert: '^T', cursor: 0, title: 'Mátrix transzponáltja (A^T)' }
  ];

  let doc = null;
  let isDirty = false;
  let currentFilePath = '';
  let notebooksState = { root: '', notebooks: [] };
  let selectedNotebookPath = '';
  let settings = Object.assign({}, DEFAULT_SETTINGS);
  let ribbonItems = [];
  let activePageId = null;
  let focusedBlockId = null;
  let selectedBlockIds = new Set();
  let blockSelAnchorId = null;
  let blockSelCursorId = null;
  let lastScope = { vars: {}, funcs: {} };
  let graphControllers = new Map();
  let whiteboardCtrl = null;
  let selectWbToolFn = null;
  let isWhiteboardOpen = false;
  let isApplyingRemoteUpdate = false;
  let cmdSelectedIndex = 0;
  let cmdFiltered = [];

  // DOM refs
  const $appShell = document.getElementById('app-shell');
  const $docTitle = document.getElementById('doc-title');
  const $editorViewport = document.getElementById('editor-viewport');
  const $pagesStack = document.getElementById('pages-stack');
  const $pagesContainer = document.getElementById('pages-container');
  const $addPageWrap = document.getElementById('add-page-wrap');
  const $btnAddPage = document.getElementById('btn-add-page');
  const $pageTabsBar = document.getElementById('page-tabs-bar');
  const $pageTabsList = document.getElementById('page-tabs-list');
  const $btnAddPageTab = document.getElementById('btn-add-page-tab');

  const $btnZoomOut = document.getElementById('btn-zoom-out');
  const $btnZoomReset = document.getElementById('btn-zoom-reset');
  const $btnZoomIn = document.getElementById('btn-zoom-in');

  const $notebooksModal = document.getElementById('notebooks-modal');
  const $nbRootPath = document.getElementById('nb-root-path');
  const $nbFolderList = document.getElementById('nb-folder-list');
  const $nbFileList = document.getElementById('nb-file-list');
  const $nbFilesTitle = document.getElementById('nb-files-title');
  const $nbCreateForm = document.getElementById('nb-create-form');
  const $nbNewFileForm = document.getElementById('nb-new-file-form');

  const $btnViewSettings = document.getElementById('btn-view-settings');
  const $viewPopover = document.getElementById('view-popover');
  const $toggleLineNumbers = document.getElementById('toggle-line-numbers');
  const $toggleResults = document.getElementById('toggle-results');
  const $toggleStepCheck = document.getElementById('toggle-step-check');
  const $toggleConfirmDelete = document.getElementById('toggle-confirm-delete');
  const $toggleCenterMath = document.getElementById('toggle-center-math');
  const $toggleFormatBar = document.getElementById('toggle-format-bar');
  const $pageViewMode = document.getElementById('page-view-mode');

  const $formatBar = document.getElementById('format-bar');
  const $fmtFont = document.getElementById('fmt-font');
  const $fmtBold = document.getElementById('fmt-bold');
  const $fmtItalic = document.getElementById('fmt-italic');
  const $fmtUnderline = document.getElementById('fmt-underline');
  const $fmtSize = document.getElementById('fmt-size');
  const $fmtColors = document.getElementById('fmt-colors');
  const $btnColorPicker = document.getElementById('btn-color-picker');
  const $colorPopover = document.getElementById('color-popover');
  const $fmtColorIndicator = document.getElementById('fmt-color-indicator');
  const $fmtCustomColor = document.getElementById('fmt-custom-color');
  const $fmtAlignGroup = document.getElementById('fmt-align-group');
  const $fmtReset = document.getElementById('fmt-reset');

  const $confirmDeleteModal = document.getElementById('confirm-delete-modal');
  const $confirmDeleteText = document.getElementById('confirm-delete-text');
  const $chkDontAskDelete = document.getElementById('chk-dont-ask-delete');
  const $unsavedCloseModal = document.getElementById('unsaved-close-modal');
  let pendingDeleteAction = null;

  const $ribbonItems = document.getElementById('ribbon-items');
  const $ribbonModal = document.getElementById('ribbon-modal');
  const $ribbonAddForm = document.getElementById('ribbon-add-form');
  const $ribbonManageList = document.getElementById('ribbon-manage-list');

  const $statusBlockType = document.getElementById('status-block-type');
  const $statusPages = document.getElementById('status-pages');
  const $statusVars = document.getElementById('status-vars');
  const $statusMessage = document.getElementById('status-message');
  const $cmdModal = document.getElementById('cmd-modal');
  const $cmdInput = document.getElementById('cmd-input');
  const $cmdList = document.getElementById('cmd-list');
  const $shortcutsModal = document.getElementById('shortcuts-modal');
  const $toast = document.getElementById('toast');
  const $fileImport = document.getElementById('file-import');
  const $fileInsertImage = document.getElementById('file-insert-image');
  const $symbolRibbon = document.getElementById('symbol-ribbon');
  const $whiteboardView = document.getElementById('whiteboard-view');
  const $btnToggleWhiteboard = document.getElementById('btn-toggle-whiteboard');
  const $wbCanvas = document.getElementById('wb-canvas');
  const $wbStage = document.getElementById('wb-stage');
  const $wbHint = document.getElementById('wb-hint');

  function uid(prefix = 'b') {
    return prefix + '_' + Math.random().toString(36).slice(2, 10);
  }

  function hasNativeBridge() {
    return !!(window.chrome && window.chrome.webview && typeof window.chrome.webview.postMessage === 'function');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ===== Settings & Ribbon Persistence =====
  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) settings = Object.assign({}, DEFAULT_SETTINGS, JSON.parse(saved));
    } catch (_) {}
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
  }

  function applySettings() {
    $appShell.classList.toggle('hide-line-numbers', !settings.showLineNumbers);
    $appShell.classList.toggle('hide-results', !settings.showResults);

    $toggleLineNumbers.checked = settings.showLineNumbers;
    $toggleResults.checked = settings.showResults;
    $toggleStepCheck.checked = settings.stepCheck;
    $toggleConfirmDelete.checked = settings.confirmDelete !== false;
    $toggleCenterMath.checked = !!settings.centerMathByDefault;
    $toggleFormatBar.checked = settings.showFormatBar !== false;
    $formatBar.classList.toggle('hidden', settings.showFormatBar === false);

    $pageViewMode.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === settings.pageViewMode);
    });

    const isTabs = settings.pageViewMode === 'tabs';
    $pageTabsBar.classList.toggle('hidden', !isTabs);
    $addPageWrap.classList.toggle('hidden', isTabs);

    const z = Math.min(200, Math.max(60, Number(settings.zoomLevel) || 100));
    settings.zoomLevel = z;
    $pagesStack.style.zoom = String(z / 100);
    $btnZoomReset.textContent = `${z}%`;
  }

  let isViewMode = false;

  function syncViewModeInputs() {
    const $docTitleEl = document.getElementById('doc-title');
    if ($docTitleEl) {
      $docTitleEl.readOnly = isViewMode;
      $docTitleEl.tabIndex = isViewMode ? -1 : 0;
    }
    $pagesContainer.querySelectorAll('input, textarea').forEach(el => {
      el.readOnly = isViewMode;
      el.tabIndex = isViewMode ? -1 : 0;
    });
  }

  function setViewMode(enabled, silent = false) {
    isViewMode = !!enabled;
    if (isViewMode && isWhiteboardOpen) {
      setWhiteboardOpen(false);
    }
    if (isViewMode) {
      clearBlockSelection();
      if (document.activeElement && document.activeElement.matches('input, textarea')) {
        document.activeElement.blur();
      }
    }
    $appShell.classList.toggle('view-mode', isViewMode);
    const btn = document.getElementById('btn-toggle-view-mode');
    if (btn) {
      btn.classList.toggle('active', isViewMode);
      btn.textContent = isViewMode ? '✏ Szerkesztés' : '👁 Megtekintés';
      btn.title = isViewMode
        ? 'Vissza szerkesztés módba (Ctrl+E)'
        : 'Megtekintés mód — csak olvasható nézet (Ctrl+E)';
    }
    const chk = document.getElementById('toggle-view-mode');
    if (chk) chk.checked = isViewMode;
    syncViewModeInputs();
    if ($statusMessage) {
      $statusMessage.textContent = isViewMode ? 'Megtekintés mód (csak olvasható)' : 'Kész';
    }
    if (!silent) {
      showToast(isViewMode ? '👁 Megtekintés mód (csak olvasható)' : '✏ Szerkesztés mód aktív');
    }
  }

  function setZoom(pct) {
    settings.zoomLevel = Math.min(200, Math.max(60, Math.round(pct)));
    saveSettings();
    applySettings();
  }

  function loadRibbon() {
    try {
      const saved = localStorage.getItem(RIBBON_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          ribbonItems = parsed;
          return;
        }
      }
    } catch (_) {}
    ribbonItems = DEFAULT_RIBBON.map(x => Object.assign({}, x));
  }

  function saveRibbon() {
    try { localStorage.setItem(RIBBON_KEY, JSON.stringify(ribbonItems)); } catch (_) {}
  }

  let recordingRibbonIdx = -1;

  function eventToShortcutString(e, allowAltGr = false) {
    if (!e || !e.key) return null;
    const modKeys = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'Dead', 'Process', 'Unidentified']);
    if (modKeys.has(e.key)) return null;
    if (!allowAltGr && e.getModifierState && e.getModifierState('AltGraph')) return null;

    const isFnKey = /^F([2-9]|1[0-2])$/i.test(e.key);
    const hasMod = e.ctrlKey || e.altKey || e.metaKey;
    if (!hasMod && !isFnKey) return null;

    let keyName = '';
    if (e.code && e.code.startsWith('Digit')) keyName = e.code.slice(5);
    else if (e.code && e.code.startsWith('Key')) keyName = e.code.slice(3);
    else if (e.code && /^Numpad[0-9]$/.test(e.code)) keyName = 'Num' + e.code.slice(6);
    else if (isFnKey) keyName = e.key.toUpperCase();
    else if (e.key === ' ') keyName = 'Space';
    else if (e.key.length === 1) keyName = e.key.toUpperCase();
    else keyName = e.key;

    const parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    parts.push(keyName);
    return parts.join('+');
  }

  function assignRibbonShortcut(idx, shortcut) {
    if (shortcut) {
      ribbonItems.forEach((it, i) => {
        if (i !== idx && it.shortcut === shortcut) it.shortcut = '';
      });
    }
    ribbonItems[idx].shortcut = shortcut || '';
    saveRibbon();
    renderRibbon();
    renderRibbonManageList();
  }

  function renderRibbon() {
    $ribbonItems.innerHTML = '';
    ribbonItems.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.className = 'sym-btn';
      btn.dataset.idx = String(idx);
      btn.dataset.insert = item.insert;
      btn.dataset.cursor = String(item.cursor || 0);
      btn.textContent = item.label;
      if (item.shortcut) {
        const kbd = document.createElement('span');
        kbd.className = 'sym-kbd';
        kbd.textContent = item.shortcut;
        btn.appendChild(kbd);
      }
      btn.title = (item.title || item.insert) + (item.shortcut ? ` (${item.shortcut})` : '');
      $ribbonItems.appendChild(btn);
    });
  }

  function renderRibbonManageList() {
    $ribbonManageList.innerHTML = '';
    ribbonItems.forEach((item, idx) => {
      const isRec = recordingRibbonIdx === idx;
      const scText = isRec ? 'Nyomj gombot…' : (item.shortcut || '+ Gyorsgomb');
      const scClass = 'ribbon-shortcut-btn' + (isRec ? ' recording' : (item.shortcut ? ' has-shortcut' : ''));
      const row = document.createElement('div');
      row.className = 'ribbon-manage-item';
      row.innerHTML = `
        <div class="ribbon-manage-left">
          <span class="ribbon-preview-pill">${escapeHtml(item.label)}</span>
          <span class="ribbon-manage-code">${escapeHtml(item.insert)}</span>
        </div>
        <div class="ribbon-manage-actions">
          <button type="button" class="${scClass}" data-act="shortcut" title="Kattints és nyomj le egy billentyűkombinációt (pl. Alt+1). Backspace: törlés">${escapeHtml(scText)}</button>
          <button type="button" class="icon-btn" data-act="up" title="Feljebb">↑</button>
          <button type="button" class="icon-btn" data-act="down" title="Lejjebb">↓</button>
          <button type="button" class="icon-btn" data-act="del" title="Törlés">✕</button>
        </div>
      `;
      row.querySelector('[data-act="shortcut"]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        recordingRibbonIdx = (recordingRibbonIdx === idx) ? -1 : idx;
        renderRibbonManageList();
      });
      row.querySelector('[data-act="up"]').addEventListener('click', () => {
        if (idx === 0) return;
        recordingRibbonIdx = -1;
        const tmp = ribbonItems[idx - 1];
        ribbonItems[idx - 1] = ribbonItems[idx];
        ribbonItems[idx] = tmp;
        saveRibbon(); renderRibbon(); renderRibbonManageList();
      });
      row.querySelector('[data-act="down"]').addEventListener('click', () => {
        if (idx === ribbonItems.length - 1) return;
        recordingRibbonIdx = -1;
        const tmp = ribbonItems[idx + 1];
        ribbonItems[idx + 1] = ribbonItems[idx];
        ribbonItems[idx] = tmp;
        saveRibbon(); renderRibbon(); renderRibbonManageList();
      });
      row.querySelector('[data-act="del"]').addEventListener('click', () => {
        recordingRibbonIdx = -1;
        ribbonItems.splice(idx, 1);
        saveRibbon(); renderRibbon(); renderRibbonManageList();
      });
      $ribbonManageList.appendChild(row);
    });
  }

  // ===== Document Model =====
  function createStarterDoc() {
    return {
      format: 'matlap',
      version: 2,
      id: 'doc_' + Date.now(),
      title: 'MatLap Jegyzet',
      updatedAt: Date.now(),
      pages: [
        {
          id: uid('p'),
          name: '1. lap',
          blocks: [
            { id: uid(), type: 'heading', content: '1. Természetes matek bevitel & szövegbe ágyazott képletek' },
            { id: uid(), type: 'text', content: 'Szövegbe is írhatsz matekot dollárjelek közé: pl. $f(x) = x^2 - 4x + 3$, törtek $(a+b)/2$ vagy gyök $sqrt(a^2 + b^2)$!' },
            { id: uid(), type: 'math', content: '(3/4 + 5/6) * 12' },
            { id: uid(), type: 'math', content: '2(x + 3) = 14' },
            { id: uid(), type: 'math', content: '2x + 6 = 14' },
            { id: uid(), type: 'math', content: '2x = 8' },
            { id: uid(), type: 'math', content: 'x = 4' },
            { id: uid(), type: 'heading', content: '2. Változók, deriválás és integrál' },
            { id: uid(), type: 'math', content: 'a = 5' },
            { id: uid(), type: 'math', content: 'b = 12' },
            { id: uid(), type: 'math', content: 'c = sqrt(a^2 + b^2)' },
            { id: uid(), type: 'math', content: 'diff(x^3 - 3x^2 + 2x, x)' },
            { id: uid(), type: 'math', content: 'int(x^2, 0, 3)' }
          ]
        },
        {
          id: uid('p'),
          name: 'Mátrixok',
          blocks: [
            { id: uid(), type: 'heading', content: '3. Mátrixok és függvénygrafikon' },
            { id: uid(), type: 'text', content: 'Mátrixokat $[1, 2; 3, 4]$ formában is beírhatsz. A felső ⚙ Nézet menüben átválthatsz a bal alsó lapfül-nézetre is!' },
            { id: uid(), type: 'math', content: 'A = [2, 1; 5, 3]' },
            { id: uid(), type: 'math', content: 'det(A)' },
            { id: uid(), type: 'math', content: 'inv(A)' },
            { id: uid(), type: 'math', content: 'f(x) = x^2 - 4x + 3' },
            { id: uid(), type: 'graph', content: 'f(x); 2x - 4' }
          ]
        }
      ]
    };
  }

  function normalizeDoc(raw) {
    if (!raw || typeof raw !== 'object') return createStarterDoc();
    let pages = [];
    if (Array.isArray(raw.pages) && raw.pages.length > 0) {
      pages = raw.pages.map((p, idx) => ({
        id: p.id || uid('p'),
        name: p.name || `${idx + 1}. lap`,
        blocks: Array.isArray(p.blocks) && p.blocks.length > 0
          ? p.blocks.map(b => ({
              id: b.id || uid(),
              type: b.type || 'math',
              content: b.content || '',
              style: b.style ? Object.assign({}, b.style) : undefined,
              widthPct: b.widthPct,
              caption: b.caption,
              table: b.table ? JSON.parse(JSON.stringify(b.table)) : undefined
            }))
          : [{ id: uid(), type: 'math', content: '' }]
      }));
    } else if (Array.isArray(raw.blocks) && raw.blocks.length > 0) {
      pages = [{
        id: uid('p'),
        name: '1. lap',
        blocks: raw.blocks.map(b => ({
          id: b.id || uid(),
          type: b.type || 'math',
          content: b.content || '',
          style: b.style ? Object.assign({}, b.style) : undefined,
          widthPct: b.widthPct,
          caption: b.caption,
          table: b.table ? JSON.parse(JSON.stringify(b.table)) : undefined
        }))
      }];
    } else {
      pages = [{ id: uid('p'), name: '1. lap', blocks: [{ id: uid(), type: 'math', content: '' }] }];
    }
    return {
      format: 'matlap',
      version: 2,
      id: raw.id || ('doc_' + Date.now()),
      title: raw.title || 'MatLap Jegyzet',
      updatedAt: raw.updatedAt || Date.now(),
      pages,
      board: raw.board || null
    };
  }

  function createBlankDoc() {
    return {
      format: 'matlap',
      version: 2,
      id: 'doc_' + Date.now(),
      title: 'Névtelen jegyzet',
      updatedAt: Date.now(),
      pages: [
        {
          id: uid('p'),
          name: '1. lap',
          blocks: [
            { id: uid(), type: 'math', content: '' }
          ]
        }
      ]
    };
  }

  const SESSION_KEY = 'matlap_session_state_v1';

  function saveSessionState() {
    try {
      if (whiteboardCtrl && isWhiteboardOpen) doc.board = whiteboardCtrl.getData();
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        doc,
        currentFilePath,
        activePageId,
        isWhiteboardOpen,
        isDirty
      }));
    } catch (_) {}
  }

  function loadDoc() {
    // On F5 / reload within the same running window, restore the previously opened document!
    // On a fresh launch of MatLap.exe, sessionStorage is empty -> starts with a clean blank doc.
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const st = JSON.parse(raw);
        if (st && st.doc) {
          doc = normalizeDoc(st.doc);
          currentFilePath = st.currentFilePath || '';
          activePageId = (st.activePageId && doc.pages.some(p => p.id === st.activePageId))
            ? st.activePageId
            : doc.pages[0].id;
          focusedBlockId = doc.pages[0]?.blocks[0]?.id || null;
          setDirty(!!st.isDirty);
          return !!st.isWhiteboardOpen;
        }
      }
    } catch (_) {}

    doc = createBlankDoc();
    activePageId = doc.pages[0].id;
    focusedBlockId = doc.pages[0].blocks[0].id;
    setDirty(false);
    return false;
  }

  function setDirty(flag) {
    isDirty = !!flag;
    if (isDirty) {
      $statusMessage.textContent = '● Nem mentett változtatások';
    }
    if (hasNativeBridge()) {
      window.chrome.webview.postMessage(isDirty ? 'DIRTY:1' : 'DIRTY:0');
    }
  }

  function persistLocal(markDirty = true) {
    doc.updatedAt = Date.now();
    if (markDirty) setDirty(true);
    saveSessionState();
    if (!isApplyingRemoteUpdate && window.MatLapCollab && window.MatLapCollab.isConnected()) {
      window.MatLapCollab.sendDocUpdate({
        title: doc.title,
        pages: doc.pages,
        board: doc.board || null
      });
    }
  }

  function getAllBlocks() {
    const all = [];
    doc.pages.forEach(page => {
      page.blocks.forEach(b => all.push({ page, block: b }));
    });
    return all;
  }

  function findBlockLocation(blockId) {
    for (let pi = 0; pi < doc.pages.length; pi++) {
      const page = doc.pages[pi];
      const bi = page.blocks.findIndex(b => b.id === blockId);
      if (bi !== -1) return { pageIndex: pi, page, blockIndex: bi, block: page.blocks[bi] };
    }
    return null;
  }

  function ensureActivePage() {
    if (!doc.pages.some(p => p.id === activePageId)) {
      activePageId = doc.pages[0].id;
    }
  }

  function showToast(msg) {
    $toast.textContent = msg;
    $toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => $toast.classList.add('hidden'), 2400);
  }

  // ===== Inline Math ($...$) & Inline Rich Formatting inside Text Blocks =====
  function formatPlainFragment(str) {
    let html = escapeHtml(str);
    // Custom inline tags: {color:#hex|...}, {size:20|...}, {font:Georgia|...}
    for (let pass = 0; pass < 4; pass++) {
      const next = html
        .replace(/\{color:(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\|([^{}]+)\}/g, '<span style="color:$1">$2</span>')
        .replace(/\{size:(\d{1,2})\|([^{}]+)\}/g, '<span style="font-size:$1px">$2</span>')
        .replace(/\{font:([a-zA-Z0-9 _-]+)\|([^{}]+)\}/g, '<span style="font-family:\'$1\', sans-serif">$2</span>');
      if (next === html) break;
      html = next;
    }
    html = html
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<u>$1</u>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return html;
  }

  function renderRichTextHtml(raw) {
    const text = raw || '';
    if (!text.trim()) return '';
    // Split on $...$ first so inline math is never touched by text formatting regexes
    const parts = text.split(/(\$[^$\n]+\$)/g);
    return parts.map(part => {
      if (part.length >= 2 && part.startsWith('$') && part.endsWith('$')) {
        const expr = part.slice(1, -1).trim();
        if (!expr) return '';
        return `<span class="inline-math">${window.MatLapRenderer.renderMathHtml(expr)}</span>`;
      }
      return formatPlainFragment(part);
    }).join('');
  }

  function updateTextPreviewEl(el, content) {
    if (!content || !content.trim()) {
      el.className = 'text-rendered placeholder';
      el.textContent = 'Magyarázat, megjegyzés (matekhoz használj $...$-t)...';
    } else {
      el.className = 'text-rendered';
      el.innerHTML = renderRichTextHtml(content);
    }
  }

  // ===== Document & Page Actions =====
  function createNewDoc() {
    currentFilePath = '';
    if (hasNativeBridge()) window.chrome.webview.postMessage('CLEAR_PATH');
    doc = {
      format: 'matlap',
      version: 2,
      id: 'doc_' + Date.now(),
      title: 'Új matek jegyzet',
      updatedAt: Date.now(),
      pages: [
        {
          id: uid('p'),
          name: '1. lap',
          blocks: [
            { id: uid(), type: 'heading', content: 'Új feladat' },
            { id: uid(), type: 'math', content: '' }
          ]
        }
      ]
    };
    activePageId = doc.pages[0].id;
    focusedBlockId = doc.pages[0].blocks[1].id;
    persistLocal(false);
    setDirty(false);
    renderAll();
    focusBlockInput(focusedBlockId);
    $statusMessage.textContent = 'Új dokumentum';
  }

  function addNewPage() {
    const firstBlock = { id: uid(), type: 'math', content: '' };
    const newPage = {
      id: uid('p'),
      name: `${doc.pages.length + 1}. lap`,
      blocks: [firstBlock]
    };
    doc.pages.push(newPage);
    activePageId = newPage.id;
    focusedBlockId = firstBlock.id;
    persistLocal();
    renderAll();
    focusBlockInput(firstBlock.id);

    if (settings.pageViewMode === 'scroll') {
      const pageEl = $pagesContainer.querySelector(`.paper-sheet[data-page-id="${newPage.id}"]`);
      if (pageEl) pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function removePage(pageId) {
    if (doc.pages.length <= 1) return;
    const idx = doc.pages.findIndex(p => p.id === pageId);
    if (idx === -1) return;
    doc.pages.splice(idx, 1);
    const targetPage = doc.pages[Math.max(0, idx - 1)];
    activePageId = targetPage.id;
    const lastBlock = targetPage.blocks[targetPage.blocks.length - 1];
    focusedBlockId = lastBlock ? lastBlock.id : null;
    persistLocal();
    renderAll();
    if (focusedBlockId) focusBlockInput(focusedBlockId);
  }

  // ===== Rendering =====
  function renderAll() {
    ensureActivePage();
    applySettings();
    $docTitle.value = doc.title;
    $statusPages.textContent = `${doc.pages.length} lap`;
    renderPages();
    renderPageTabs();
    recalculateAll();
  }

  function renderPageTabs() {
    $pageTabsList.innerHTML = '';
    if (settings.pageViewMode !== 'tabs') return;

    doc.pages.forEach((page, idx) => {
      const tab = document.createElement('div');
      tab.className = 'page-tab' + (page.id === activePageId ? ' active' : '');
      tab.dataset.pageId = page.id;
      tab.setAttribute('role', 'tab');
      tab.title = 'Kattints a váltáshoz · Dupla kattintás: átnevezés';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = page.name || `${idx + 1}. lap`;
      tab.appendChild(nameSpan);

      const startTabRename = (e) => {
        if (e) e.stopPropagation();
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = page.name || `${idx + 1}. lap`;
        inp.style.width = '96px';
        inp.style.fontSize = '12px';
        inp.style.border = '1px solid var(--accent)';
        inp.style.borderRadius = '4px';
        inp.style.padding = '1px 5px';
        inp.style.background = 'var(--bg-surface)';
        inp.style.color = 'var(--text-primary)';
        inp.style.outline = 'none';
        nameSpan.replaceWith(inp);
        inp.focus();
        inp.select();
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          page.name = inp.value.trim() || `${idx + 1}. lap`;
          persistLocal();
          renderPages();
          renderPageTabs();
          recalculateAll();
        };
        inp.addEventListener('click', (ev) => ev.stopPropagation());
        inp.addEventListener('blur', finish);
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); finish(); }
          if (ev.key === 'Escape') { inp.value = page.name || `${idx + 1}. lap`; finish(); }
        });
      };

      // Double-click tab to rename inline
      tab.addEventListener('dblclick', startTabRename);

      if (doc.pages.length > 1) {
        const closeBtn = document.createElement('button');
        closeBtn.className = 'page-tab-close';
        closeBtn.textContent = '✕';
        closeBtn.title = 'Lap törlése';
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          removePage(page.id);
        });
        tab.appendChild(closeBtn);
      }

      tab.addEventListener('click', () => {
        if (activePageId === page.id) return;
        activePageId = page.id;
        focusedBlockId = page.blocks[0] ? page.blocks[0].id : null;
        renderAll();
      });

      $pageTabsList.appendChild(tab);
    });
  }

  function renderPages() {
    $pagesContainer.innerHTML = '';
    graphControllers.clear();

    const pagesToShow = settings.pageViewMode === 'tabs'
      ? doc.pages.filter(p => p.id === activePageId)
      : doc.pages;

    pagesToShow.forEach((page) => {
      const pageIndex = doc.pages.indexOf(page);
      const sheet = document.createElement('section');
      sheet.className = 'paper-sheet';
      sheet.dataset.pageId = page.id;

      // Page Header with inline rename
      const header = document.createElement('div');
      header.className = 'page-header';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'page-title-group';

      const label = document.createElement('span');
      label.className = 'page-title-label';
      label.textContent = page.name || `${pageIndex + 1}. lap`;
      label.title = 'Kattints a lap átnevezéséhez';

      const startRename = () => {
        if (isViewMode) return;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'page-rename-input';
        inp.value = page.name || `${pageIndex + 1}. lap`;
        titleGroup.innerHTML = '';
        titleGroup.appendChild(inp);
        inp.focus();
        inp.select();
        let done = false;
        const commit = () => {
          if (done) return;
          done = true;
          page.name = inp.value.trim() || `${pageIndex + 1}. lap`;
          persistLocal();
          renderPages();
          renderPageTabs();
          recalculateAll();
        };
        inp.addEventListener('blur', commit);
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
          if (ev.key === 'Escape') { inp.value = page.name || `${pageIndex + 1}. lap`; commit(); }
        });
      };

      label.addEventListener('click', startRename);
      titleGroup.appendChild(label);
      header.appendChild(titleGroup);

      if (doc.pages.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.className = 'page-del-btn';
        delBtn.textContent = '✕ Lap törlése';
        delBtn.title = 'Lap eltávolítása';
        delBtn.addEventListener('click', () => removePage(page.id));
        header.appendChild(delBtn);
      }
      sheet.appendChild(header);

      const blocksWrap = document.createElement('div');
      blocksWrap.className = 'blocks-container';

      page.blocks.forEach((block, blockIndex) => {
        const row = buildBlockRow(page, block, blockIndex);
        blocksWrap.appendChild(row);
      });
      sheet.appendChild(blocksWrap);

      const tail = document.createElement('div');
      tail.className = 'paper-tail';
      tail.innerHTML = '<span>+ Új sor erre a lapra...</span>';
      tail.addEventListener('click', () => {
        const last = page.blocks[page.blocks.length - 1];
        if (last && last.type === 'math' && !last.content.trim()) {
          focusBlockInput(last.id);
        } else {
          insertBlockAfter(last ? last.id : null, 'math', '', page.id);
        }
      });
      sheet.appendChild(tail);

      $pagesContainer.appendChild(sheet);
    });
    if (isViewMode) syncViewModeInputs();
  }

  function getEffectiveAlign(block) {
    if (block.style && block.style.align) return block.style.align;
    if (block.type === 'math' && settings.centerMathByDefault) return 'center';
    return 'left';
  }

  function applyBlockStyleToRow(row, block) {
    const st = block.style || {};
    const align = getEffectiveAlign(block);
    row.classList.remove('align-left', 'align-center', 'align-right', 'fmt-bold', 'fmt-italic', 'fmt-underline');
    row.classList.add('align-' + align);
    if (st.bold) row.classList.add('fmt-bold');
    if (st.italic) row.classList.add('fmt-italic');
    if (st.underline) row.classList.add('fmt-underline');

    const targets = row.querySelectorAll('.text-rendered, .text-input, .math-rendered');
    targets.forEach(el => {
      el.style.fontSize = st.size ? `${st.size}px` : '';
      el.style.color = st.color || '';
      el.style.fontFamily = st.font ? `'${st.font}', sans-serif` : '';
    });
  }

  function syncFormatBar() {
    const loc = focusedBlockId ? findBlockLocation(focusedBlockId) : null;
    const block = loc ? loc.block : null;
    const st = (block && block.style) || {};
    const align = block ? getEffectiveAlign(block) : 'left';

    $fmtBold.classList.toggle('active', !!st.bold);
    $fmtItalic.classList.toggle('active', !!st.italic);
    $fmtUnderline.classList.toggle('active', !!st.underline);
    $fmtSize.value = st.size ? String(st.size) : '';
    $fmtFont.value = st.font || '';
    $fmtColorIndicator.style.background = st.color || 'var(--text-primary)';
    if (st.color && /^#[0-9a-fA-F]{6}$/.test(st.color)) $fmtCustomColor.value = st.color;

    $fmtColors.querySelectorAll('.color-swatch').forEach(dot => {
      dot.classList.toggle('active', (dot.dataset.color || '') === (st.color || ''));
    });

    $fmtAlignGroup.querySelectorAll('.fmt-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.align === align);
    });
  }

  function getStyleTargetBlocks() {
    const ids = selectedBlockIds.size > 0
      ? Array.from(selectedBlockIds)
      : (focusedBlockId ? [focusedBlockId] : []);
    const blocks = [];
    ids.forEach(id => {
      const loc = findBlockLocation(id);
      if (loc) blocks.push(loc.block);
    });
    return blocks;
  }

  // Wrap selected text inside a Text block with inline formatting; returns true if handled on selection
  function wrapTextSelection(prefix, suffix) {
    if (selectedBlockIds.size > 1) return false;
    if (!focusedBlockId) return false;
    const loc = findBlockLocation(focusedBlockId);
    if (!loc || loc.block.type !== 'text') return false;
    const row = $pagesContainer.querySelector(`.block-row[data-id="${loc.block.id}"]`);
    const ta = row && row.querySelector('textarea.text-input');
    if (!ta) return false;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (start === null || end === null || start === end) return false;

    const selected = ta.value.slice(start, end);
    const wrapped = prefix + selected + suffix;
    ta.value = ta.value.slice(0, start) + wrapped + ta.value.slice(end);
    ta.focus();
    ta.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function applyBold() {
    if (wrapTextSelection('**', '**')) return;
    const targets = getStyleTargetBlocks();
    const nextVal = !targets.every(b => !!(b.style && b.style.bold));
    updateFocusedBlockStyle(s => { s.bold = nextVal; });
  }

  function applyItalic() {
    if (wrapTextSelection('*', '*')) return;
    const targets = getStyleTargetBlocks();
    const nextVal = !targets.every(b => !!(b.style && b.style.italic));
    updateFocusedBlockStyle(s => { s.italic = nextVal; });
  }

  function applyUnderline() {
    if (wrapTextSelection('__', '__')) return;
    const targets = getStyleTargetBlocks();
    const nextVal = !targets.every(b => !!(b.style && b.style.underline));
    updateFocusedBlockStyle(s => { s.underline = nextVal; });
  }

  function applyColor(color) {
    $fmtColorIndicator.style.background = color || 'var(--text-primary)';
    if (color && wrapTextSelection(`{color:${color}|`, '}')) return;
    updateFocusedBlockStyle(s => { s.color = color || ''; });
  }

  function applyFontSize(px) {
    const val = parseInt(px, 10);
    if (Number.isFinite(val) && val >= 8 && val <= 72) {
      if (wrapTextSelection(`{size:${val}|`, '}')) return;
      updateFocusedBlockStyle(s => { s.size = val; });
    } else {
      updateFocusedBlockStyle(s => { s.size = null; });
    }
  }

  function applyFontFamily(font) {
    if (font && wrapTextSelection(`{font:${font}|`, '}')) return;
    updateFocusedBlockStyle(s => { s.font = font || ''; });
  }

  function updateFocusedBlockStyle(mutator) {
    const targets = getStyleTargetBlocks();
    if (targets.length === 0) return;
    targets.forEach(block => {
      if (!block.style) block.style = {};
      mutator(block.style, block);
      const row = $pagesContainer.querySelector(`.block-row[data-id="${block.id}"]`);
      if (row) applyBlockStyleToRow(row, block);
    });
    persistLocal();
    syncFormatBar();
  }

  // ===== Reorder Single or Multiple Blocks (Alt+Up/Down & Drag-and-Drop) =====
  let draggingBlockIds = [];
  let dropTargetInfo = null; // { pageId, blockId, position: 'before' | 'after' }

  function moveBlocksByKeyboard(direction) {
    // Determine which blocks to move: multi-selection if active, else focused block
    const idsToMove = selectedBlockIds.size > 0
      ? new Set(selectedBlockIds)
      : (focusedBlockId ? new Set([focusedBlockId]) : new Set());
    if (idsToMove.size === 0) return;

    let movedAny = false;
    doc.pages.forEach(page => {
      const blocks = page.blocks;
      if (direction < 0) {
        // Move up
        for (let i = 1; i < blocks.length; i++) {
          if (idsToMove.has(blocks[i].id) && !idsToMove.has(blocks[i - 1].id)) {
            const tmp = blocks[i - 1];
            blocks[i - 1] = blocks[i];
            blocks[i] = tmp;
            movedAny = true;
          }
        }
      } else {
        // Move down
        for (let i = blocks.length - 2; i >= 0; i--) {
          if (idsToMove.has(blocks[i].id) && !idsToMove.has(blocks[i + 1].id)) {
            const tmp = blocks[i + 1];
            blocks[i + 1] = blocks[i];
            blocks[i] = tmp;
            movedAny = true;
          }
        }
      }
    });

    if (movedAny) {
      persistLocal();
      renderPages();
      recalculateAll();
      updateSelectedBlocksUI();
      if (selectedBlockIds.size === 0 && focusedBlockId) {
        focusBlockInput(focusedBlockId);
      }
    }
  }

  function clearDropIndicators() {
    $pagesContainer.querySelectorAll('.block-row.drop-before, .block-row.drop-after').forEach(r => {
      r.classList.remove('drop-before', 'drop-after');
    });
  }

  function performBlockDrop(idsArray, targetPageId, targetBlockId, position) {
    if (isViewMode) return;
    const idSet = new Set(idsArray);
    if (idSet.size === 0 || idSet.has(targetBlockId)) return;

    // Extract moving blocks in document order
    const movingBlocks = [];
    doc.pages.forEach(page => {
      const remaining = [];
      page.blocks.forEach(b => {
        if (idSet.has(b.id)) movingBlocks.push(b);
        else remaining.push(b);
      });
      page.blocks = remaining;
    });
    if (movingBlocks.length === 0) return;

    // Insert into target page before/after targetBlockId
    const targetPage = doc.pages.find(p => p.id === targetPageId) || doc.pages[0];
    let idx = targetPage.blocks.findIndex(b => b.id === targetBlockId);
    if (idx === -1) idx = targetPage.blocks.length;
    else if (position === 'after') idx += 1;
    targetPage.blocks.splice(idx, 0, ...movingBlocks);

    // Ensure no page is completely empty
    doc.pages.forEach(page => {
      if (page.blocks.length === 0) page.blocks.push({ id: uid(), type: 'math', content: '' });
    });

    persistLocal();
    renderPages();
    recalculateAll();
    updateSelectedBlocksUI();
  }

  function buildBlockRow(page, block, index) {
    const row = document.createElement('div');
    row.className = `block-row block-${block.type}` +
      (block.id === focusedBlockId ? ' focused' : '') +
      (selectedBlockIds.has(block.id) ? ' block-selected' : '');
    row.dataset.id = block.id;
    row.dataset.pageId = page.id;

    const gutter = document.createElement('div');
    gutter.className = 'block-gutter';
    gutter.textContent = index + 1;
    row.appendChild(gutter);

    // Drag-and-drop handle (moves single block OR all selected blocks together!)
    const handle = document.createElement('div');
    handle.className = 'block-drag-handle';
    handle.textContent = '⋮⋮';
    handle.title = 'Húzd a sorrend cseréjéhez (vagy Alt+↑ / Alt+↓)';
    handle.draggable = true;

    handle.addEventListener('mousedown', (e) => e.stopPropagation());
    handle.addEventListener('dragstart', (e) => {
      if (selectedBlockIds.has(block.id) && selectedBlockIds.size > 1) {
        draggingBlockIds = Array.from(selectedBlockIds);
      } else {
        draggingBlockIds = [block.id];
      }
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggingBlockIds.join(','));
      row.style.opacity = '0.45';
    });
    handle.addEventListener('dragend', () => {
      row.style.opacity = '';
      draggingBlockIds = [];
      dropTargetInfo = null;
      clearDropIndicators();
    });
    row.appendChild(handle);

    row.addEventListener('dragover', (e) => {
      if (draggingBlockIds.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (draggingBlockIds.includes(block.id)) return;
      const rect = row.getBoundingClientRect();
      const pos = (e.clientY - rect.top) < rect.height / 2 ? 'before' : 'after';
      clearDropIndicators();
      row.classList.add(pos === 'before' ? 'drop-before' : 'drop-after');
      dropTargetInfo = { pageId: page.id, blockId: block.id, position: pos };
    });

    row.addEventListener('drop', (e) => {
      if (draggingBlockIds.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const ids = draggingBlockIds.slice();
      const info = dropTargetInfo;
      draggingBlockIds = [];
      dropTargetInfo = null;
      clearDropIndicators();
      if (info) performBlockDrop(ids, info.pageId, info.blockId, info.position);
    });

    if (block.type === 'heading') {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input';
      input.value = block.content;
      input.placeholder = 'Fejezetcím...';
      input.addEventListener('focus', () => setFocusedBlock(block.id));
      input.addEventListener('input', () => {
        block.content = input.value;
        persistLocal();
      });
      input.addEventListener('keydown', (e) => handleBlockKeydown(e, block, input));
      row.appendChild(input);
    } else if (block.type === 'text') {
      const rendered = document.createElement('div');
      rendered.className = 'text-rendered';
      updateTextPreviewEl(rendered, block.content);

      const ta = document.createElement('textarea');
      ta.className = 'text-input';
      ta.rows = 1;
      ta.value = block.content;
      ta.placeholder = 'Magyarázat... (beágyazott matekhoz használj $...$-t, pl. $x^2 + 1$)';
      const autoResize = () => {
        ta.style.height = 'auto';
        ta.style.height = Math.max(24, ta.scrollHeight) + 'px';
      };

      rendered.addEventListener('click', () => {
        if (isViewMode) return;
        setFocusedBlock(block.id);
        ta.focus();
        requestAnimationFrame(autoResize);
      });

      ta.addEventListener('focus', () => {
        setFocusedBlock(block.id);
        requestAnimationFrame(autoResize);
      });
      ta.addEventListener('input', () => {
        block.content = ta.value;
        updateTextPreviewEl(rendered, ta.value);
        autoResize();
        persistLocal();
      });
      ta.addEventListener('keydown', (e) => handleBlockKeydown(e, block, ta));

      row.appendChild(rendered);
      row.appendChild(ta);
      requestAnimationFrame(autoResize);
    } else if (block.type === 'math') {
      const main = document.createElement('div');
      main.className = 'math-block-main';

      const left = document.createElement('div');
      left.className = 'math-left';

      const rendered = document.createElement('div');
      rendered.className = 'math-rendered';
      rendered.dataset.role = 'rendered';
      updateMathPreviewEl(rendered, block.content);

      const inputWrap = document.createElement('div');
      inputWrap.className = 'math-input-wrap';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'math-input';
      input.value = block.content;
      input.placeholder = 'Írj képletet, egyenletet, mátrixot (pl. 2x + 5 = 17, A = [1,2;3,4], a/b)...';
      input.autocomplete = 'off';
      input.spellcheck = false;

      rendered.addEventListener('click', () => {
        if (isViewMode) return;
        setFocusedBlock(block.id);
        input.focus();
      });

      input.addEventListener('focus', () => setFocusedBlock(block.id));
      input.addEventListener('input', () => {
        const val = input.value;
        if (val === '# ') {
          block.type = 'heading';
          block.content = '';
          persistLocal();
          renderPages();
          recalculateAll();
          focusBlockInput(block.id);
          return;
        }
        if (val === '" ' || val === '// ' || val === '> ') {
          block.type = 'text';
          block.content = '';
          persistLocal();
          renderPages();
          recalculateAll();
          focusBlockInput(block.id);
          return;
        }
        block.content = val;
        updateMathPreviewEl(rendered, val);
        persistLocal();
        recalculateAll();
      });
      input.addEventListener('keydown', (e) => handleBlockKeydown(e, block, input));

      inputWrap.appendChild(input);
      left.appendChild(rendered);
      left.appendChild(inputWrap);

      const right = document.createElement('div');
      right.className = 'math-right';
      right.dataset.role = 'right';

      main.appendChild(left);
      main.appendChild(right);
      row.appendChild(main);
    } else if (block.type === 'graph') {
      const toolbar = document.createElement('div');
      toolbar.className = 'graph-toolbar';

      const exprInput = document.createElement('input');
      exprInput.type = 'text';
      exprInput.className = 'graph-expr-input';
      exprInput.value = block.content;
      exprInput.placeholder = 'Függvények pontosvesszővel elválasztva, pl. x^2 - 4x + 3; sin(x)';

      const btnZoomIn = makeSmallBtn('+', 'Nagyítás');
      const btnZoomOut = makeSmallBtn('−', 'Kicsinyítés');
      const btnReset = makeSmallBtn('⌖', 'Középre állítás');
      const btnRemove = makeSmallBtn('✕', 'Grafikon törlése');

      toolbar.appendChild(exprInput);
      toolbar.appendChild(btnZoomIn);
      toolbar.appendChild(btnZoomOut);
      toolbar.appendChild(btnReset);
      toolbar.appendChild(btnRemove);

      const wrap = document.createElement('div');
      wrap.className = 'graph-canvas-wrap';

      const canvas = document.createElement('canvas');
      canvas.className = 'graph-canvas';

      const coords = document.createElement('div');
      coords.className = 'graph-coords';
      coords.textContent = 'Görgetés: zoom · Húzás: mozgatás';

      wrap.appendChild(canvas);
      wrap.appendChild(coords);

      row.appendChild(toolbar);
      row.appendChild(wrap);

      const ctrl = window.MatLapGrapher.attachGraph(
        canvas,
        coords,
        () => block.content,
        () => lastScope
      );
      graphControllers.set(block.id, ctrl);

      exprInput.addEventListener('focus', () => setFocusedBlock(block.id));
      exprInput.addEventListener('input', () => {
        block.content = exprInput.value;
        persistLocal();
        ctrl.draw();
      });
      exprInput.addEventListener('keydown', (e) => handleBlockKeydown(e, block, exprInput));

      btnZoomIn.addEventListener('click', () => ctrl.zoomIn());
      btnZoomOut.addEventListener('click', () => ctrl.zoomOut());
      btnReset.addEventListener('click', () => ctrl.reset());
      btnRemove.addEventListener('click', () => removeBlock(block.id));

      requestAnimationFrame(() => ctrl.draw());
    } else if (block.type === 'image') {
      const tb = document.createElement('div');
      tb.className = 'img-block-toolbar';
      const pct = block.widthPct || 80;
      tb.innerHTML = `
        <label style="display:inline-flex;align-items:center;gap:6px;">
          <span>Méret:</span>
          <input type="range" min="20" max="100" value="${pct}" style="width:110px;accent-color:var(--accent);">
          <span class="img-pct-val">${pct}%</span>
        </label>
        <button class="icon-btn" title="Kép törlése">✕</button>
      `;

      const wrap = document.createElement('div');
      wrap.className = 'img-block-wrap';

      const img = document.createElement('img');
      img.className = 'img-block-el';
      img.src = block.content;
      img.style.width = `${pct}%`;
      img.alt = block.caption || 'Beszúrt kép';
      img.addEventListener('click', () => setFocusedBlock(block.id));

      const cap = document.createElement('input');
      cap.type = 'text';
      cap.className = 'img-caption-input';
      cap.value = block.caption || '';
      cap.placeholder = 'Képaláírás (opcionális)...';
      cap.addEventListener('focus', () => setFocusedBlock(block.id));
      cap.addEventListener('input', () => { block.caption = cap.value; persistLocal(); });

      const slider = tb.querySelector('input[type="range"]');
      const pctVal = tb.querySelector('.img-pct-val');
      slider.addEventListener('input', () => {
        block.widthPct = parseInt(slider.value, 10);
        img.style.width = `${block.widthPct}%`;
        pctVal.textContent = `${block.widthPct}%`;
        persistLocal();
      });
      tb.querySelector('button').addEventListener('click', () => removeBlock(block.id));

      wrap.appendChild(img);
      wrap.appendChild(cap);
      row.appendChild(tb);
      row.appendChild(wrap);
    } else if (block.type === 'table') {
      if (!block.table || !Array.isArray(block.table.rows) || block.table.rows.length === 0) {
        block.table = { rows: [['x', 'f(x)', 'Megjegyzés'], ['0', '', ''], ['1', '', '']], aligns: [] };
      }
      if (!Array.isArray(block.table.aligns)) block.table.aligns = [];
      let activeCell = { r: 0, c: 0 };

      const getCellAlign = (r, c) => (block.table.aligns[r] && block.table.aligns[r][c]) || 'left';
      const setCellAlign = (r, c, al) => {
        if (!block.table.aligns[r]) block.table.aligns[r] = [];
        block.table.aligns[r][c] = al;
        persistLocal();
        const targetInp = table.querySelector(`input[data-r="${r}"][data-c="${c}"]`);
        if (targetInp) targetInp.style.textAlign = al;
      };

      const tb = document.createElement('div');
      tb.className = 'table-toolbar';
      const btnAddRow = makeTableBtn('+ Sor', () => {
        const cols = block.table.rows[0].length;
        block.table.rows.push(new Array(cols).fill(''));
        persistLocal(); renderPages(); recalculateAll();
      });
      const btnDelRow = makeTableBtn('− Sor', () => {
        if (block.table.rows.length > 1) {
          block.table.rows.pop();
          persistLocal(); renderPages(); recalculateAll();
        }
      });
      const btnAddCol = makeTableBtn('+ Oszlop', () => {
        block.table.rows.forEach(r => r.push(''));
        persistLocal(); renderPages(); recalculateAll();
      });
      const btnDelCol = makeTableBtn('− Oszlop', () => {
        if (block.table.rows[0].length > 1) {
          block.table.rows.forEach(r => r.pop());
          persistLocal(); renderPages(); recalculateAll();
        }
      });

      const sep = document.createElement('span');
      sep.className = 'fmt-sep';
      const btnAlignL = makeTableBtn('Balra', () => setCellAlign(activeCell.r, activeCell.c, 'left'));
      const btnAlignC = makeTableBtn('Középre', () => setCellAlign(activeCell.r, activeCell.c, 'center'));
      const btnAlignR = makeTableBtn('Jobbra', () => setCellAlign(activeCell.r, activeCell.c, 'right'));
      [btnAlignL, btnAlignC, btnAlignR].forEach(b => b.addEventListener('mousedown', (e) => e.preventDefault()));

      const btnRemove = makeSmallBtn('✕', 'Táblázat törlése');
      btnRemove.addEventListener('click', () => removeBlock(block.id));

      tb.appendChild(btnAddRow);
      tb.appendChild(btnDelRow);
      tb.appendChild(btnAddCol);
      tb.appendChild(btnDelCol);
      tb.appendChild(sep);
      tb.appendChild(btnAlignL);
      tb.appendChild(btnAlignC);
      tb.appendChild(btnAlignR);
      tb.appendChild(btnRemove);

      const wrap = document.createElement('div');
      wrap.className = 'mat-table-wrap';
      const table = document.createElement('table');
      table.className = 'mat-table';

      block.table.rows.forEach((rData, rIdx) => {
        const tr = document.createElement('tr');
        rData.forEach((cellVal, cIdx) => {
          const td = document.createElement('td');
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.className = 'mat-table-cell';
          inp.dataset.r = String(rIdx);
          inp.dataset.c = String(cIdx);
          inp.value = cellVal;
          inp.style.textAlign = getCellAlign(rIdx, cIdx);
          inp.addEventListener('focus', () => {
            activeCell = { r: rIdx, c: cIdx };
            setFocusedBlock(block.id);
          });
          inp.addEventListener('input', () => {
            block.table.rows[rIdx][cIdx] = inp.value;
            persistLocal();
          });
          td.appendChild(inp);
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });

      wrap.appendChild(table);
      row.appendChild(tb);
      row.appendChild(wrap);
    }

    applyBlockStyleToRow(row, block);
    return row;
  }

  function makeTableBtn(label, onClick) {
    const b = document.createElement('button');
    b.className = 'file-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function makeSmallBtn(label, title) {
    const b = document.createElement('button');
    b.className = 'icon-btn';
    b.textContent = label;
    b.title = title;
    return b;
  }

  function updateMathPreviewEl(el, content) {
    if (!content || !content.trim()) {
      el.className = 'math-rendered placeholder';
      el.textContent = 'Kattints ide vagy kezdj el írni egy képletet...';
    } else {
      el.className = 'math-rendered';
      el.innerHTML = window.MatLapRenderer.renderMathHtml(content);
    }
  }

  // ===== Live Cross-Page Recalculation =====
  function recalculateAll() {
    const flatBlocks = getAllBlocks().map(item => item.block);
    const { results, scope } = window.MatLapEngine.evaluateDocument(flatBlocks, settings.stepCheck);
    lastScope = scope;

    const varCount = Object.keys(scope.vars).length;
    const fnCount = Object.keys(scope.funcs).length;
    $statusVars.textContent = `${varCount} változó · ${fnCount} függvény`;

    flatBlocks.forEach((block) => {
      if (block.type !== 'math') return;
      const row = $pagesContainer.querySelector(`.block-row[data-id="${block.id}"]`);
      if (!row) return;
      const right = row.querySelector('[data-role="right"]');
      if (!right) return;
      right.innerHTML = '';

      const ev = results.get(block.id);
      if (!ev || ev.kind === 'empty') return;

      if (ev.stepCheck) {
        const badge = document.createElement('span');
        badge.className = 'step-badge ' + ev.stepCheck.status;
        badge.textContent = ev.stepCheck.status === 'ok' ? '✓ ' + ev.stepCheck.message : '⚠ ' + ev.stepCheck.message;
        badge.title = 'Automatikus algebrai egyenértékűség vizsgálat az előző sorral';
        right.appendChild(badge);
      }

      if (ev.canPlot && ev.plotExpr) {
        const plotBtn = document.createElement('button');
        plotBtn.className = 'plot-inline-btn';
        plotBtn.textContent = '📈 Grafikon';
        plotBtn.title = 'Függvény kirajzolása közvetlenül e sor alá';
        plotBtn.addEventListener('click', () => {
          insertBlockAfter(block.id, 'graph', ev.plotExpr);
        });
        right.appendChild(plotBtn);
      }

      if (ev.matrixValue) {
        const resEl = document.createElement('div');
        resEl.className = 'math-result is-matrix';
        resEl.innerHTML = `<span>=</span>${window.MatLapRenderer.renderMatrixValueHtml(ev.matrixValue)}`;
        resEl.title = 'Kattints a mátrix másolásához';
        resEl.addEventListener('click', () => {
          navigator.clipboard?.writeText(ev.display.replace(/^[=⇒]\s*/, ''))
            .then(() => showToast('Mátrix vágólapra másolva!'));
        });
        right.appendChild(resEl);
      } else if (ev.display) {
        const resEl = document.createElement('div');
        resEl.className = 'math-result' +
          (ev.kind === 'error' ? ' is-error' : '') +
          (ev.isInfo ? ' is-info' : '');
        resEl.textContent = ev.display;
        resEl.title = 'Kattints az eredmény másolásához';
        resEl.addEventListener('click', () => {
          const clean = ev.display.replace(/^[=⇒]\s*/, '');
          navigator.clipboard?.writeText(clean).then(() => showToast('Eredmény vágólapra másolva!'));
        });
        right.appendChild(resEl);
      }
    });

    graphControllers.forEach(ctrl => ctrl.draw());
  }

  function updateSelectedBlocksUI() {
    $pagesContainer.querySelectorAll('.block-row').forEach(r => {
      r.classList.toggle('block-selected', selectedBlockIds.has(r.dataset.id));
    });
  }

  function clearBlockSelection() {
    blockSelAnchorId = null;
    blockSelCursorId = null;
    if (selectedBlockIds.size === 0) return;
    selectedBlockIds.clear();
    updateSelectedBlocksUI();
  }

  function extendBlockSelectionByArrow(direction) {
    const visible = settings.pageViewMode === 'tabs'
      ? (doc.pages.find(p => p.id === activePageId)?.blocks || [])
      : getAllBlocks().map(i => i.block);
    if (visible.length === 0) return;

    const activeRow = document.activeElement && document.activeElement.closest('.block-row');
    const activeId = (activeRow && activeRow.dataset.id) || focusedBlockId || visible[0].id;
    const startId = blockSelAnchorId || activeId;
    const curId = blockSelCursorId || startId;
    const curIdx = visible.findIndex(b => b.id === curId);
    const anchorIdx = visible.findIndex(b => b.id === startId);
    if (curIdx === -1 || anchorIdx === -1) return;

    const nextIdx = Math.max(0, Math.min(visible.length - 1, curIdx + direction));
    blockSelAnchorId = visible[anchorIdx].id;
    blockSelCursorId = visible[nextIdx].id;
    focusedBlockId = blockSelCursorId;

    const lo = Math.min(anchorIdx, nextIdx);
    const hi = Math.max(anchorIdx, nextIdx);
    selectedBlockIds.clear();
    for (let i = lo; i <= hi; i++) {
      selectedBlockIds.add(visible[i].id);
    }

    if (document.activeElement && document.activeElement.matches('input, textarea')) {
      document.activeElement.blur();
    }
    window.getSelection()?.removeAllRanges();
    updateSelectedBlocksUI();

    const row = $pagesContainer.querySelector(`.block-row[data-id="${blockSelCursorId}"]`);
    if (row) row.scrollIntoView({ block: 'nearest' });
  }

  function deleteSelectedBlocks() {
    if (isViewMode) return;
    if (selectedBlockIds.size === 0) return false;
    doc.pages.forEach(page => {
      page.blocks = page.blocks.filter(b => !selectedBlockIds.has(b.id));
      if (page.blocks.length === 0) {
        page.blocks.push({ id: uid(), type: 'math', content: '' });
      }
    });
    selectedBlockIds.clear();
    const activePage = doc.pages.find(p => p.id === activePageId) || doc.pages[0];
    focusedBlockId = activePage.blocks[0].id;
    persistLocal();
    renderPages();
    recalculateAll();
    focusBlockInput(focusedBlockId);
    showToast('Kijelölt elemek törölve');
    return true;
  }

  function selectAllVisibleBlocks() {
    selectedBlockIds.clear();
    $pagesContainer.querySelectorAll('.block-row').forEach(r => {
      if (r.dataset.id) selectedBlockIds.add(r.dataset.id);
    });
    if (document.activeElement && document.activeElement.matches('input, textarea')) {
      document.activeElement.blur();
    }
    window.getSelection()?.removeAllRanges();
    updateSelectedBlocksUI();
  }

  // ===== Notion-Style Left-Click Drag Marquee Selection for Document Blocks =====
  (function initDocMarqueeSelection() {
    let dragging = false;
    let startX = 0, startY = 0;
    let startBlockId = null;
    let startedInInput = false;
    let marqueeEl = null;

    $editorViewport.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || isWhiteboardOpen) return;
      if (e.target.closest('button, select, .graph-canvas, .mat-table-cell, .page-rename-input')) return;

      const row = e.target.closest('.block-row');
      startBlockId = row ? row.dataset.id : null;
      startedInInput = !!e.target.matches('input, textarea');

      if (e.shiftKey && row) {
        e.preventDefault();
        if (selectedBlockIds.has(row.dataset.id)) selectedBlockIds.delete(row.dataset.id);
        else selectedBlockIds.add(row.dataset.id);
        updateSelectedBlocksUI();
        return;
      }

      if (!e.shiftKey) clearBlockSelection();

      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (dx < 6 && dy < 6) return;

      // If user started dragging inside a text/math input, ONLY enter multi-block marquee
      // once the pointer leaves that block (so normal inline text selection still works!)
      if (startedInInput && !marqueeEl) {
        const hoverRow = document.elementFromPoint(e.clientX, e.clientY)?.closest('.block-row');
        if (hoverRow && hoverRow.dataset.id === startBlockId) return;
        window.getSelection()?.removeAllRanges();
        if (document.activeElement && document.activeElement.matches('input, textarea')) {
          document.activeElement.blur();
        }
      }

      if (!marqueeEl) {
        marqueeEl = document.createElement('div');
        marqueeEl.className = 'doc-marquee';
        document.body.appendChild(marqueeEl);
        window.getSelection()?.removeAllRanges();
      }

      const left = Math.min(startX, e.clientX);
      const top = Math.min(startY, e.clientY);
      const width = Math.abs(e.clientX - startX);
      const height = Math.abs(e.clientY - startY);
      marqueeEl.style.left = left + 'px';
      marqueeEl.style.top = top + 'px';
      marqueeEl.style.width = width + 'px';
      marqueeEl.style.height = height + 'px';

      const mRight = left + width;
      const mBottom = top + height;
      selectedBlockIds.clear();
      $pagesContainer.querySelectorAll('.block-row').forEach(r => {
        const br = r.getBoundingClientRect();
        const overlaps = br.left <= mRight && br.right >= left && br.top <= mBottom && br.bottom >= top;
        if (overlaps && r.dataset.id) selectedBlockIds.add(r.dataset.id);
      });
      updateSelectedBlocksUI();
    });

    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      if (marqueeEl) {
        marqueeEl.remove();
        marqueeEl = null;
      }
    });
  })();

  // ===== Focus & Block Operations =====
  function setFocusedBlock(blockId) {
    focusedBlockId = blockId;
    $pagesContainer.querySelectorAll('.block-row').forEach(r => {
      r.classList.toggle('focused', r.dataset.id === blockId);
    });
    const loc = findBlockLocation(blockId);
    if (loc) {
      activePageId = loc.page.id;
      const labels = { math: 'Képlet sor', text: 'Szöveg / magyarázat', heading: 'Fejezetcím', graph: 'Grafikon' };
      $statusBlockType.textContent = `${loc.page.name || (loc.pageIndex + 1) + '. lap'} · ${labels[loc.block.type] || ''}`;
    }
    syncFormatBar();
  }

  function focusBlockInput(blockId, atEnd = true) {
    setFocusedBlock(blockId);
    const row = $pagesContainer.querySelector(`.block-row[data-id="${blockId}"]`);
    if (!row) return;
    const inp = row.querySelector('input, textarea');
    if (inp) {
      inp.focus();
      if (atEnd && typeof inp.setSelectionRange === 'function') {
        const len = inp.value.length;
        inp.setSelectionRange(len, len);
      }
    }
  }

  function insertBlockAfter(afterId, type = 'math', content = '', explicitPageId = null) {
    if (isViewMode) return;
    const newBlock = { id: uid(), type, content };
    const loc = afterId ? findBlockLocation(afterId) : null;

    if (loc) {
      loc.page.blocks.splice(loc.blockIndex + 1, 0, newBlock);
      activePageId = loc.page.id;
    } else {
      const targetPage = (explicitPageId && doc.pages.find(p => p.id === explicitPageId))
        || doc.pages.find(p => p.id === activePageId)
        || doc.pages[doc.pages.length - 1];
      targetPage.blocks.push(newBlock);
      activePageId = targetPage.id;
    }

    focusedBlockId = newBlock.id;
    persistLocal();
    renderPages();
    recalculateAll();
    focusBlockInput(newBlock.id);
    return newBlock;
  }

  function removeBlock(blockId) {
    if (isViewMode) return;
    const loc = findBlockLocation(blockId);
    if (!loc) return;

    if (loc.page.blocks.length <= 1) {
      loc.page.blocks[0].content = '';
      persistLocal();
      renderPages();
      recalculateAll();
      focusBlockInput(loc.page.blocks[0].id);
      return;
    }

    loc.page.blocks.splice(loc.blockIndex, 1);
    const prev = loc.page.blocks[Math.max(0, loc.blockIndex - 1)];
    focusedBlockId = prev.id;
    persistLocal();
    renderPages();
    recalculateAll();
    focusBlockInput(prev.id);
  }

  function handleBlockKeydown(e, block, inputEl) {
    const visibleBlocks = settings.pageViewMode === 'tabs'
      ? (doc.pages.find(p => p.id === activePageId)?.blocks || []).map(b => ({ block: b }))
      : getAllBlocks();
    const flatIdx = visibleBlocks.findIndex(item => item.block.id === block.id);

    if (e.key === 'Enter' && e.ctrlKey && block.type === 'math') {
      e.preventDefault();
      const { results } = window.MatLapEngine.evaluateDocument(getAllBlocks().map(i => i.block), false);
      const ev = results.get(block.id);
      let carry = '';
      if (ev && ev.value !== undefined && Number.isFinite(ev.value)) {
        carry = window.MatLapEngine.formatPlainNumber(ev.value);
      } else if (ev && ev.display) {
        carry = ev.display.replace(/^[=⇒]\s*/, '');
      }
      insertBlockAfter(block.id, 'math', carry);
      return;
    }

    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      insertBlockAfter(block.id, 'text', '');
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      insertBlockAfter(block.id, 'math', '');
      return;
    }

    if (e.key === 'Backspace' && inputEl.value === '') {
      const loc = findBlockLocation(block.id);
      if (loc && loc.page.blocks.length > 1) {
        e.preventDefault();
        removeBlock(block.id);
        return;
      }
    }
  }

  // ===== Quick Symbol Ribbon Insert (Click & Keyboard Shortcuts, works while typing!) =====
  function insertRibbonItem(item) {
    if (isViewMode || !item) return;
    let text = item.insert || '';
    let cursorOffset = parseInt(String(item.cursor || 0), 10) || 0;

    // Prefer currently focused input/textarea inside the editor if any
    let inp = null;
    let isTextBlock = false;
    const active = document.activeElement;
    if (active && active.matches('input, textarea') && $pagesContainer.contains(active) && !active.readOnly) {
      inp = active;
      const activeRow = active.closest('.block-row');
      isTextBlock = !!(activeRow && activeRow.classList.contains('block-text'));
    } else {
      let targetId = focusedBlockId;
      let loc = targetId ? findBlockLocation(targetId) : null;
      if (!loc || (loc.block.type !== 'math' && loc.block.type !== 'text')) {
        const nb = insertBlockAfter(targetId, 'math', '');
        if (!nb) return;
        targetId = nb.id;
        loc = findBlockLocation(targetId);
      }
      const row = $pagesContainer.querySelector(`.block-row[data-id="${targetId}"]`);
      inp = row && row.querySelector('input, textarea');
      isTextBlock = !!(loc && loc.block.type === 'text');
    }

    if (!inp) return;

    inp.focus();
    const start = inp.selectionStart ?? inp.value.length;
    const end = inp.selectionEnd ?? inp.value.length;

    // If inserting into a Text block and NOT currently inside $...$, wrap in $...$ automatically!
    if (isTextBlock) {
      const before = inp.value.slice(0, start);
      const dollarCount = (before.match(/\$/g) || []).length;
      if (dollarCount % 2 === 0) {
        text = `$${text}$`;
        cursorOffset = cursorOffset - 1;
      }
    }

    inp.value = inp.value.slice(0, start) + text + inp.value.slice(end);
    const newPos = Math.max(0, start + text.length + cursorOffset);
    inp.setSelectionRange(newPos, newPos);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  $ribbonItems.addEventListener('click', (e) => {
    const btn = e.target.closest('.sym-btn');
    if (!btn) return;
    const idx = parseInt(btn.dataset.idx || '-1', 10);
    const item = (idx >= 0 && ribbonItems[idx])
      ? ribbonItems[idx]
      : { insert: btn.dataset.insert || '', cursor: parseInt(btn.dataset.cursor || '0', 10) };
    insertRibbonItem(item);
  });

  // ===== Ribbon Customization Modal =====
  const $ribbonNewShortcut = document.getElementById('ribbon-new-shortcut');
  $ribbonNewShortcut.addEventListener('focus', () => {
    recordingRibbonIdx = -1;
    $ribbonNewShortcut.classList.add('recording');
    if (!$ribbonNewShortcut.value) $ribbonNewShortcut.placeholder = 'Nyomj gombot…';
  });
  $ribbonNewShortcut.addEventListener('blur', () => {
    $ribbonNewShortcut.classList.remove('recording');
    $ribbonNewShortcut.placeholder = 'Gyorsgomb…';
  });
  $ribbonNewShortcut.addEventListener('keydown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      $ribbonNewShortcut.blur();
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      $ribbonNewShortcut.value = '';
      return;
    }
    const sc = eventToShortcutString(e, false);
    if (sc) {
      $ribbonNewShortcut.value = sc;
      $ribbonNewShortcut.blur();
    } else {
      showToast('Használj Alt, Ctrl vagy F2–F12 kombinációt (pl. Alt+1).');
    }
  });

  document.getElementById('btn-customize-ribbon').addEventListener('click', () => {
    recordingRibbonIdx = -1;
    renderRibbonManageList();
    $ribbonModal.classList.remove('hidden');
    document.getElementById('ribbon-new-label').focus();
  });

  function closeRibbonModal() {
    recordingRibbonIdx = -1;
    $ribbonModal.classList.add('hidden');
  }

  document.getElementById('btn-close-ribbon').addEventListener('click', closeRibbonModal);
  document.getElementById('btn-done-ribbon').addEventListener('click', closeRibbonModal);
  $ribbonModal.addEventListener('click', (e) => { if (e.target === $ribbonModal) closeRibbonModal(); });

  $ribbonAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const label = document.getElementById('ribbon-new-label').value.trim();
    const insert = document.getElementById('ribbon-new-insert').value;
    const cursor = parseInt(document.getElementById('ribbon-new-cursor').value || '0', 10) || 0;
    const shortcut = ($ribbonNewShortcut.value || '').trim();
    if (!label || !insert) return;
    if (shortcut) {
      ribbonItems.forEach(it => { if (it.shortcut === shortcut) it.shortcut = ''; });
    }
    ribbonItems.push({ label, insert, cursor, shortcut, title: insert });
    saveRibbon();
    renderRibbon();
    renderRibbonManageList();
    document.getElementById('ribbon-new-label').value = '';
    document.getElementById('ribbon-new-insert').value = '';
    document.getElementById('ribbon-new-cursor').value = '0';
    $ribbonNewShortcut.value = '';
    showToast(`Hozzáadva a gyorsbevitelhez: ${label}` + (shortcut ? ` (${shortcut})` : ''));
  });

  document.getElementById('btn-reset-ribbon').addEventListener('click', () => {
    recordingRibbonIdx = -1;
    ribbonItems = DEFAULT_RIBBON.map(x => Object.assign({}, x));
    saveRibbon();
    renderRibbon();
    renderRibbonManageList();
    showToast('Gyorsbevitel alapértelmezettek visszaállítva.');
  });

  const $btnExportMenu = document.getElementById('btn-export-menu');
  const $exportPopover = document.getElementById('export-popover');

  // ===== View & Export Popovers =====
  $btnViewSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    $exportPopover.classList.add('hidden');
    $viewPopover.classList.toggle('hidden');
  });

  $btnExportMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    $viewPopover.classList.add('hidden');
    $exportPopover.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!$viewPopover.contains(e.target) && e.target !== $btnViewSettings) {
      $viewPopover.classList.add('hidden');
    }
    if (!$exportPopover.contains(e.target) && e.target !== $btnExportMenu) {
      $exportPopover.classList.add('hidden');
    }
  });

  $toggleLineNumbers.addEventListener('change', () => {
    settings.showLineNumbers = $toggleLineNumbers.checked;
    saveSettings();
    applySettings();
  });

  $toggleResults.addEventListener('change', () => {
    settings.showResults = $toggleResults.checked;
    saveSettings();
    applySettings();
  });

  $toggleStepCheck.addEventListener('change', () => {
    settings.stepCheck = $toggleStepCheck.checked;
    saveSettings();
    recalculateAll();
  });

  $toggleConfirmDelete.addEventListener('change', () => {
    settings.confirmDelete = $toggleConfirmDelete.checked;
    saveSettings();
  });

  $toggleCenterMath.addEventListener('change', () => {
    settings.centerMathByDefault = $toggleCenterMath.checked;
    saveSettings();
    renderPages();
    recalculateAll();
    syncFormatBar();
  });

  $toggleFormatBar.addEventListener('change', () => {
    settings.showFormatBar = $toggleFormatBar.checked;
    saveSettings();
    applySettings();
  });

  document.getElementById('btn-hide-format-bar').addEventListener('click', () => {
    settings.showFormatBar = false;
    saveSettings();
    applySettings();
  });

  // Prevent format buttons from stealing text selection in textarea!
  [$fmtBold, $fmtItalic, $fmtUnderline, $btnColorPicker, $fmtReset,
   document.getElementById('fmt-size-dec'), document.getElementById('fmt-size-inc')].forEach(el => {
    el.addEventListener('mousedown', (e) => e.preventDefault());
  });
  $fmtColors.addEventListener('mousedown', (e) => e.preventDefault());
  $fmtAlignGroup.addEventListener('mousedown', (e) => e.preventDefault());

  // Format bar controls (support BOTH selected characters AND whole line)
  $fmtBold.addEventListener('click', applyBold);
  $fmtItalic.addEventListener('click', applyItalic);
  $fmtUnderline.addEventListener('click', applyUnderline);

  $fmtSize.addEventListener('change', () => applyFontSize($fmtSize.value));
  $fmtSize.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyFontSize($fmtSize.value); }
  });
  document.getElementById('fmt-size-dec').addEventListener('click', () => {
    const cur = parseInt($fmtSize.value, 10) || 15;
    const next = Math.max(8, cur - 1);
    $fmtSize.value = String(next);
    applyFontSize(next);
  });
  document.getElementById('fmt-size-inc').addEventListener('click', () => {
    const cur = parseInt($fmtSize.value, 10) || 15;
    const next = Math.min(72, cur + 1);
    $fmtSize.value = String(next);
    applyFontSize(next);
  });

  $fmtFont.addEventListener('change', () => applyFontFamily($fmtFont.value));

  $btnColorPicker.addEventListener('click', (e) => {
    e.stopPropagation();
    $colorPopover.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!$colorPopover.contains(e.target) && !$btnColorPicker.contains(e.target)) {
      $colorPopover.classList.add('hidden');
    }
  });

  $fmtColors.addEventListener('click', (e) => {
    const sw = e.target.closest('.color-swatch');
    if (!sw) return;
    applyColor(sw.dataset.color || '');
    $colorPopover.classList.add('hidden');
  });

  $fmtCustomColor.addEventListener('change', () => {
    applyColor($fmtCustomColor.value);
    $colorPopover.classList.add('hidden');
  });

  $fmtAlignGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.fmt-btn');
    if (!btn) return;
    updateFocusedBlockStyle(s => { s.align = btn.dataset.align; });
  });

  $fmtReset.addEventListener('click', () => {
    if (!focusedBlockId) return;
    const loc = findBlockLocation(focusedBlockId);
    if (!loc) return;
    delete loc.block.style;
    persistLocal();
    const row = $pagesContainer.querySelector(`.block-row[data-id="${loc.block.id}"]`);
    if (row) applyBlockStyleToRow(row, loc.block);
    syncFormatBar();
  });

  function requestDeleteWithConfirm(name, isNotebook, onConfirm) {
    if (settings.confirmDelete === false) {
      onConfirm();
      return;
    }
    pendingDeleteAction = onConfirm;
    $confirmDeleteText.textContent = isNotebook
      ? `Biztosan törlöd a(z) „${name}” füzetet és a benne lévő jegyzeteket? (A Windows Lomtárba kerül.)`
      : `Biztosan törlöd a(z) „${name}” jegyzetet? (A Windows Lomtárba kerül.)`;
    $chkDontAskDelete.checked = false;
    $confirmDeleteModal.classList.remove('hidden');
  }

  function closeConfirmDeleteModal() {
    $confirmDeleteModal.classList.add('hidden');
    pendingDeleteAction = null;
  }

  document.getElementById('btn-close-confirm-delete').addEventListener('click', closeConfirmDeleteModal);
  document.getElementById('btn-cancel-delete').addEventListener('click', closeConfirmDeleteModal);
  $confirmDeleteModal.addEventListener('click', (e) => { if (e.target === $confirmDeleteModal) closeConfirmDeleteModal(); });
  document.getElementById('btn-ok-delete').addEventListener('click', () => {
    if ($chkDontAskDelete.checked) {
      settings.confirmDelete = false;
      saveSettings();
      applySettings();
    }
    const fn = pendingDeleteAction;
    closeConfirmDeleteModal();
    if (fn) fn();
  });

  $pageViewMode.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    settings.pageViewMode = btn.dataset.mode;
    saveSettings();
    renderAll();
  });

  function insertImageBlock(dataUrl, caption = '') {
    const newBlock = { id: uid(), type: 'image', content: dataUrl, widthPct: 80, caption };
    const loc = focusedBlockId ? findBlockLocation(focusedBlockId) : null;
    if (loc) {
      loc.page.blocks.splice(loc.blockIndex + 1, 0, newBlock);
      activePageId = loc.page.id;
    } else {
      const targetPage = doc.pages.find(p => p.id === activePageId) || doc.pages[doc.pages.length - 1];
      targetPage.blocks.push(newBlock);
    }
    focusedBlockId = newBlock.id;
    persistLocal();
    renderPages();
    recalculateAll();
  }

  function insertImageFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      insertImageBlock(reader.result, file.name.replace(/\.[^.]+$/, ''));
      showToast('Kép / SVG beszúrva!');
    };
    reader.readAsDataURL(file);
  }

  function insertTableBlock() {
    const newBlock = {
      id: uid(),
      type: 'table',
      content: '',
      table: { rows: [['x', 'f(x)', 'Megjegyzés'], ['0', '', ''], ['1', '', '']] }
    };
    const loc = focusedBlockId ? findBlockLocation(focusedBlockId) : null;
    if (loc) {
      loc.page.blocks.splice(loc.blockIndex + 1, 0, newBlock);
      activePageId = loc.page.id;
    } else {
      const targetPage = doc.pages.find(p => p.id === activePageId) || doc.pages[doc.pages.length - 1];
      targetPage.blocks.push(newBlock);
    }
    focusedBlockId = newBlock.id;
    persistLocal();
    renderPages();
    recalculateAll();
  }

  // ===== Miro-Style Infinite Whiteboard Mode =====
  function initWhiteboard() {
    whiteboardCtrl = window.MatLapWhiteboard.createWhiteboard($wbCanvas, $wbStage, {
      getScope: () => lastScope,
      onZoomChange: (pct) => {
        const badge = document.getElementById('wb-zoom-badge');
        if (badge) badge.textContent = `${pct}%`;
      },
      onCursorMove: (wx, wy) => {
        if (window.MatLapCollab && window.MatLapCollab.isConnected()) {
          window.MatLapCollab.sendCursor(wx, wy);
        }
      },
      onChange: () => {
        doc.board = whiteboardCtrl.getData();
        setDirty(true);
        if (!isApplyingRemoteUpdate && window.MatLapCollab && window.MatLapCollab.isConnected()) {
          window.MatLapCollab.sendBoardUpdate(doc.board);
        }
      },
      onCropCapture: (pngDataUrl) => {
        setWhiteboardOpen(false);
        insertImageBlock(pngDataUrl, 'Rajztábla részlet');
        showToast('Rajzolt részlet beszúrva a dokumentumba!');
      }
    });

    const wbTools = document.getElementById('wb-tools');
    const wbBtnCrop = document.getElementById('wb-btn-crop');

    function selectWbTool(tool) {
      whiteboardCtrl.setTool(tool);
      wbTools.querySelectorAll('.wb-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
      wbBtnCrop.classList.toggle('active', tool === 'crop');
      $wbHint.textContent = tool === 'crop'
        ? '✂ Húzz egy kijelölő téglalapot a beszúrni kívánt terület köré!'
        : tool === 'sticky'
        ? '🗒 Kattints bárhová új cetli lerakásához (dupla klikk: szerkesztés)'
        : tool === 'frame'
        ? '⊞ Húzz egy keretet az elemek csoportosításához (dupla klikk: átnevezés)'
        : tool === 'text'
        ? 'T Kattints bárhová a rácsra billentyűzetes szöveg/képlet írásához (Enter: kész)'
        : 'Gyorsbillentyűk: V kijelöl · P toll · S cetli · F keret · T szöveg · A nyíl · R téglalap · O kör · E radír · C kivágás';
    }
    selectWbToolFn = selectWbTool;

    wbTools.addEventListener('click', (e) => {
      const btn = e.target.closest('.wb-btn');
      if (!btn || !btn.dataset.tool) return;
      selectWbTool(btn.dataset.tool);
    });

    wbBtnCrop.addEventListener('click', () => selectWbTool('crop'));

    const wbColors = document.getElementById('wb-colors');
    wbColors.addEventListener('click', (e) => {
      const dot = e.target.closest('.color-dot');
      if (!dot) return;
      wbColors.querySelectorAll('.color-dot').forEach(d => d.classList.toggle('active', d === dot));
      whiteboardCtrl.setColor(dot.dataset.color);
      document.getElementById('wb-custom-color').value = dot.dataset.color;
    });

    document.getElementById('wb-custom-color').addEventListener('input', (e) => {
      wbColors.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
      whiteboardCtrl.setColor(e.target.value);
    });

    document.getElementById('wb-sticky-color').addEventListener('change', (e) => {
      whiteboardCtrl.setStickyColor(e.target.value);
    });

    document.getElementById('wb-width').addEventListener('input', (e) => {
      whiteboardCtrl.setWidth(e.target.value);
    });

    document.getElementById('wb-fn-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('wb-fn-input');
      const expr = inp.value.trim();
      if (!expr) return;
      whiteboardCtrl.addGraph(expr);
      inp.value = '';
      showToast(`Függvény hozzáadva a rajztáblához: ${expr}`);
    });

    document.getElementById('wb-undo').addEventListener('click', () => whiteboardCtrl.undo());
    document.getElementById('wb-redo').addEventListener('click', () => whiteboardCtrl.redo());
    document.getElementById('wb-dup').addEventListener('click', () => whiteboardCtrl.duplicateSelected());
    document.getElementById('wb-del-sel').addEventListener('click', () => whiteboardCtrl.deleteSelected());
    document.getElementById('wb-fit').addEventListener('click', () => whiteboardCtrl.fitToContent());
    document.getElementById('wb-clear').addEventListener('click', () => whiteboardCtrl.clearAll());
    document.getElementById('wb-btn-back').addEventListener('click', () => setWhiteboardOpen(false));
  }

  // ===== Real-Time Collaboration Wiring (Server Version Only) =====
  const $collabModal = document.getElementById('collab-modal');
  const $btnCollab = document.getElementById('btn-collab');
  const $collabPeersBar = document.getElementById('collab-peers-bar');
  const $collabStatusBox = document.getElementById('collab-status-box');
  const $btnCollabConnect = document.getElementById('btn-collab-connect');
  const $btnCollabDisconnect = document.getElementById('btn-collab-disconnect');

  function isServerVersion() {
    return !hasNativeBridge() && (window.location.protocol === 'http:' || window.location.protocol === 'https:');
  }

  function initCollaboration() {
    if (!window.MatLapCollab || !isServerVersion()) return;
    $btnCollab.classList.remove('hidden');

    window.MatLapCollab.init({
      onStatus: (state, text) => {
        $collabStatusBox.textContent = 'Állapot: ' + text;
        $btnCollabDisconnect.classList.toggle('hidden', state !== 'connected');
        if (state === 'connected') {
          showToast(text);
          $collabModal.classList.add('hidden');
        }
      },
      onPeers: (peers) => {
        if (!peers || peers.length === 0) {
          $collabPeersBar.classList.add('hidden');
          $collabPeersBar.textContent = '';
        } else {
          $collabPeersBar.classList.remove('hidden');
          $collabPeersBar.textContent = `● ${peers.length} fő: ${peers.map(p => p.name).join(', ')}`;
        }
      },
      onRemoteDoc: (remoteDoc) => {
        isApplyingRemoteUpdate = true;
        try {
          doc = normalizeDoc(remoteDoc);
          ensureActivePage();
          renderAll();
          if (whiteboardCtrl && isWhiteboardOpen) {
            whiteboardCtrl.setData(doc.board, true);
          }
        } finally {
          isApplyingRemoteUpdate = false;
        }
      },
      onRemoteBoard: (remoteBoard) => {
        isApplyingRemoteUpdate = true;
        try {
          doc.board = remoteBoard;
          if (whiteboardCtrl) whiteboardCtrl.setData(remoteBoard, true);
        } finally {
          isApplyingRemoteUpdate = false;
        }
      },
      onCursors: (cursorMap) => {
        if (whiteboardCtrl) whiteboardCtrl.setRemoteCursors(cursorMap);
      }
    });

    $btnCollab.addEventListener('click', () => {
      document.getElementById('collab-server-url').value = window.MatLapCollab.getDefaultServerUrl();
      document.getElementById('collab-user-name').value = localStorage.getItem('matlap_collab_name') || '';
      if (!document.getElementById('collab-room-id').value) {
        document.getElementById('collab-room-id').value = window.MatLapCollab.getRoom() || 'matek-szoba';
      }
      $collabModal.classList.remove('hidden');
    });

    document.getElementById('btn-close-collab').addEventListener('click', () => $collabModal.classList.add('hidden'));
    $collabModal.addEventListener('click', (e) => { if (e.target === $collabModal) $collabModal.classList.add('hidden'); });

    function doCollabJoin(authMode) {
      const serverUrl = document.getElementById('collab-server-url').value.trim();
      const room = document.getElementById('collab-room-id').value.trim() || 'matek-szoba';
      const name = document.getElementById('collab-user-name').value.trim() || 'Felhasználó';
      const pass = document.getElementById('collab-user-pass').value;
      if (whiteboardCtrl && isWhiteboardOpen) doc.board = whiteboardCtrl.getData();

      if (authMode && (!name || pass.length < 4)) {
        $collabStatusBox.textContent = 'Állapot: Adj meg felhasználónevet és legalább 4 karakteres jelszót!';
        return;
      }
      const auth = authMode ? { mode: authMode, username: name, password: pass } : null;
      window.MatLapCollab.connect(serverUrl, room, name, doc, auth);
    }

    $btnCollabConnect.addEventListener('click', () => doCollabJoin(null));
    document.getElementById('btn-collab-login').addEventListener('click', () => doCollabJoin('login'));
    document.getElementById('btn-collab-register').addEventListener('click', () => doCollabJoin('register'));

    $btnCollabDisconnect.addEventListener('click', () => {
      window.MatLapCollab.disconnect();
      showToast('Közös szerkesztés bontva');
    });
  }

  function setWhiteboardOpen(open) {
    isWhiteboardOpen = !!open;
    $btnToggleWhiteboard.classList.toggle('active', isWhiteboardOpen);
    $whiteboardView.classList.toggle('hidden', !isWhiteboardOpen);
    $editorViewport.classList.toggle('hidden', isWhiteboardOpen);
    $symbolRibbon.classList.toggle('hidden', isWhiteboardOpen);
    if (isWhiteboardOpen) {
      $formatBar.classList.add('hidden');
      $pageTabsBar.classList.add('hidden');
      if (whiteboardCtrl) {
        whiteboardCtrl.setData(doc.board);
        requestAnimationFrame(() => whiteboardCtrl.draw());
      }
    } else {
      applySettings();
    }
  }

  // ===== Command Palette =====
  const COMMANDS = [
    { name: 'Füzetek és mappák megnyitása', sub: '📓 Füzetek', run: openNotebooksModal },
    { name: 'Új lap létrehozása a dokumentumban', sub: 'Új oldal', run: addNewPage },
    { name: 'Oldalnézet váltása (Egymás alatt / Lapfülek alul)', sub: 'Nézet', run: () => {
      settings.pageViewMode = settings.pageViewMode === 'scroll' ? 'tabs' : 'scroll';
      saveSettings(); renderAll();
    }},
    { name: 'Nagyítás (+10%)', sub: 'Ctrl++', run: () => setZoom(settings.zoomLevel + 10) },
    { name: 'Kicsinyítés (−10%)', sub: 'Ctrl+−', run: () => setZoom(settings.zoomLevel - 10) },
    { name: 'Nagyítás visszaállítása (100%)', sub: 'Ctrl+0', run: () => setZoom(100) },
    { name: 'Sorok számozása ki / be', sub: 'Nézet', run: () => {
      settings.showLineNumbers = !settings.showLineNumbers;
      saveSettings(); applySettings();
    }},
    { name: 'Eredmények kijelzése ki / be', sub: 'Nézet', run: () => {
      settings.showResults = !settings.showResults;
      saveSettings(); applySettings();
    }},
    { name: 'Gyorsbevitel sáv testreszabása', sub: 'Gombok', run: () => {
      renderRibbonManageList(); $ribbonModal.classList.remove('hidden');
    }},
    { name: 'Mentés .matlap fájlként', sub: 'Ctrl+S', run: () => saveDocument(false, false) },
    { name: 'Mentés másként… (hely kiválasztása)', sub: 'Ctrl+Shift+S', run: () => saveDocument(false, true) },
    { name: 'Exportálás PDF-be / Nyomtatás', sub: 'Ctrl+P', run: () => openExportModal('pdf') },
    { name: 'Exportálás Markdown (.md) fájlba', sub: 'Markdown', run: () => openExportModal('md') },
    { name: 'Fájl megnyitása (.matlap)', sub: 'Ctrl+O', run: triggerOpenFile },
    { name: 'Új üres dokumentum', sub: 'Új fájl', run: createNewDoc },
    { name: 'Minta jegyzet betöltése (példákkal)', sub: 'Példa', run: () => {
      doc = createStarterDoc();
      activePageId = doc.pages[0].id;
      focusedBlockId = doc.pages[0].blocks[0].id;
      setDirty(false);
      renderAll();
      showToast('Minta jegyzet betöltve');
    }},
    { name: 'Új képlet sor beszúrása', sub: 'Enter', run: () => insertBlockAfter(focusedBlockId, 'math', '') },
    { name: 'Új szöveg / magyarázat sor ($...$ matekkal)', sub: 'Shift+Enter', run: () => insertBlockAfter(focusedBlockId, 'text', '') },
    { name: 'Interaktív függvénygrafikon beszúrása', sub: 'Ctrl+G', run: () => insertBlockAfter(focusedBlockId, 'graph', 'x^2 - 4x + 3') },
    { name: 'Sablon: 2×2 Mátrix létrehozása', sub: 'A = [1, 2; 3, 4]', run: () => insertBlockAfter(focusedBlockId, 'math', 'A = [1, 2; 3, 4]') },
    { name: 'Megtekintés mód be/kikapcsolása (csak olvasható)', sub: 'Ctrl+E', run: () => setViewMode(!isViewMode) },
    { name: 'Világos / Sötét téma váltása', sub: 'Téma', run: toggleTheme },
    { name: 'Exportálás LaTeX (.tex) formátumba', sub: 'LaTeX', run: () => openExportModal('latex') },
    { name: 'Nyomtatás / Mentés PDF-be', sub: 'Ctrl+P', run: () => openExportModal('pdf') }
  ];

  function openCmdPalette() {
    $cmdModal.classList.remove('hidden');
    $cmdInput.value = '';
    cmdSelectedIndex = 0;
    renderCmdList('');
    $cmdInput.focus();
  }

  function closeCmdPalette() {
    $cmdModal.classList.add('hidden');
  }

  function renderCmdList(query) {
    const q = query.trim().toLowerCase();
    cmdFiltered = COMMANDS.filter(c => c.name.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q));
    if (cmdSelectedIndex >= cmdFiltered.length) cmdSelectedIndex = 0;
    $cmdList.innerHTML = '';
    cmdFiltered.forEach((cmd, i) => {
      const el = document.createElement('div');
      el.className = 'cmd-item' + (i === cmdSelectedIndex ? ' selected' : '');
      el.innerHTML = `<span>${escapeHtml(cmd.name)}</span><span class="cmd-item-sub">${escapeHtml(cmd.sub)}</span>`;
      el.addEventListener('click', () => {
        closeCmdPalette();
        cmd.run();
      });
      $cmdList.appendChild(el);
    });
  }

  $cmdInput.addEventListener('input', () => { cmdSelectedIndex = 0; renderCmdList($cmdInput.value); });
  $cmdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeCmdPalette(); return; }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cmdSelectedIndex = (cmdSelectedIndex + 1) % Math.max(1, cmdFiltered.length);
      renderCmdList($cmdInput.value);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cmdSelectedIndex = (cmdSelectedIndex - 1 + cmdFiltered.length) % Math.max(1, cmdFiltered.length);
      renderCmdList($cmdInput.value);
    } else if (e.key === 'Enter' && cmdFiltered[cmdSelectedIndex]) {
      e.preventDefault();
      const fn = cmdFiltered[cmdSelectedIndex].run;
      closeCmdPalette();
      fn();
    }
  });
  $cmdModal.addEventListener('click', (e) => { if (e.target === $cmdModal) closeCmdPalette(); });

  // ===== Save / Open / Export / Print / Theme =====
  function buildSavePayload() {
    if (whiteboardCtrl && isWhiteboardOpen) {
      doc.board = whiteboardCtrl.getData();
    }
    return JSON.stringify({
      format: 'matlap',
      version: 2,
      id: doc.id,
      title: doc.title,
      updatedAt: Date.now(),
      pages: doc.pages,
      board: doc.board || null
    }, null, 2);
  }

  function suggestedFilename() {
    const clean = (doc.title || 'matlap-jegyzet').replace(/[<>:"/\\|?*]/g, '').trim();
    return (clean || 'matlap-jegyzet') + '.matlap';
  }

  function saveDocument(closeAfterSave = false, forceSaveAs = false) {
    const json = buildSavePayload();
    const fname = suggestedFilename();
    if (hasNativeBridge()) {
      if (!forceSaveAs && currentFilePath) {
        const prefix = closeAfterSave === true ? 'SAVE_DIRECT_CLOSE:' : 'SAVE_DIRECT:';
        window.chrome.webview.postMessage(prefix + currentFilePath + '\n' + json);
        return;
      }
      const prefix = closeAfterSave === true ? 'SAVE_CLOSE:' : 'SAVE:';
      const initDir = selectedNotebookPath || notebooksState.root || '';
      window.chrome.webview.postMessage(prefix + fname + '\n' + initDir + '\n' + json);
      return;
    }
    const blob = new Blob([json], { type: 'application/x-matlap+json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
    setDirty(false);
    $statusMessage.textContent = 'Mentve: ' + fname;
    showToast('Jegyzet mentve: ' + fname);
  }

  // ===== Notebooks (Füzetek) Manager =====
  function openNotebooksModal() {
    $notebooksModal.classList.remove('hidden');
    if (hasNativeBridge()) {
      window.chrome.webview.postMessage('GET_NOTEBOOKS');
    } else {
      $nbRootPath.textContent = 'Csak a natív MatLap.exe alkalmazásban érhető el';
      $nbFolderList.innerHTML = '<div class="nb-empty">Nyisd meg a MatLap.exe-t a valódi mappás füzetek kezeléséhez!</div>';
      $nbFileList.innerHTML = '';
    }
  }

  function closeNotebooksModal() {
    $notebooksModal.classList.add('hidden');
  }

  function renderNotebooksModal() {
    $nbRootPath.textContent = notebooksState.root || '';
    $nbFolderList.innerHTML = '';
    $nbFileList.innerHTML = '';

    const nbs = notebooksState.notebooks || [];
    if (nbs.length === 0) {
      selectedNotebookPath = '';
      $nbFolderList.innerHTML = '<div class="nb-empty">Még nincs füzet. Hozz létre egyet fent (pl. „Analízis” vagy „Fizika”)!</div>';
      $nbFilesTitle.textContent = 'Jegyzetek (.matlap)';
      $nbFileList.innerHTML = '<div class="nb-empty">Előbb hozz létre vagy válassz egy füzetet.</div>';
      return;
    }

    if (!nbs.some(n => n.path === selectedNotebookPath)) {
      selectedNotebookPath = nbs[0].path;
    }

    nbs.forEach(nb => {
      const el = document.createElement('div');
      el.className = 'nb-item' + (nb.path === selectedNotebookPath ? ' active' : '');
      el.innerHTML = `
        <span>📁 ${escapeHtml(nb.name)}</span>
        <span class="nb-item-right">
          <span class="nb-item-count">${nb.files.length}</span>
          <button class="nb-item-del" title="Füzet törlése (Lomtárba)">✕</button>
        </span>
      `;
      el.querySelector('.nb-item-del').addEventListener('click', (e) => {
        e.stopPropagation();
        requestDeleteWithConfirm(nb.name, true, () => {
          if (hasNativeBridge()) window.chrome.webview.postMessage('DELETE_NOTEBOOK:' + nb.path);
        });
      });
      el.addEventListener('click', () => {
        selectedNotebookPath = nb.path;
        renderNotebooksModal();
      });
      $nbFolderList.appendChild(el);
    });

    const activeNb = nbs.find(n => n.path === selectedNotebookPath);
    if (!activeNb) return;

    $nbFilesTitle.textContent = `${activeNb.name} — jegyzetek (.matlap)`;
    if (activeNb.files.length === 0) {
      $nbFileList.innerHTML = '<div class="nb-empty">Ez a füzet még üres. Hozz létre egy új jegyzetet fent!</div>';
      return;
    }

    activeNb.files.forEach(file => {
      const el = document.createElement('div');
      el.className = 'nb-item' + (file.path === currentFilePath ? ' active' : '');
      const displayName = file.name.replace(/\.matlap$/i, '');
      el.innerHTML = `
        <span>📄 ${escapeHtml(displayName)}</span>
        <span class="nb-item-right">
          <span class="nb-item-count">.matlap</span>
          <button class="nb-item-del" title="Jegyzet törlése (Lomtárba)">✕</button>
        </span>
      `;
      el.querySelector('.nb-item-del').addEventListener('click', (e) => {
        e.stopPropagation();
        requestDeleteWithConfirm(displayName, false, () => {
          if (hasNativeBridge()) window.chrome.webview.postMessage('DELETE_FILE:' + file.path);
        });
      });
      el.addEventListener('click', () => {
        if (hasNativeBridge()) {
          window.chrome.webview.postMessage('OPEN_PATH:' + file.path);
          closeNotebooksModal();
        }
      });
      $nbFileList.appendChild(el);
    });
  }

  function triggerOpenFile() {
    if (hasNativeBridge()) {
      window.chrome.webview.postMessage('OPEN');
      return;
    }
    $fileImport.click();
  }

  function openMatlapData(parsed, fallbackTitle) {
    if (!parsed || (!Array.isArray(parsed.pages) && !Array.isArray(parsed.blocks))) {
      showToast('Érvénytelen .matlap fájl.');
      return false;
    }
    doc = normalizeDoc(parsed);
    if (!parsed.title && fallbackTitle) doc.title = fallbackTitle;
    activePageId = doc.pages[0].id;
    focusedBlockId = doc.pages[0]?.blocks[0]?.id || null;
    persistLocal(false);
    setDirty(false);
    renderAll();
    $statusMessage.textContent = 'Megnyitva: ' + doc.title;
    showToast('Megnyitva: ' + doc.title);
    return true;
  }

  function decodeBase64Utf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  function importJsonFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        openMatlapData(parsed, file.name.replace(/\.(matlap|json)$/i, ''));
      } catch (_) {
        showToast('Érvénytelen .matlap vagy JSON fájl.');
      }
    };
    reader.readAsText(file);
  }

  function checkStartupOpenHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#open=')) return;
    try {
      const params = new URLSearchParams(hash.slice(1));
      const b64 = params.get('open');
      const fileName = params.get('file') || '';
      const fullPath = params.get('path') || '';
      if (!b64) return;
      if (fullPath) currentFilePath = fullPath;
      const parsed = JSON.parse(decodeBase64Utf8(b64));
      openMatlapData(parsed, fileName.replace(/\.(matlap|json)$/i, ''));
      history.replaceState(null, '', window.location.pathname);
    } catch (_) {
      showToast('Nem sikerült beolvasni a megnyitott .matlap fájlt.');
    }
  }

  function closeUnsavedModal() {
    $unsavedCloseModal.classList.add('hidden');
  }

  document.getElementById('btn-unsaved-cancel').addEventListener('click', closeUnsavedModal);
  $unsavedCloseModal.addEventListener('click', (e) => { if (e.target === $unsavedCloseModal) closeUnsavedModal(); });
  document.getElementById('btn-unsaved-discard').addEventListener('click', () => {
    closeUnsavedModal();
    if (hasNativeBridge()) window.chrome.webview.postMessage('FORCE_CLOSE');
  });
  document.getElementById('btn-unsaved-save').addEventListener('click', () => {
    closeUnsavedModal();
    saveDocument(true, false);
  });

  if (hasNativeBridge()) {
    window.chrome.webview.addEventListener('message', (e) => {
      const msg = typeof e.data === 'string' ? e.data : '';
      if (msg === 'CONFIRM_CLOSE') {
        $unsavedCloseModal.classList.remove('hidden');
      } else if (msg === 'REQUEST_SAVE_AND_CLOSE') {
        saveDocument(true, false);
      } else if (msg.startsWith('NOTEBOOKS_STATE:')) {
        try {
          notebooksState = JSON.parse(msg.slice(16));
          renderNotebooksModal();
        } catch (_) {}
      } else if (msg.startsWith('SAVED:')) {
        const rest = msg.slice(6);
        const nl = rest.indexOf('\n');
        const savedPath = nl !== -1 ? rest.slice(0, nl) : '';
        const savedName = nl !== -1 ? rest.slice(nl + 1) : rest;
        if (savedPath) currentFilePath = savedPath;
        setDirty(false);
        $statusMessage.textContent = 'Mentve: ' + savedName;
        showToast('Sikeresen mentve: ' + savedName);
      } else if (msg.startsWith('OPENED:')) {
        const rest = msg.slice(7);
        const nl1 = rest.indexOf('\n');
        const nl2 = nl1 !== -1 ? rest.indexOf('\n', nl1 + 1) : -1;
        if (nl1 === -1 || nl2 === -1) return;
        const fullPath = rest.slice(0, nl1);
        const fileName = rest.slice(nl1 + 1, nl2);
        const b64 = rest.slice(nl2 + 1);
        try {
          currentFilePath = fullPath;
          const parsed = JSON.parse(decodeBase64Utf8(b64));
          openMatlapData(parsed, fileName.replace(/\.(matlap|json)$/i, ''));
        } catch (_) {
          showToast('Nem sikerült megnyitni a fájlt.');
        }
      } else if (msg.startsWith('UPDATE_STATUS:')) {
        const st = msg.slice(14);
        if (st.startsWith('UPDATE:')) {
          const parts = st.slice(7).split('|');
          const newVer = parts[0] || '';
          const oldVer = parts[1] || '';
          const notes = parts[2] || 'Új fejlesztések és hibajavítások.';
          document.getElementById('update-modal-title').textContent = `Új MatLap verzió: v${newVer} (jelenlegi: v${oldVer})`;
          document.getElementById('update-modal-notes').textContent = notes;
          document.getElementById('update-modal').classList.remove('hidden');
        } else if (st.startsWith('UP_TO_DATE:')) {
          if (manualUpdateCheck) showToast(`A MatLap naprakész! (v${st.slice(11)})`);
        } else if (st.startsWith('ERR:')) {
          if (manualUpdateCheck) showToast('⚠ Frissítés ellenőrzési hiba: ' + st.slice(4));
        }
        manualUpdateCheck = false;
      } else if (msg.startsWith('PDF_DONE:')) {
        finishPdfExportCleanup();
        const res = msg.slice(9);
        if (res.startsWith('OK:')) {
          const fname = res.slice(3);
          $statusMessage.textContent = 'PDF mentve: ' + fname;
          showToast('✓ PDF sikeresen exportálva: ' + fname);
        } else if (res.startsWith('ERR:')) {
          showToast('⚠ ' + res.slice(4));
        }
      } else if (msg.startsWith('EXPORT_FILE_DONE:')) {
        const res = msg.slice(17);
        if (res.startsWith('OK:')) {
          const fname = res.slice(3);
          $statusMessage.textContent = 'Exportálva: ' + fname;
          showToast('✓ Sikeresen exportálva: ' + fname);
        } else if (res.startsWith('ERR:')) {
          showToast('⚠ ' + res.slice(4));
        }
      } else if (msg.startsWith('DELETED:')) {
        const deletedPath = msg.slice(8);
        if (currentFilePath && (currentFilePath === deletedPath || currentFilePath.startsWith(deletedPath + '\\'))) {
          currentFilePath = '';
          doc = createBlankDoc();
          activePageId = doc.pages[0].id;
          focusedBlockId = doc.pages[0].blocks[0].id;
          setDirty(false);
          renderAll();
        }
        showToast('Törölve (Lomtárba helyezve)');
      } else if (msg.startsWith('ERROR:')) {
        showToast(msg.slice(6));
      }
    });
  }

  // ===== Export Settings & Exporters (PDF / Markdown / LaTeX) =====
  const EXPORT_OPTS_KEY = 'matlap_export_opts_v1';
  const defaultExportOpts = {
    format: 'pdf',
    pdfSize: 'A4',
    pdfOrientation: 'portrait',
    pdfMargin: 'normal',
    pdfScale: 1,
    pdfTheme: 'light',
    pdfHeader: true,
    pdfPageNumbers: true,
    pdfResults: true,
    pdfStepCheck: false,
    pdfPageHeaders: true,
    pdfPageBreaks: true,
    pdfCurrentOnly: false,
    mdMathStyle: 'latex',
    mdGraphs: 'expr',
    mdTitle: true,
    mdResults: true,
    mdPageSep: true,
    mdCurrentOnly: false,
    texStandalone: true,
    texResults: true,
    texPageBreaks: true,
    texCurrentOnly: false
  };

  let exportOpts = { ...defaultExportOpts };
  try {
    const rawExp = localStorage.getItem(EXPORT_OPTS_KEY);
    if (rawExp) exportOpts = { ...defaultExportOpts, ...JSON.parse(rawExp) };
  } catch (_) {}

  function saveExportOpts() {
    try { localStorage.setItem(EXPORT_OPTS_KEY, JSON.stringify(exportOpts)); } catch (_) {}
  }

  const $exportModal = document.getElementById('export-modal');
  const $exportFormatTabs = document.getElementById('export-format-tabs');
  const $exportPanelPdf = document.getElementById('export-panel-pdf');
  const $exportPanelMd = document.getElementById('export-panel-md');
  const $exportPanelLatex = document.getElementById('export-panel-latex');
  const $btnExportConfirm = document.getElementById('btn-export-confirm');
  const $btnExportCopy = document.getElementById('btn-export-copy');

  function syncExportModalFromOpts() {
    document.getElementById('exp-pdf-size').value = exportOpts.pdfSize;
    document.getElementById('exp-pdf-orientation').value = exportOpts.pdfOrientation;
    document.getElementById('exp-pdf-margin').value = exportOpts.pdfMargin;
    document.getElementById('exp-pdf-scale').value = String(exportOpts.pdfScale);
    document.getElementById('exp-pdf-theme').value = exportOpts.pdfTheme;
    document.getElementById('exp-pdf-header').checked = !!exportOpts.pdfHeader;
    document.getElementById('exp-pdf-page-numbers').checked = !!exportOpts.pdfPageNumbers;
    document.getElementById('exp-pdf-results').checked = !!exportOpts.pdfResults;
    document.getElementById('exp-pdf-step-check').checked = !!exportOpts.pdfStepCheck;
    document.getElementById('exp-pdf-page-headers').checked = !!exportOpts.pdfPageHeaders;
    document.getElementById('exp-pdf-page-breaks').checked = !!exportOpts.pdfPageBreaks;
    document.getElementById('exp-pdf-current-only').checked = !!exportOpts.pdfCurrentOnly;

    document.getElementById('exp-md-math-style').value = exportOpts.mdMathStyle;
    document.getElementById('exp-md-graphs').value = exportOpts.mdGraphs;
    document.getElementById('exp-md-title').checked = !!exportOpts.mdTitle;
    document.getElementById('exp-md-results').checked = !!exportOpts.mdResults;
    document.getElementById('exp-md-page-sep').checked = !!exportOpts.mdPageSep;
    document.getElementById('exp-md-current-only').checked = !!exportOpts.mdCurrentOnly;

    document.getElementById('exp-tex-standalone').checked = !!exportOpts.texStandalone;
    document.getElementById('exp-tex-results').checked = !!exportOpts.texResults;
    document.getElementById('exp-tex-page-breaks').checked = !!exportOpts.texPageBreaks;
    document.getElementById('exp-tex-current-only').checked = !!exportOpts.texCurrentOnly;

    setExportFormatTab(exportOpts.format);
  }

  function readExportOptsFromModal() {
    exportOpts.pdfSize = document.getElementById('exp-pdf-size').value;
    exportOpts.pdfOrientation = document.getElementById('exp-pdf-orientation').value;
    exportOpts.pdfMargin = document.getElementById('exp-pdf-margin').value;
    exportOpts.pdfScale = parseFloat(document.getElementById('exp-pdf-scale').value) || 1;
    exportOpts.pdfTheme = document.getElementById('exp-pdf-theme').value;
    exportOpts.pdfHeader = document.getElementById('exp-pdf-header').checked;
    exportOpts.pdfPageNumbers = document.getElementById('exp-pdf-page-numbers').checked;
    exportOpts.pdfResults = document.getElementById('exp-pdf-results').checked;
    exportOpts.pdfStepCheck = document.getElementById('exp-pdf-step-check').checked;
    exportOpts.pdfPageHeaders = document.getElementById('exp-pdf-page-headers').checked;
    exportOpts.pdfPageBreaks = document.getElementById('exp-pdf-page-breaks').checked;
    exportOpts.pdfCurrentOnly = document.getElementById('exp-pdf-current-only').checked;

    exportOpts.mdMathStyle = document.getElementById('exp-md-math-style').value;
    exportOpts.mdGraphs = document.getElementById('exp-md-graphs').value;
    exportOpts.mdTitle = document.getElementById('exp-md-title').checked;
    exportOpts.mdResults = document.getElementById('exp-md-results').checked;
    exportOpts.mdPageSep = document.getElementById('exp-md-page-sep').checked;
    exportOpts.mdCurrentOnly = document.getElementById('exp-md-current-only').checked;

    exportOpts.texStandalone = document.getElementById('exp-tex-standalone').checked;
    exportOpts.texResults = document.getElementById('exp-tex-results').checked;
    exportOpts.texPageBreaks = document.getElementById('exp-tex-page-breaks').checked;
    exportOpts.texCurrentOnly = document.getElementById('exp-tex-current-only').checked;
    saveExportOpts();
  }

  function setExportFormatTab(fmt) {
    exportOpts.format = fmt;
    $exportFormatTabs.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.format === fmt);
    });
    $exportPanelPdf.classList.toggle('hidden', fmt !== 'pdf');
    $exportPanelMd.classList.toggle('hidden', fmt !== 'md');
    $exportPanelLatex.classList.toggle('hidden', fmt !== 'latex');

    if (fmt === 'pdf') {
      $btnExportConfirm.textContent = 'Exportálás PDF-be';
      $btnExportCopy.classList.add('hidden');
    } else if (fmt === 'md') {
      $btnExportConfirm.textContent = 'Mentés .md fájlba';
      $btnExportCopy.classList.remove('hidden');
    } else {
      $btnExportConfirm.textContent = 'Mentés .tex fájlba';
      $btnExportCopy.classList.remove('hidden');
    }
  }

  function openExportModal(initialFormat) {
    $exportPopover.classList.add('hidden');
    if (initialFormat) exportOpts.format = initialFormat;
    syncExportModalFromOpts();
    $exportModal.classList.remove('hidden');
  }

  function closeExportModal() {
    $exportModal.classList.add('hidden');
  }

  function getCleanExportBaseName() {
    return (doc.title || 'MatLap-jegyzet').replace(/[<>:"/\\|?*]/g, '').trim() || 'MatLap-jegyzet';
  }

  function formatMatrixToLatex(mat) {
    const rows = mat.map(r => r.map(v => (typeof v === 'number' ? String(Number(v.toFixed(6))) : String(v))).join(' & '));
    return `\\begin{pmatrix} ${rows.join(' \\\\ ')} \\end{pmatrix}`;
  }

  function formatEvalResultLatex(ev) {
    if (!ev || ev.kind === 'empty' || ev.kind === 'error') return '';
    if (ev.matrixValue) return `= ${formatMatrixToLatex(ev.matrixValue)}`;
    if (!ev.display) return '';
    let d = ev.display.trim();
    if (d.startsWith('⇒')) {
      return `\\Rightarrow ${window.MatLapRenderer.toLatex(d.slice(1).trim())}`;
    }
    if (d.startsWith('=')) {
      return `= ${window.MatLapRenderer.toLatex(d.slice(1).trim())}`;
    }
    return `\\quad \\text{(${d.replace(/[{}]/g, '')})}`;
  }

  function generateMarkdown(opts) {
    const flatBlocks = getAllBlocks().map(item => item.block);
    const { results } = window.MatLapEngine.evaluateDocument(flatBlocks, false);
    const pages = opts.mdCurrentOnly
      ? doc.pages.filter(p => p.id === activePageId)
      : doc.pages;

    const lines = [];
    if (opts.mdTitle) {
      lines.push(`# ${doc.title || 'MatLap Jegyzet'}`);
      lines.push('');
      lines.push(`> Készült a MatLap alkalmazással · ${new Date().toLocaleDateString('hu-HU')}`);
      lines.push('');
    }

    const useLatex = opts.mdMathStyle === 'latex';
    const showPageHeading = opts.mdPageSep && pages.length > 1;

    pages.forEach((page, pIdx) => {
      if (showPageHeading) {
        if (pIdx > 0) lines.push('---', '');
        lines.push(`## ${page.name || page.title || ((pIdx + 1) + '. lap')}`);
        lines.push('');
      }

      page.blocks.forEach(b => {
        if (b.type === 'heading') {
          const text = (b.content || '').trim();
          if (text) {
            lines.push(`${showPageHeading ? '###' : '##'} ${text}`, '');
          }
        } else if (b.type === 'text') {
          const raw = b.content || '';
          if (raw.trim()) {
            const converted = useLatex
              ? raw.replace(/\$([^$\n]+)\$/g, (_, m) => `$${window.MatLapRenderer.toLatex(m)}$`)
              : raw;
            lines.push(converted, '');
          }
        } else if (b.type === 'math') {
          const raw = (b.content || '').trim();
          if (!raw) return;
          const ev = results.get(b.id);
          if (useLatex) {
            let tex = window.MatLapRenderer.toLatex(raw);
            if (opts.mdResults && ev) {
              const resTex = formatEvalResultLatex(ev);
              if (resTex) tex += ` \\quad ${resTex}`;
            }
            lines.push('$$', tex, '$$', '');
          } else {
            const resSuffix = (opts.mdResults && ev && ev.display && ev.kind !== 'error')
              ? `   # ${ev.display}`
              : '';
            lines.push('```matlap', raw + resSuffix, '```', '');
          }
        } else if (b.type === 'table' && b.table && Array.isArray(b.table.rows) && b.table.rows.length > 0) {
          const rows = b.table.rows;
          const aligns = Array.isArray(b.table.aligns) ? b.table.aligns : [];
          const colCount = rows[0].length;
          const fmtCell = (val) => {
            let s = String(val ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
            if (useLatex) {
              s = s.replace(/\$([^$\n]+)\$/g, (_, m) => `$${window.MatLapRenderer.toLatex(m)}$`);
            }
            return s;
          };
          lines.push('| ' + rows[0].map(fmtCell).join(' | ') + ' |');
          const sepCells = [];
          for (let c = 0; c < colCount; c++) {
            const al = (aligns[0] && aligns[0][c]) || (aligns[1] && aligns[1][c]) || 'left';
            if (al === 'center') sepCells.push(':---:');
            else if (al === 'right') sepCells.push('---:');
            else sepCells.push('---');
          }
          lines.push('| ' + sepCells.join(' | ') + ' |');
          for (let r = 1; r < rows.length; r++) {
            lines.push('| ' + rows[r].map(fmtCell).join(' | ') + ' |');
          }
          lines.push('');
        } else if (b.type === 'image' && b.content) {
          const cap = (b.caption || '').trim();
          lines.push(`![${cap || 'Beszúrt kép'}](${b.content})`);
          if (cap) lines.push(`*${cap}*`);
          lines.push('');
        } else if (b.type === 'graph' && (b.content || '').trim()) {
          if (opts.mdGraphs === 'none') return;
          const exprs = b.content.split(';').map(s => s.trim()).filter(Boolean);
          if (opts.mdGraphs === 'image') {
            const rowEl = $pagesContainer.querySelector(`.block-row[data-id="${b.id}"]`);
            const canvas = rowEl && rowEl.querySelector('canvas.graph-canvas');
            if (canvas) {
              try {
                const dataUrl = canvas.toDataURL('image/png');
                lines.push(`![Grafikon: ${exprs.join(', ')}](${dataUrl})`, '');
                return;
              } catch (_) {}
            }
          }
          const formatted = exprs.map(ex => useLatex ? `$${window.MatLapRenderer.toLatex(ex)}$` : `\`${ex}\``).join(', ');
          lines.push(`**Grafikon:** ${formatted}`, '');
        }
      });
    });

    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function generateLatex(opts) {
    const flatBlocks = getAllBlocks().map(item => item.block);
    const { results } = window.MatLapEngine.evaluateDocument(flatBlocks, false);
    const pages = opts.texCurrentOnly
      ? doc.pages.filter(p => p.id === activePageId)
      : doc.pages;

    const body = [];
    pages.forEach((page, idx) => {
      if (idx > 0 && opts.texPageBreaks) body.push('\\newpage', '');
      page.blocks.forEach(b => {
        if (b.type === 'heading' && (b.content || '').trim()) {
          body.push(`\\section*{${b.content}}`, '');
        } else if (b.type === 'text' && (b.content || '').trim()) {
          const converted = (b.content || '').replace(/\$([^$\n]+)\$/g, (_, m) => `$${window.MatLapRenderer.toLatex(m)}$`);
          body.push(converted, '');
        } else if (b.type === 'math' && (b.content || '').trim()) {
          let tex = window.MatLapRenderer.toLatex(b.content);
          if (opts.texResults) {
            const resTex = formatEvalResultLatex(results.get(b.id));
            if (resTex) tex += ` \\quad ${resTex}`;
          }
          body.push(`\\[ ${tex} \\]`, '');
        } else if (b.type === 'table' && b.table && Array.isArray(b.table.rows) && b.table.rows.length > 0) {
          const cols = b.table.rows[0].length;
          const colSpec = 'l'.repeat(cols);
          body.push('\\begin{center}', `\\begin{tabular}{${colSpec}}`, '\\hline');
          b.table.rows.forEach((r, ri) => {
            const rowStr = r.map(c => String(c ?? '').replace(/([&#%_{}])/g, '\\$1')).join(' & ');
            body.push(rowStr + ' \\\\');
            if (ri === 0) body.push('\\hline');
          });
          body.push('\\hline', '\\end{tabular}', '\\end{center}', '');
        }
      });
    });

    if (!opts.texStandalone) {
      return `% ${doc.title || 'MatLap Jegyzet'}\n\n` + body.join('\n');
    }

    const safeTitle = (doc.title || 'MatLap Jegyzet').replace(/([&#%_{}])/g, '\\$1');
    return [
      '\\documentclass[12pt,a4paper]{article}',
      '\\usepackage[utf8]{inputenc}',
      '\\usepackage[T1]{fontenc}',
      '\\usepackage[magyar]{babel}',
      '\\usepackage{amsmath,amssymb}',
      '\\usepackage[margin=20mm]{geometry}',
      '',
      `\\title{${safeTitle}}`,
      '\\date{\\today}',
      '',
      '\\begin{document}',
      '\\maketitle',
      '',
      body.join('\n').trim(),
      '',
      '\\end{document}',
      ''
    ].join('\n');
  }

  function saveExportedTextFile(ext, content) {
    const cleanName = getCleanExportBaseName();
    const filename = `${cleanName}.${ext}`;
    if (hasNativeBridge()) {
      window.chrome.webview.postMessage(`EXPORT_FILE:${ext}\n${filename}\n${content}`);
      return;
    }
    const mime = ext === 'md' ? 'text/markdown;charset=utf-8' : 'application/x-tex;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`✓ Sikeresen exportálva: ${filename}`);
  }

  function exportLatex() {
    openExportModal('latex');
  }

  let pdfRestoreState = null;

  function finishPdfExportCleanup() {
    if (!pdfRestoreState) return;
    const { prevPageMode } = pdfRestoreState;
    pdfRestoreState = null;

    const dynStyle = document.getElementById('matlap-print-style');
    if (dynStyle) dynStyle.remove();

    document.documentElement.classList.remove('pdf-dark-mode');
    document.body.classList.remove(
      'pdf-hide-header',
      'pdf-hide-results',
      'pdf-hide-step-check',
      'pdf-hide-page-headers',
      'pdf-no-page-break'
    );

    if (settings.pageViewMode !== prevPageMode) {
      settings.pageViewMode = prevPageMode;
      renderAll();
    }
  }

  window.addEventListener('afterprint', () => {
    finishPdfExportCleanup();
  });

  function runPdfExport(opts) {
    closeExportModal();

    document.getElementById('print-title').textContent = doc.title || 'MatLap Jegyzet';
    document.getElementById('print-meta').textContent = 'Készült a MatLap alkalmazással · ' + new Date().toLocaleDateString('hu-HU');

    const prevPageMode = settings.pageViewMode;
    const targetPageMode = opts.pdfCurrentOnly ? 'tabs' : 'scroll';
    const isDarkPdf = opts.pdfTheme === 'dark';

    pdfRestoreState = { prevPageMode };

    // Apply print-only classes (never alters visible screen theme!)
    document.body.classList.toggle('pdf-hide-header', !opts.pdfHeader);
    document.body.classList.toggle('pdf-hide-results', !opts.pdfResults);
    document.body.classList.toggle('pdf-hide-step-check', !opts.pdfStepCheck);
    document.body.classList.toggle('pdf-hide-page-headers', !opts.pdfPageHeaders);
    document.body.classList.toggle('pdf-no-page-break', !opts.pdfPageBreaks);
    document.documentElement.classList.toggle('pdf-dark-mode', isDarkPdf);

    // Switch page mode if needed
    if (settings.pageViewMode !== targetPageMode) {
      settings.pageViewMode = targetPageMode;
      renderPages();
      recalculateAll();
    }

    // Paper sizes (inches) & margins (mm / inches)
    const paperSizes = {
      A4: { w: 8.27, h: 11.69, css: 'A4' },
      A5: { w: 5.83, h: 8.27, css: 'A5' },
      Letter: { w: 8.5, h: 11.0, css: 'letter' },
      Legal: { w: 8.5, h: 14.0, css: 'legal' }
    };
    const marginPresets = {
      none: { mm: 0, inch: 0 },
      narrow: { mm: 8, inch: 0.315 },
      normal: { mm: 15, inch: 0.59 },
      wide: { mm: 25, inch: 0.984 }
    };
    const paper = paperSizes[opts.pdfSize] || paperSizes.A4;
    const marg = marginPresets[opts.pdfMargin] || marginPresets.normal;
    const isLandscape = opts.pdfOrientation === 'landscape';
    const scale = Math.max(0.5, Math.min(2, Number(opts.pdfScale) || 1));

    // Dynamic @page style (also fixes browser print & dark full-bleed padding)
    let dynStyle = document.getElementById('matlap-print-style');
    if (dynStyle) dynStyle.remove();
    dynStyle = document.createElement('style');
    dynStyle.id = 'matlap-print-style';
    if (isDarkPdf) {
      dynStyle.textContent = `
        @page { size: ${paper.css} ${opts.pdfOrientation}; margin: 0; background: #1b2029; }
        @media print {
          .paper-sheet { padding: ${marg.mm}mm !important; }
        }
      `;
    } else {
      dynStyle.textContent = `
        @page { size: ${paper.css} ${opts.pdfOrientation}; margin: ${marg.mm}mm; background: #ffffff; }
      `;
    }
    document.head.appendChild(dynStyle);

    if (hasNativeBridge()) {
      const cleanName = getCleanExportBaseName();
      const showFooter = !!opts.pdfPageNumbers && !isDarkPdf;
      const bottomMarginIn = showFooter ? Math.max(marg.inch, 0.45) : marg.inch;

      const cdpParams = {
        landscape: isLandscape,
        displayHeaderFooter: showFooter,
        printBackground: true,
        preferCSSPageSize: false,
        paperWidth: paper.w,
        paperHeight: paper.h,
        marginTop: isDarkPdf ? 0 : marg.inch,
        marginBottom: isDarkPdf ? 0 : bottomMarginIn,
        marginLeft: isDarkPdf ? 0 : marg.inch,
        marginRight: isDarkPdf ? 0 : marg.inch,
        scale: scale
      };

      if (showFooter) {
        cdpParams.headerTemplate = '<div></div>';
        cdpParams.footerTemplate =
          '<div style="width:100%;font-size:9px;font-family:Segoe UI,Arial,sans-serif;color:#64748b;text-align:center;padding:0 12px;">' +
          '<span class="pageNumber"></span> / <span class="totalPages"></span>' +
          '</div>';
      }

      // Wait two frames so theme & canvases fully repaint before PDF capture
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.chrome.webview.postMessage('EXPORT_PDF:' + cleanName + '.pdf\n' + JSON.stringify(cdpParams));
        });
      });
      return;
    }

    // Browser fallback
    requestAnimationFrame(() => {
      window.print();
      setTimeout(finishPdfExportCleanup, 300);
    });
  }

  function printDocument() {
    openExportModal('pdf');
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
    graphControllers.forEach(c => c.draw());
    if (whiteboardCtrl && isWhiteboardOpen) whiteboardCtrl.draw();
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  }

  // ===== Event Wiring =====
  $docTitle.addEventListener('input', () => {
    doc.title = $docTitle.value;
    persistLocal();
  });

  $btnAddPage.addEventListener('click', addNewPage);
  $btnAddPageTab.addEventListener('click', addNewPage);

  document.getElementById('btn-notebooks').addEventListener('click', openNotebooksModal);
  document.getElementById('btn-close-notebooks').addEventListener('click', closeNotebooksModal);
  $notebooksModal.addEventListener('click', (e) => { if (e.target === $notebooksModal) closeNotebooksModal(); });

  document.getElementById('btn-nb-pick-root').addEventListener('click', () => {
    if (hasNativeBridge()) window.chrome.webview.postMessage('PICK_NOTEBOOKS_ROOT');
  });
  document.getElementById('btn-nb-explorer').addEventListener('click', () => {
    if (hasNativeBridge()) window.chrome.webview.postMessage('OPEN_EXPLORER:' + (selectedNotebookPath || notebooksState.root || ''));
  });

  $nbCreateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('nb-new-name');
    const name = inp.value.trim();
    if (!name || !hasNativeBridge()) return;
    window.chrome.webview.postMessage('CREATE_NOTEBOOK:' + name);
    inp.value = '';
    showToast(`Füzet létrehozva: ${name}`);
  });

  $nbNewFileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('nb-new-file-name');
    const rawName = inp.value.trim();
    if (!rawName || !selectedNotebookPath || !hasNativeBridge()) {
      showToast('Előbb válassz egy füzetet!');
      return;
    }
    const clean = rawName.replace(/[<>:"/\\|?*]/g, '').trim();
    if (!clean) return;
    const newPath = selectedNotebookPath + '\\' + clean + '.matlap';
    doc = {
      format: 'matlap',
      version: 2,
      id: 'doc_' + Date.now(),
      title: clean,
      updatedAt: Date.now(),
      pages: [{ id: uid('p'), name: '1. lap', blocks: [{ id: uid(), type: 'math', content: '' }] }]
    };
    currentFilePath = newPath;
    activePageId = doc.pages[0].id;
    focusedBlockId = doc.pages[0].blocks[0].id;
    renderAll();
    window.chrome.webview.postMessage('SAVE_DIRECT:' + newPath + '\n' + buildSavePayload());
    inp.value = '';
    closeNotebooksModal();
    focusBlockInput(focusedBlockId);
  });

  $btnZoomIn.addEventListener('click', () => setZoom(settings.zoomLevel + 10));
  $btnZoomOut.addEventListener('click', () => setZoom(settings.zoomLevel - 10));
  $btnZoomReset.addEventListener('click', () => setZoom(100));

  $editorViewport.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    if (e.target.closest('.graph-canvas')) return;
    e.preventDefault();
    setZoom(settings.zoomLevel + (e.deltaY < 0 ? 10 : -10));
  }, { passive: false });

  document.getElementById('btn-new-doc').addEventListener('click', createNewDoc);
  document.getElementById('btn-save').addEventListener('click', () => saveDocument(false, false));
  document.getElementById('btn-save-as').addEventListener('click', () => saveDocument(false, true));
  document.getElementById('btn-pdf').addEventListener('click', () => openExportModal('pdf'));
  document.getElementById('btn-export-md').addEventListener('click', () => openExportModal('md'));
  document.getElementById('btn-import').addEventListener('click', triggerOpenFile);
  document.getElementById('btn-export-latex').addEventListener('click', () => openExportModal('latex'));

  // Export Modal wiring
  $exportFormatTabs.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setExportFormatTab(btn.dataset.format);
      saveExportOpts();
    });
  });
  document.getElementById('btn-close-export').addEventListener('click', closeExportModal);
  document.getElementById('btn-export-cancel').addEventListener('click', closeExportModal);
  $exportModal.addEventListener('click', (e) => { if (e.target === $exportModal) closeExportModal(); });

  $btnExportCopy.addEventListener('click', () => {
    readExportOptsFromModal();
    if (exportOpts.format === 'md') {
      const md = generateMarkdown(exportOpts);
      navigator.clipboard?.writeText(md)
        .then(() => { closeExportModal(); showToast('Markdown kód a vágólapra másolva!'); })
        .catch(() => showToast('Nem sikerült a vágólapra másolni.'));
    } else if (exportOpts.format === 'latex') {
      const tex = generateLatex(exportOpts);
      navigator.clipboard?.writeText(tex)
        .then(() => { closeExportModal(); showToast('LaTeX kód a vágólapra másolva!'); })
        .catch(() => showToast('Nem sikerült a vágólapra másolni.'));
    }
  });

  $btnExportConfirm.addEventListener('click', () => {
    readExportOptsFromModal();
    if (exportOpts.format === 'pdf') {
      runPdfExport(exportOpts);
    } else if (exportOpts.format === 'md') {
      const md = generateMarkdown(exportOpts);
      closeExportModal();
      saveExportedTextFile('md', md);
    } else if (exportOpts.format === 'latex') {
      const tex = generateLatex(exportOpts);
      closeExportModal();
      saveExportedTextFile('tex', tex);
    }
  });
  document.getElementById('btn-add-math').addEventListener('click', () => insertBlockAfter(focusedBlockId, 'math', ''));
  document.getElementById('btn-add-text').addEventListener('click', () => insertBlockAfter(focusedBlockId, 'text', ''));
  document.getElementById('btn-add-heading').addEventListener('click', () => insertBlockAfter(focusedBlockId, 'heading', ''));
  document.getElementById('btn-add-graph').addEventListener('click', () => insertBlockAfter(focusedBlockId, 'graph', 'x^2 - 4x + 3'));
  document.getElementById('btn-add-table').addEventListener('click', insertTableBlock);
  document.getElementById('btn-add-image').addEventListener('click', () => $fileInsertImage.click());
  $fileInsertImage.addEventListener('change', (e) => {
    if (e.target.files[0]) insertImageFromFile(e.target.files[0]);
    e.target.value = '';
  });
  $btnToggleWhiteboard.addEventListener('click', () => {
    if (isViewMode) return;
    setWhiteboardOpen(!isWhiteboardOpen);
  });
  document.getElementById('btn-toggle-view-mode').addEventListener('click', () => setViewMode(!isViewMode));
  document.getElementById('toggle-view-mode').addEventListener('change', (e) => setViewMode(e.target.checked));

  // Paste image directly from clipboard (Ctrl+V)
  window.addEventListener('paste', (e) => {
    if (isWhiteboardOpen || isViewMode) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          insertImageFromFile(file);
          return;
        }
      }
    }
  });
  document.getElementById('btn-cmd-palette').addEventListener('click', openCmdPalette);
  document.getElementById('btn-print').addEventListener('click', printDocument);
  document.getElementById('btn-theme').addEventListener('click', toggleTheme);

  $fileImport.addEventListener('change', (e) => {
    if (e.target.files[0]) importJsonFile(e.target.files[0]);
    e.target.value = '';
  });

  document.getElementById('btn-shortcuts').addEventListener('click', () => $shortcutsModal.classList.remove('hidden'));
  document.getElementById('btn-close-shortcuts').addEventListener('click', () => $shortcutsModal.classList.add('hidden'));
  $shortcutsModal.addEventListener('click', (e) => { if (e.target === $shortcutsModal) $shortcutsModal.classList.add('hidden'); });

  window.addEventListener('keydown', (e) => {
    // 1. Recording a shortcut for an existing Quick Ribbon item
    if (recordingRibbonIdx !== -1 && !$ribbonModal.classList.contains('hidden')) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        recordingRibbonIdx = -1;
        renderRibbonManageList();
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        const idx = recordingRibbonIdx;
        recordingRibbonIdx = -1;
        assignRibbonShortcut(idx, '');
        showToast('Gyorsgomb törölve.');
        return;
      }
      const sc = eventToShortcutString(e, false);
      if (sc) {
        const idx = recordingRibbonIdx;
        const lbl = ribbonItems[idx]?.label || '';
        recordingRibbonIdx = -1;
        assignRibbonShortcut(idx, sc);
        showToast(`Gyorsgomb beállítva (${lbl}): ${sc}`);
      }
      return;
    }

    // 2. Execute Quick Ribbon keyboard shortcuts while editing/typing
    if (!isWhiteboardOpen && !isViewMode) {
      const anyModalOpen = !$cmdModal.classList.contains('hidden') ||
        !$notebooksModal.classList.contains('hidden') ||
        !$ribbonModal.classList.contains('hidden') ||
        !$shortcutsModal.classList.contains('hidden') ||
        !$confirmDeleteModal.classList.contains('hidden') ||
        !$exportModal.classList.contains('hidden') ||
        !$unsavedCloseModal.classList.contains('hidden');
      if (!anyModalOpen) {
        const sc = eventToShortcutString(e, false);
        if (sc) {
          const match = ribbonItems.find(it => it.shortcut && it.shortcut === sc);
          if (match) {
            e.preventDefault();
            e.stopPropagation();
            insertRibbonItem(match);
            return;
          }
        }
      }
    }

    if (isWhiteboardOpen && !e.target.matches('input, textarea')) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault(); whiteboardCtrl?.undo(); return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault(); whiteboardCtrl?.redo(); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault(); whiteboardCtrl?.selectAll(); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault(); whiteboardCtrl?.duplicateSelected(); return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault(); whiteboardCtrl?.deleteSelected(); return;
      }
      // Single-key Miro tool shortcuts (when no Ctrl/Alt/Meta held)
      if (!e.ctrlKey && !e.altKey && !e.metaKey && selectWbToolFn) {
        const keyMap = {
          v: 'select',
          p: 'pen',
          h: 'highlighter',
          s: 'sticky',
          f: 'frame',
          t: 'text',
          a: 'arrow',
          l: 'line',
          r: 'rrect',
          d: 'diamond',
          o: 'circle',
          e: 'eraser',
          c: 'crop'
        };
        const k = e.key.toLowerCase();
        if (keyMap[k]) {
          e.preventDefault();
          selectWbToolFn(keyMap[k]);
          return;
        }
        if (k === '0') {
          e.preventDefault();
          whiteboardCtrl?.fitToContent();
          return;
        }
        if (e.key === 'Escape') {
          selectWbToolFn('select');
          return;
        }
      }
    }
    if (!isWhiteboardOpen && !isViewMode && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      // Do not hijack arrows when Command Palette or any modal is open
      const modalOpen = !$cmdModal.classList.contains('hidden') ||
        !$notebooksModal.classList.contains('hidden') ||
        !$ribbonModal.classList.contains('hidden') ||
        !$shortcutsModal.classList.contains('hidden') ||
        !$confirmDeleteModal.classList.contains('hidden') ||
        !$exportModal.classList.contains('hidden') ||
        !$unsavedCloseModal.classList.contains('hidden');
      if (!modalOpen && !e.target.matches('select, .page-rename-input, .doc-title-input')) {
        const visible = settings.pageViewMode === 'tabs'
          ? (doc.pages.find(p => p.id === activePageId)?.blocks || [])
          : getAllBlocks().map(i => i.block);
        if (visible.length > 0) {
          const activeRow = document.activeElement && document.activeElement.closest('.block-row');
          const curId = (activeRow && activeRow.dataset.id) || focusedBlockId || visible[0].id;
          const idx = visible.findIndex(b => b.id === curId);
          const dir = e.key === 'ArrowUp' ? -1 : 1;
          const nextIdx = idx === -1 ? 0 : Math.max(0, Math.min(visible.length - 1, idx + dir));
          e.preventDefault();
          clearBlockSelection();
          focusBlockInput(visible[nextIdx].id);
          const nextRow = $pagesContainer.querySelector(`.block-row[data-id="${visible[nextIdx].id}"]`);
          if (nextRow) nextRow.scrollIntoView({ block: 'nearest' });
          return;
        }
      }
    }
    if (!isWhiteboardOpen && !isViewMode && e.shiftKey && !e.altKey && !e.ctrlKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      extendBlockSelectionByArrow(e.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (!isWhiteboardOpen && !isViewMode && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      moveBlocksByKeyboard(e.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (!isWhiteboardOpen && !isViewMode && selectedBlockIds.size > 0 && (e.key === 'Delete' || e.key === 'Backspace')) {
      if (!e.target.matches('input, textarea') || selectedBlockIds.size > 1) {
        e.preventDefault();
        deleteSelectedBlocks();
        return;
      }
    }
    if (!isWhiteboardOpen && !isViewMode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      const inField = e.target.matches('input, textarea');
      // If not in an input, OR all text inside the input is already selected -> select all blocks!
      const alreadyAllSelected = inField && e.target.selectionStart === 0 && e.target.selectionEnd === e.target.value.length;
      if (!inField || alreadyAllSelected) {
        e.preventDefault();
        selectAllVisibleBlocks();
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if ($cmdModal.classList.contains('hidden')) openCmdPalette();
      else closeCmdPalette();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveDocument(false, true);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveDocument(false, false);
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
      e.preventDefault();
      setZoom(settings.zoomLevel + 10);
    } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
      e.preventDefault();
      setZoom(settings.zoomLevel - 10);
    } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
      e.preventDefault();
      setZoom(100);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      triggerOpenFile();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      setViewMode(!isViewMode);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      if (isViewMode) return;
      e.preventDefault();
      applyBold();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      if (isViewMode) return;
      e.preventDefault();
      applyItalic();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
      if (isViewMode) return;
      e.preventDefault();
      applyUnderline();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      openExportModal('pdf');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
      if (isViewMode) return;
      e.preventDefault();
      insertBlockAfter(focusedBlockId, 'graph', 'x^2 - 4x + 3');
    } else if (e.key === 'F1') {
      e.preventDefault();
      $shortcutsModal.classList.toggle('hidden');
    } else if (e.key === 'Escape') {
      clearBlockSelection();
      closeCmdPalette();
      closeRibbonModal();
      closeNotebooksModal();
      closeConfirmDeleteModal();
      closeExportModal();
      closeUnsavedModal();
      $collabModal.classList.add('hidden');
      $colorPopover.classList.add('hidden');
      $viewPopover.classList.add('hidden');
      $exportPopover.classList.add('hidden');
      $shortcutsModal.classList.add('hidden');
    }
  });

  window.addEventListener('dragover', (e) => { e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (/\.(matlap|json)$/i.test(file.name)) {
      importJsonFile(file);
    } else if (/^image\//.test(file.type) || /\.svg$/i.test(file.name)) {
      insertImageFromFile(file);
    }
  });

  window.addEventListener('resize', () => {
    graphControllers.forEach(c => c.draw());
    if (whiteboardCtrl && isWhiteboardOpen) whiteboardCtrl.draw();
  });

  window.addEventListener('beforeunload', (e) => {
    saveSessionState();
    if (isDirty && !hasNativeBridge()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  let manualUpdateCheck = false;
  const $updateModal = document.getElementById('update-modal');

  document.getElementById('btn-check-update').addEventListener('click', () => {
    $viewPopover.classList.add('hidden');
    if (!hasNativeBridge()) {
      showToast('A frissítés keresése a Desktop MatLap.exe alkalmazásban működik.');
      return;
    }
    manualUpdateCheck = true;
    showToast('Frissítések keresése...');
    window.chrome.webview.postMessage('CHECK_UPDATE');
  });

  document.getElementById('btn-update-later').addEventListener('click', () => $updateModal.classList.add('hidden'));
  $updateModal.addEventListener('click', (e) => { if (e.target === $updateModal) $updateModal.classList.add('hidden'); });
  document.getElementById('btn-update-now').addEventListener('click', () => {
    $updateModal.classList.add('hidden');
    showToast('Frissítés letöltése és telepítése...');
    if (hasNativeBridge()) window.chrome.webview.postMessage('DO_UPDATE');
  });

  // ===== Custom Context Menu =====
  function duplicateBlockIds(ids) {
    if (isViewMode || !ids || ids.length === 0) return;
    const idSet = new Set(ids);
    let lastNewId = null;
    doc.pages.forEach(page => {
      const nextBlocks = [];
      page.blocks.forEach(b => {
        nextBlocks.push(b);
        if (idSet.has(b.id)) {
          const clone = JSON.parse(JSON.stringify(b));
          clone.id = uid();
          nextBlocks.push(clone);
          lastNewId = clone.id;
        }
      });
      page.blocks = nextBlocks;
    });
    if (lastNewId) {
      clearBlockSelection();
      focusedBlockId = lastNewId;
      persistLocal();
      renderPages();
      recalculateAll();
      focusBlockInput(lastNewId);
      showToast(ids.length > 1 ? `${ids.length} blokk duplikálva` : 'Sor duplikálva');
    }
  }

  function convertBlockType(blockId, newType) {
    if (isViewMode) return;
    const loc = findBlockLocation(blockId);
    if (!loc || loc.block.type === newType) return;
    loc.block.type = newType;
    persistLocal();
    renderPages();
    recalculateAll();
    focusBlockInput(blockId);
  }

  function initContextMenu() {
    const $ctxMenu = document.getElementById('ctx-menu');
    if (!$ctxMenu) return;

    let open = false;
    let activeIdx = -1;

    function closeMenu() {
      if (!open) return;
      open = false;
      activeIdx = -1;
      $ctxMenu.classList.add('hidden');
      $ctxMenu.innerHTML = '';
    }

    function getFocusableItems() {
      return Array.from($ctxMenu.querySelectorAll('.ctx-item:not(:disabled)'));
    }

    function setActiveItem(idx) {
      const items = getFocusableItems();
      items.forEach(el => el.classList.remove('active'));
      if (idx >= 0 && idx < items.length) {
        activeIdx = idx;
        items[idx].classList.add('active');
      } else {
        activeIdx = -1;
      }
    }

    function renderEntries(entries) {
      $ctxMenu.innerHTML = '';
      entries.forEach(entry => {
        if (!entry) return;
        if (entry.type === 'divider') {
          const d = document.createElement('div');
          d.className = 'ctx-divider';
          $ctxMenu.appendChild(d);
          return;
        }
        if (entry.type === 'header') {
          const h = document.createElement('div');
          h.className = 'ctx-header';
          h.textContent = entry.label;
          $ctxMenu.appendChild(h);
          return;
        }
        if (entry.type === 'strip') {
          const strip = document.createElement('div');
          strip.className = 'ctx-strip';
          entry.buttons.forEach(b => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ctx-strip-btn' + (b.active ? ' is-on' : '');
            btn.innerHTML = b.html || escapeHtml(b.label || '');
            if (b.title) btn.title = b.title;
            btn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              closeMenu();
              if (b.action) b.action();
            });
            strip.appendChild(btn);
          });
          $ctxMenu.appendChild(strip);
          return;
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ctx-item' + (entry.danger ? ' danger' : '');
        btn.setAttribute('role', 'menuitem');
        if (entry.disabled) btn.disabled = true;

        const left = document.createElement('span');
        left.className = 'ctx-item-left';
        const icon = document.createElement('span');
        icon.className = 'ctx-icon';
        icon.textContent = entry.icon || '';
        const lbl = document.createElement('span');
        lbl.className = 'ctx-label';
        lbl.textContent = entry.label;
        left.appendChild(icon);
        left.appendChild(lbl);
        btn.appendChild(left);

        if (entry.kbd) {
          const kbd = document.createElement('span');
          kbd.className = 'ctx-kbd';
          kbd.textContent = entry.kbd;
          btn.appendChild(kbd);
        }

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (entry.disabled) return;
          closeMenu();
          if (entry.action) entry.action();
        });
        $ctxMenu.appendChild(btn);
      });
    }

    function openAt(clientX, clientY, entries) {
      // Remove leading/trailing/consecutive dividers
      const cleaned = [];
      entries.forEach(it => {
        if (!it) return;
        if (it.type === 'divider') {
          if (cleaned.length === 0 || cleaned[cleaned.length - 1].type === 'divider') return;
        }
        cleaned.push(it);
      });
      while (cleaned.length > 0 && cleaned[cleaned.length - 1].type === 'divider') cleaned.pop();
      if (cleaned.length === 0) return;

      renderEntries(cleaned);
      $ctxMenu.classList.remove('hidden');
      open = true;
      activeIdx = -1;

      // Smart viewport positioning
      const mw = $ctxMenu.offsetWidth;
      const mh = $ctxMenu.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 8;
      let left = clientX;
      let top = clientY;
      if (left + mw + pad > vw) left = Math.max(pad, vw - mw - pad);
      if (top + mh + pad > vh) top = Math.max(pad, vh - mh - pad);
      $ctxMenu.style.left = left + 'px';
      $ctxMenu.style.top = top + 'px';
    }

    function pasteIntoInput(inputEl, blockId) {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        showToast('Használd a Ctrl+V billentyűkombinációt a beillesztéshez');
        return;
      }
      navigator.clipboard.readText().then(text => {
        if (!text) return;
        if (inputEl && !inputEl.readOnly) {
          const s = inputEl.selectionStart ?? inputEl.value.length;
          const e = inputEl.selectionEnd ?? inputEl.value.length;
          inputEl.value = inputEl.value.slice(0, s) + text + inputEl.value.slice(e);
          inputEl.selectionStart = inputEl.selectionEnd = s + text.length;
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
          inputEl.focus();
        } else if (blockId) {
          const loc = findBlockLocation(blockId);
          if (loc && (loc.block.type === 'math' || loc.block.type === 'text' || loc.block.type === 'heading')) {
            loc.block.content = (loc.block.content || '') + text;
            persistLocal();
            renderPages();
            recalculateAll();
            focusBlockInput(blockId);
          }
        }
      }).catch(() => {
        showToast('A böngésző blokkolta a vágólap olvasását — használd a Ctrl+V-t');
      });
    }

    document.addEventListener('contextmenu', (e) => {
      // Whiteboard canvas handles right-click pan/cancel itself
      if (e.target.closest('#wb-canvas')) return;

      e.preventDefault();

      // 1. Page tab context menu
      const pageTab = e.target.closest('.page-tab');
      if (pageTab && pageTab.dataset.pageId) {
        const pid = pageTab.dataset.pageId;
        const page = doc.pages.find(p => p.id === pid);
        const entries = [
          { type: 'header', label: page ? page.name : 'Lap' }
        ];
        if (!isViewMode) {
          entries.push(
            {
              icon: '✏',
              label: 'Lap átnevezése',
              action: () => pageTab.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
            },
            {
              icon: '＋',
              label: 'Új lap hozzáadása',
              action: () => addNewPage()
            }
          );
          if (doc.pages.length > 1) {
            entries.push(
              { type: 'divider' },
              {
                icon: '🗑',
                label: 'Lap törlése',
                danger: true,
                action: () => removePage(pid)
              }
            );
          }
        } else {
          entries.push({
            icon: '✏',
            label: 'Szerkesztés mód',
            kbd: 'Ctrl+E',
            action: () => setViewMode(false)
          });
        }
        openAt(e.clientX, e.clientY, entries);
        return;
      }

      // 2. Document block context menu
      const row = e.target.closest('.block-row');
      if (row && row.dataset.id) {
        const blockId = row.dataset.id;
        const loc = findBlockLocation(blockId);
        if (!loc) return;
        const block = loc.block;

        // 2a. Multi-block selection menu if right-clicked on one of multiple selected blocks
        if (selectedBlockIds.size > 1 && selectedBlockIds.has(blockId)) {
          const selIds = Array.from(selectedBlockIds);
          const entries = [
            { type: 'header', label: `${selIds.length} elem kijelölve` },
            {
              icon: '📋',
              label: 'Kijelölt blokkok másolása',
              kbd: 'Ctrl+C',
              action: () => {
                const lines = getAllBlocks()
                  .filter(i => selectedBlockIds.has(i.block.id))
                  .map(i => i.block.content || '')
                  .filter(Boolean)
                  .join('\n');
                navigator.clipboard?.writeText(lines).then(() => showToast('Kijelölt blokkok másolva'));
              }
            }
          ];
          if (!isViewMode) {
            entries.push(
              {
                icon: '📑',
                label: 'Kijelöltek duplikálása',
                action: () => duplicateBlockIds(selIds)
              },
              { type: 'divider' },
              {
                type: 'strip',
                buttons: [
                  { html: '<strong>B</strong>', title: 'Félkövér', action: () => applyBold() },
                  { html: '<em>I</em>', title: 'Dőlt', action: () => applyItalic() },
                  { html: '<u>U</u>', title: 'Aláhúzott', action: () => applyUnderline() },
                  { html: '⬅', title: 'Balra igazítás', action: () => updateFocusedBlockStyle(s => { s.align = 'left'; }) },
                  { html: '⬌', title: 'Középre igazítás', action: () => updateFocusedBlockStyle(s => { s.align = 'center'; }) },
                  { html: '➡', title: 'Jobbra igazítás', action: () => updateFocusedBlockStyle(s => { s.align = 'right'; }) }
                ]
              },
              { type: 'divider' },
              {
                icon: '↑',
                label: 'Mozgatás fel',
                kbd: 'Alt+↑',
                action: () => moveBlocksByKeyboard(-1)
              },
              {
                icon: '↓',
                label: 'Mozgatás le',
                kbd: 'Alt+↓',
                action: () => moveBlocksByKeyboard(1)
              },
              { type: 'divider' },
              {
                icon: '🗑',
                label: `Kijelöltek törlése (${selIds.length})`,
                kbd: 'Del',
                danger: true,
                action: () => deleteSelectedBlocks()
              }
            );
          }
          openAt(e.clientX, e.clientY, entries);
          return;
        }

        // 2b. Single block context menu
        setFocusedBlock(blockId);
        const inputEl = e.target.closest('input, textarea') || row.querySelector('input, textarea');
        const hasInputSel = !!(inputEl && inputEl.selectionStart !== inputEl.selectionEnd);
        const selText = hasInputSel ? inputEl.value.slice(inputEl.selectionStart, inputEl.selectionEnd) : '';
        const entries = [];

        // Clipboard actions
        entries.push(
          {
            icon: '✂',
            label: 'Kivágás',
            kbd: 'Ctrl+X',
            disabled: isViewMode || !hasInputSel,
            action: () => {
              if (!inputEl || !hasInputSel) return;
              const s = inputEl.selectionStart, en = inputEl.selectionEnd;
              navigator.clipboard?.writeText(selText);
              inputEl.value = inputEl.value.slice(0, s) + inputEl.value.slice(en);
              inputEl.selectionStart = inputEl.selectionEnd = s;
              inputEl.dispatchEvent(new Event('input', { bubbles: true }));
              inputEl.focus();
            }
          },
          {
            icon: '📋',
            label: hasInputSel ? 'Kijelölés másolása' : 'Sor másolása',
            kbd: 'Ctrl+C',
            disabled: !hasInputSel && !(block.content || '').trim(),
            action: () => {
              const txt = hasInputSel ? selText : (block.content || '');
              navigator.clipboard?.writeText(txt).then(() => showToast('Vágólapra másolva'));
            }
          },
          {
            icon: '📥',
            label: 'Beillesztés',
            kbd: 'Ctrl+V',
            disabled: isViewMode || (block.type !== 'math' && block.type !== 'text' && block.type !== 'heading' && block.type !== 'graph'),
            action: () => pasteIntoInput(inputEl, blockId)
          }
        );

        // Math-specific smart actions
        if (block.type === 'math' && (block.content || '').trim()) {
          const { results } = window.MatLapEngine.evaluateDocument(getAllBlocks().map(i => i.block), false);
          const ev = results.get(blockId);
          entries.push({ type: 'divider' });
          entries.push({
            icon: '∑',
            label: 'LaTeX másolása',
            action: () => {
              const tex = window.MatLapRenderer.toLatex(block.content);
              navigator.clipboard?.writeText(tex).then(() => showToast('LaTeX vágólapra másolva!'));
            }
          });
          if (ev && ev.display && ev.kind !== 'error' && ev.kind !== 'empty') {
            entries.push({
              icon: '=',
              label: 'Eredmény másolása',
              action: () => {
                const clean = ev.display.replace(/^[=⇒]\s*/, '');
                navigator.clipboard?.writeText(clean).then(() => showToast('Eredmény másolva!'));
              }
            });
          }
          if (!isViewMode && ev && ev.canPlot && ev.plotExpr) {
            entries.push({
              icon: '📈',
              label: 'Grafikon beszúrása alá',
              action: () => insertBlockAfter(blockId, 'graph', ev.plotExpr)
            });
          }
        }

        // Inline math wrap for selected text in text block
        if (!isViewMode && block.type === 'text' && hasInputSel) {
          entries.push(
            { type: 'divider' },
            {
              icon: '$',
              label: 'Képletbe foglalás ($...$)',
              action: () => {
                inputEl.focus();
                wrapTextSelection('$', '$');
              }
            }
          );
        }

        // Formatting & alignment quick strip
        if (!isViewMode && (block.type === 'math' || block.type === 'text' || block.type === 'heading')) {
          const st = block.style || {};
          const effAlign = getEffectiveAlign(block);
          const stripBtns = [];
          if (block.type === 'text' || block.type === 'heading') {
            stripBtns.push(
              { html: '<strong>B</strong>', title: 'Félkövér', active: !!st.bold, action: () => applyBold() },
              { html: '<em>I</em>', title: 'Dőlt', active: !!st.italic, action: () => applyItalic() },
              { html: '<u>U</u>', title: 'Aláhúzott', active: !!st.underline, action: () => applyUnderline() }
            );
          }
          stripBtns.push(
            { html: '⬅', title: 'Balra igazítás', active: effAlign === 'left', action: () => updateFocusedBlockStyle(s => { s.align = 'left'; }) },
            { html: '⬌', title: 'Középre igazítás', active: effAlign === 'center', action: () => updateFocusedBlockStyle(s => { s.align = 'center'; }) },
            { html: '➡', title: 'Jobbra igazítás', active: effAlign === 'right', action: () => updateFocusedBlockStyle(s => { s.align = 'right'; }) }
          );
          entries.push({ type: 'divider' }, { type: 'strip', buttons: stripBtns });

          // Type conversion strip
          entries.push({
            type: 'strip',
            buttons: [
              { label: '∑ Képlet', title: 'Átalakítás képlet sorrá', active: block.type === 'math', action: () => convertBlockType(blockId, 'math') },
              { label: 'T Szöveg', title: 'Átalakítás szöveggé', active: block.type === 'text', action: () => convertBlockType(blockId, 'text') },
              { label: 'H Cím', title: 'Átalakítás fejezetcímmé', active: block.type === 'heading', action: () => convertBlockType(blockId, 'heading') }
            ]
          });
        }

        // Insert & block structure actions
        if (!isViewMode) {
          entries.push(
            { type: 'divider' },
            {
              icon: '＋',
              label: 'Képlet sor beszúrása alá',
              kbd: 'Enter',
              action: () => insertBlockAfter(blockId, 'math', '')
            },
            {
              icon: '¶',
              label: 'Szöveg beszúrása alá',
              action: () => insertBlockAfter(blockId, 'text', '')
            },
            {
              type: 'strip',
              buttons: [
                { label: 'H Cím', title: 'Fejezetcím beszúrása alá', action: () => insertBlockAfter(blockId, 'heading', '') },
                { label: '⊞ Tábla', title: 'Táblázat beszúrása alá', action: () => insertTableBlock() },
                { label: '📈 Graf', title: 'Grafikon beszúrása alá', action: () => insertBlockAfter(blockId, 'graph', 'x^2') },
                { label: '🖼 Kép', title: 'Kép beszúrása', action: () => $fileInsertImage.click() }
              ]
            },
            { type: 'divider' },
            {
              icon: '📑',
              label: 'Sor duplikálása',
              action: () => duplicateBlockIds([blockId])
            },
            {
              icon: '↑',
              label: 'Mozgatás fel',
              kbd: 'Alt+↑',
              action: () => moveBlocksByKeyboard(-1)
            },
            {
              icon: '↓',
              label: 'Mozgatás le',
              kbd: 'Alt+↓',
              action: () => moveBlocksByKeyboard(1)
            },
            { type: 'divider' },
            {
              icon: '🗑',
              label: 'Sor törlése',
              kbd: 'Del',
              danger: true,
              action: () => removeBlock(blockId)
            }
          );
        }

        openAt(e.clientX, e.clientY, entries);
        return;
      }

      // 3. General / empty page context menu
      const sheet = e.target.closest('.paper-sheet');
      const targetPageId = (sheet && sheet.dataset.pageId) || activePageId;
      const entries = [];
      if (!isViewMode) {
        entries.push(
          { type: 'header', label: 'Beszúrás' },
          {
            icon: '∑',
            label: 'Új képlet sor',
            action: () => insertBlockAfter(null, 'math', '', targetPageId)
          },
          {
            icon: '¶',
            label: 'Új szöveg / magyarázat',
            action: () => insertBlockAfter(null, 'text', '', targetPageId)
          },
          {
            icon: 'H',
            label: 'Új fejezetcím',
            action: () => insertBlockAfter(null, 'heading', '', targetPageId)
          },
          {
            type: 'strip',
            buttons: [
              { label: '⊞ Tábla', title: 'Táblázat beszúrása', action: () => insertTableBlock() },
              { label: '📈 Graf', title: 'Grafikon beszúrása', action: () => insertBlockAfter(null, 'graph', 'x^2', targetPageId) },
              { label: '🖼 Kép', title: 'Kép beszúrása', action: () => $fileInsertImage.click() }
            ]
          },
          { type: 'divider' },
          {
            icon: '📄',
            label: 'Új lap hozzáadása',
            action: () => addNewPage()
          },
          {
            icon: '⬚',
            label: 'Összes blokk kijelölése',
            kbd: 'Ctrl+A',
            action: () => selectAllVisibleBlocks()
          }
        );
      }

      entries.push(
        { type: 'divider' },
        {
          icon: isViewMode ? '✏' : '👁',
          label: isViewMode ? 'Szerkesztés mód' : 'Megtekintés mód',
          kbd: 'Ctrl+E',
          action: () => setViewMode(!isViewMode)
        },
        {
          icon: '⌘',
          label: 'Parancspaletta',
          kbd: 'Ctrl+K',
          action: () => openCmdPalette()
        },
        {
          icon: '↗',
          label: 'Exportálás (PDF / MD / LaTeX)…',
          action: () => openExportModal('pdf')
        },
        {
          icon: '🎨',
          label: 'Téma váltása (Világos / Sötét)',
          action: () => toggleTheme()
        }
      );

      openAt(e.clientX, e.clientY, entries);
    });

    // Dismiss menu on outside click, Escape, scroll, blur, resize
    document.addEventListener('mousedown', (e) => {
      if (open && !e.target.closest('#ctx-menu')) closeMenu();
    });
    window.addEventListener('blur', closeMenu);
    window.addEventListener('resize', closeMenu);
    $editorViewport.addEventListener('scroll', closeMenu, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (!open) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        return;
      }
      const items = getFocusableItems();
      if (items.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveItem((activeIdx + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveItem((activeIdx - 1 + items.length) % items.length);
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        items[activeIdx].click();
      }
    });
  }

  // Boot
  initTheme();
  initWhiteboard();
  initCollaboration();
  initContextMenu();
  loadSettings();
  loadRibbon();
  renderRibbon();
  const restoreWb = loadDoc();
  renderAll();
  checkStartupOpenHash();
  if (restoreWb) setWhiteboardOpen(true);
  else if (focusedBlockId) focusBlockInput(focusedBlockId);

  // Silent background update check 3 seconds after launch
  if (hasNativeBridge()) {
    setTimeout(() => { window.chrome.webview.postMessage('CHECK_UPDATE'); }, 3000);
  }
})();
