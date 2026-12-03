// ===== 08 ui: menus, tool rail, option bar, panels, status, dialogs, keyboard, start-up =====
// ---------- menus ----------
const K = (s) => s; // shortcut label
function menuDefs() {
  const has = sel.length > 0, any = objects().length > 0, isMac = /Mac/.test(navigator.platform);
  const txt = sel.filter(isText);
  return {
    File: [
      { l: 'Open / import…', k: 'Ctrl+O', a: () => $('fileIn').click() },
      { l: 'Trace an image…', a: () => $('imgIn').click() },
      { l: 'Load font file…', a: () => $('fontIn').click() },
      '-',
      { l: 'Save project', k: 'Ctrl+S', a: saveProject, e: any },
      { l: 'Export FCM file…', k: 'Ctrl+E', a: exportDialog, e: any },
      { l: 'Export tiles for a big design…', a: tilingDialog, e: any },
      '-',
      { l: 'Restore last mat', a: restoreLast, e: !!lastSaved() },
      { l: 'New (clear the mat)', a: newDoc, e: any },
    ],
    Edit: [
      { l: 'Undo', k: 'Ctrl+Z', a: undo, e: hist.length > 0 }, { l: 'Redo', k: 'Ctrl+Y', a: redo, e: fut.length > 0 }, '-',
      { l: 'Cut', k: 'Ctrl+X', a: cutSel, e: has }, { l: 'Copy', k: 'Ctrl+C', a: copySel, e: has }, { l: 'Paste', k: 'Ctrl+V', a: paste, e: !!clip },
      { l: 'Duplicate', k: 'Ctrl+D', a: duplicate, e: has }, { l: 'Delete', k: 'Del', a: deleteSel, e: has }, '-',
      { l: 'Select all', k: 'Ctrl+A', a: selectAll, e: any }, { l: 'Deselect', k: 'Ctrl+Shift+A', a: () => { enteredGroup = null; setSel([]); }, e: has },
    ],
    Object: [
      { l: 'Group', k: 'Ctrl+G', a: group, e: sel.length > 1 }, { l: 'Ungroup', k: 'Ctrl+Shift+G', a: ungroup, e: sel.some(s => s instanceof P.Group && !isText(s)) }, '-',
      { l: 'Bring to front', k: 'Ctrl+Shift+]', a: () => arrange('front'), e: has }, { l: 'Bring forward', k: 'Ctrl+]', a: () => arrange('forward'), e: has },
      { l: 'Send backward', k: 'Ctrl+[', a: () => arrange('backward'), e: has }, { l: 'Send to back', k: 'Ctrl+Shift+[', a: () => arrange('back'), e: has }, '-',
      { h: 'Align' }, { l: 'Align left', a: () => align('left'), e: any }, { l: 'Align center', a: () => align('center'), e: any }, { l: 'Align right', a: () => align('right'), e: any },
      { l: 'Align top', a: () => align('top'), e: any }, { l: 'Align middle', a: () => align('middle'), e: any }, { l: 'Align bottom', a: () => align('bottom'), e: any },
      { h: 'Distribute' }, { l: 'Distribute horizontal centers', a: () => distribute('h', 'center'), e: sel.length > 2 }, { l: 'Distribute horizontal space', a: () => distribute('h', 'space'), e: sel.length > 2 },
      { l: 'Distribute vertical centers', a: () => distribute('v', 'center'), e: sel.length > 2 }, { l: 'Distribute vertical space', a: () => distribute('v', 'space'), e: sel.length > 2 }, '-',
      { l: 'Flip horizontal', k: 'Shift+H', a: () => flipSel(true), e: any }, { l: 'Flip vertical', k: 'Shift+V', a: () => flipSel(false), e: any },
      { l: 'Rotate 90° right', k: 'R', a: () => rotateSel(90), e: any }, { l: 'Rotate 90° left', k: 'Shift+R', a: () => rotateSel(-90), e: any },
      { l: 'Resize by scale…', a: resizeDialog, e: any }, { l: 'Center on mat', a: centerOnMat, e: any }, '-',
      { l: 'Set to cut', a: () => setTool('cut'), e: has }, { l: 'Set to draw (pen)', a: () => setTool('draw'), e: has }, '-',
      { l: 'Lock / unlock', k: 'Ctrl+L', a: () => toggleLock(), e: has }, { l: 'Unlock all', k: 'Ctrl+Shift+L', a: unlockAll, e: objects().some(o => o.locked) },
      { l: 'Hide / show', k: 'Ctrl+3', a: () => toggleHide(), e: has }, { l: 'Show all', k: 'Ctrl+Shift+3', a: showAll, e: objects().some(o => !o.visible) },
    ],
    Path: [
      { l: 'Weld', k: 'Ctrl+Shift+W', a: () => booleanOp('weld'), e: sel.length > 1 }, { l: 'Subtract (back minus front)', a: () => booleanOp('subtract'), e: sel.length > 1 },
      { l: 'Overlap (keep shared area)', a: () => booleanOp('intersect'), e: sel.length > 1 }, { l: 'Divide', a: () => booleanOp('divide'), e: sel.length > 1 },
      { l: 'Remove overlap', a: () => booleanOp('exclude'), e: sel.length > 1 }, '-',
      { l: 'Offset / contour…', k: 'Ctrl+Shift+O', a: offsetDialog, e: has }, { l: 'Weeding box…', k: 'Ctrl+Shift+B', a: weedingDialog, e: any }, '-',
      { l: 'Text on path', a: textOnPath, e: txt.length === 1 && sel.length === 2 }, { l: 'Detach text from path', a: () => releaseFromPath(sel), e: txt.some(t => t.data.text.path || t.data.text.bend) },
      { l: 'Convert text to shapes', a: () => convertToShapes(sel), e: txt.length > 0 }, '-',
      { l: 'Edit points', k: 'A', a: () => setToolMode('node'), e: any }, { l: 'Remove outer border', a: () => removeBorder(), e: has }, { l: 'Remove tiny details', a: removeTiny, e: checks().tiny.length > 0 },
    ],
    Layout: [
      { l: 'Mat 12 × 12', c: S.mat === '12x12', a: () => setMat('12x12') }, { l: 'Mat 12 × 24', c: S.mat === '12x24', a: () => setMat('12x24') }, '-',
      { l: 'Auto layout…', a: autoLayoutDialog, e: any }, { l: 'Tiling for big designs…', a: tilingDialog, e: any }, '-',
      { h: 'Export pieces' }, { l: 'One piece per object', c: S.pieces === 'object', a: () => { S.pieces = 'object'; saveSettings(); } }, { l: 'Everything as one piece', c: S.pieces === 'single', a: () => { S.pieces = 'single'; saveSettings(); } },
    ],
    View: [
      { l: 'Zoom in', k: 'Ctrl+=', a: () => zoomAt(1.4) }, { l: 'Zoom out', k: 'Ctrl+−', a: () => zoomAt(1 / 1.4) }, { l: 'Fit mat', k: 'Ctrl+0', a: fitView },
      { l: 'Zoom to selection', k: 'Ctrl+2', a: zoomSel, e: has }, { l: '200%', a: () => zoomTo(2) }, { l: '400%', a: () => zoomTo(4) }, '-',
      { l: 'Show grid', c: S.grid, a: () => { S.grid = !S.grid; saveSettings(); drawMat(); } }, { l: 'Snap to grid', k: "Ctrl+'", c: S.snap, a: () => { S.snap = !S.snap; saveSettings(); toast('Snap to grid ' + (S.snap ? 'on' : 'off')); } },
      { l: 'Grid spacing…', a: gridDialog }, '-',
      { h: 'Theme' }, ...[['dark', 'Dark (default)'], ['light', 'Light'], ['system', 'Match system']].map(([v, l]) => ({ l, c: S.theme === v, a: () => { S.theme = v; saveSettings(); applyTheme(); themeChanged(); } })), '-',
      { h: 'Units' }, ...UNIT_ORDER.map(u => ({ l: { mm: 'Millimetres', cm: 'Centimetres', in: 'Inches', ft: 'Feet' }[u], c: S.unit === u, a: () => setUnit(u) })),
    ],
    Help: [
      { l: 'Keyboard shortcuts', k: '?', a: showKeys }, { l: 'How to load files on the machine', a: showHowTo }, '-', { l: 'Licence', a: showLicence }, { l: 'Third-party notices', a: showNotices }, { l: 'Privacy', a: showPrivacy }, ...linkItems(), '-', { l: 'About ' + APP.name, a: showAbout },
    ],
  };
}
let openMenu = null;
function closeMenus() { document.querySelectorAll('.menu').forEach(m => m.remove()); document.querySelectorAll('.menubar>button').forEach(b => b.classList.remove('open')); openMenu = null; }
function renderMenu(items, x, y) {
  const m = h('div', { class: 'menu', role: 'menu' });
  for (const it of items) {
    if (it === '-') { m.append(h('hr')); continue; }
    if (it.h) { m.append(h('div', { class: 'mh' }, it.h)); continue; }
    const b = h('button', { role: 'menuitem', disabled: it.e === false, onclick: () => { closeMenus(); it.a(); } },
      h('span', {}, h('span', { class: 'ck' }, it.c ? '✓' : ''), it.l), it.k ? h('kbd', {}, it.k) : '');
    m.append(b);
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  return m;
}
function buildMenubar() {
  const bar = $('menubar'); bar.innerHTML = '';
  for (const name of Object.keys(menuDefs())) {
    const b = h('button', { type: 'button', 'aria-haspopup': 'menu' }, name);
    const open = () => { closeMenus(); b.classList.add('open'); openMenu = name; const r = b.getBoundingClientRect(); renderMenu(menuDefs()[name], r.left, r.bottom + 4); };
    b.addEventListener('click', (e) => { e.stopPropagation(); if (openMenu === name) closeMenus(); else open(); });
    b.addEventListener('mouseenter', () => { if (openMenu && openMenu !== name) open(); });
    bar.append(b);
  }
}
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.menu') && !e.target.closest('.menubar')) closeMenus(); });
function openContextMenu(x, y) {
  const has = sel.length > 0;
  const items = has ? [
    { l: 'Cut', k: 'Ctrl+X', a: cutSel }, { l: 'Copy', k: 'Ctrl+C', a: copySel }, { l: 'Paste', k: 'Ctrl+V', a: paste, e: !!clip }, { l: 'Duplicate', k: 'Ctrl+D', a: duplicate }, { l: 'Delete', k: 'Del', a: deleteSel }, '-',
    { l: 'Remove outer border', a: () => removeBorder() }, { l: 'Group', a: group, e: sel.length > 1 }, { l: 'Ungroup', a: ungroup, e: sel.some(s => s instanceof P.Group && !isText(s)) }, { l: 'Weld', a: () => booleanOp('weld'), e: sel.length > 1 }, { l: 'Offset / contour…', a: offsetDialog }, '-',
    { l: 'Bring to front', a: () => arrange('front') }, { l: 'Send to back', a: () => arrange('back') }, { l: 'Flip horizontal', a: () => flipSel(true) }, { l: 'Flip vertical', a: () => flipSel(false) }, '-',
    { l: 'Set to cut', a: () => setTool('cut') }, { l: 'Set to draw', a: () => setTool('draw') }, { l: 'Lock', a: () => toggleLock() }, { l: 'Hide', a: () => toggleHide() },
  ] : [{ l: 'Paste', k: 'Ctrl+V', a: paste, e: !!clip }, { l: 'Select all', a: selectAll, e: objects().length > 0 }, '-', { l: 'Fit mat', a: fitView }, { l: 'Show all', a: showAll }, { l: 'Unlock all', a: unlockAll }];
  closeMenus(); renderMenu(items, x, y);
}

// ---------- tools rail + option bar ----------
function setToolMode(t) {
  if (tool === 'pen' && t !== 'pen') finishPen(false);
  tool = t;
  if (t !== 'node') { nodeTarget = null; nodeSel = []; }
  if (t === 'node' && sel.length === 1 && !isText(sel[0])) { const p = pathsOf(sel[0])[0]; nodeTarget = p || null; }
  document.querySelectorAll('#rail [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  refreshOptbar(); drawUI();
  canvas.style.cursor = t === 'text' ? 'text' : t === 'hand' ? 'grab' : t === 'select' || t === 'node' ? 'default' : 'crosshair';
}
$('rail').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) setToolMode(b.dataset.tool); else if (b.dataset.cmd) runCmd(b.dataset.cmd); });
function ob(iconId, label, fn, opts = {}) { return h('button', { class: 'ob' + (opts.on ? ' on' : '') + (opts.hot ? ' hot' : ''), type: 'button', title: opts.title || label, disabled: opts.dis, onclick: fn }, iconId ? icon(iconId) : null, h('span', {}, label)); }
function refreshOptbar() {
  const bar = $('optbar'); bar.innerHTML = '';
  const sep = () => h('i', { class: 'sep' });
  const has = sel.length > 0, multi = sel.length > 1;
  if (tool === 'select' || tool === 'hand') {
    bar.append(ob('i-undo', 'Undo', undo, { dis: !hist.length, title: 'Undo (Ctrl+Z)' }), ob('i-redo', 'Redo', redo, { dis: !fut.length, title: 'Redo (Ctrl+Y)' }), sep(),
      ob('i-grp', 'Group', group, { dis: !multi }), ob('i-ungrp', 'Ungroup', ungroup, { dis: !sel.some(s => s instanceof P.Group && !isText(s)) }), sep(),
      ob('i-weld', 'Weld', () => booleanOp('weld'), { dis: !multi }), ob('i-sub', 'Subtract', () => booleanOp('subtract'), { dis: !multi }), ob('i-inter', 'Overlap', () => booleanOp('intersect'), { dis: !multi }), ob('i-div', 'Divide', () => booleanOp('divide'), { dis: !multi }), sep(),
      ob('i-off', 'Offset', offsetDialog, { dis: !has }), ob('i-weed', 'Weeding box', weedingDialog, { dis: !objects().length }), sep(),
      ob('i-fh', 'Flip H', () => flipSel(true), { dis: !objects().length }), ob('i-fv', 'Flip V', () => flipSel(false), { dis: !objects().length }), ob('i-rr', '90°', () => rotateSel(90), { dis: !objects().length, title: 'Rotate 90° right' }), sep(),
      ob('i-dup', 'Duplicate', duplicate, { dis: !has }), ob('i-del', 'Delete', deleteSel, { dis: !has }));
    if (enteredGroup) bar.append(sep(), ob(null, 'Leave group', () => { enteredGroup = null; setSel([]); }, { hot: true }));
  } else if (tool === 'node') {
    const hasN = nodeSel.length > 0;
    bar.append(h('span', { class: 'lbl' }, nodeTarget ? (hasN ? nodeSel.length + ' point' + (nodeSel.length === 1 ? '' : 's') + ' selected' : 'Click a point; double-click a line to add one') : 'Click a shape to edit its points'), sep(),
      ob(null, 'Add point', () => nodeAction('add'), { dis: !nodeTarget }), ob(null, 'Delete point', () => nodeAction('delete'), { dis: !hasN }), sep(),
      ob(null, 'Curve', () => nodeAction('curve'), { dis: !nodeTarget }), ob(null, 'Straight', () => nodeAction('straight'), { dis: !nodeTarget }), ob(null, 'Symmetric handles', () => nodeAction('symmetric'), { dis: !hasN }), sep(),
      ob(null, 'Open path here', () => nodeAction('open'), { dis: !nodeTarget || !nodeTarget.closed }), ob(null, 'Close path', () => nodeAction('close'), { dis: !nodeTarget || nodeTarget.closed }), sep(),
      ob(null, 'Done', () => setToolMode('select'), { hot: true }));
  } else if (tool === 'pen') {
    bar.append(h('span', { class: 'hint' }, 'Click to add corners, drag to make curves. Click the first point to close; double-click or Enter to finish an open line.'),
      ob(null, 'Finish line', () => finishPen(false), { dis: !pen }), ob(null, 'Close shape', () => finishPen(true), { dis: !pen }));
  } else if (tool === 'free') {
    const inp = h('input', { type: 'number', min: 0.5, max: 20, step: 0.5, value: freeSmooth, onchange: (e) => { freeSmooth = Math.max(0.5, +e.target.value || 2.5); } });
    bar.append(h('span', { class: 'lbl' }, 'Smoothing'), inp, h('span', { class: 'hint' }, 'Drag to draw. End near the start to close the shape.'));
  } else if (tool === 'shape') {
    for (const [k, l] of [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['polygon', 'Polygon'], ['star', 'Star'], ['triangle', 'Triangle'], ['heart', 'Heart'], ['arrow', 'Arrow'], ['line', 'Line']])
      bar.append(ob(null, l, () => { shapeKind = k; refreshOptbar(); }, { on: shapeKind === k }));
    bar.append(sep());
    const num = (v, set, min, max, step) => h('input', { type: 'number', value: v, min, max, step: step || 1, onchange: (e) => set(+e.target.value) });
    if (shapeKind === 'polygon') bar.append(h('span', { class: 'lbl' }, 'Sides'), num(polySides, v => { polySides = Math.max(3, Math.min(40, v | 0)); }, 3, 40));
    if (shapeKind === 'star') bar.append(h('span', { class: 'lbl' }, 'Points'), num(starPoints, v => { starPoints = Math.max(3, Math.min(40, v | 0)); }, 3, 40), h('span', { class: 'lbl' }, 'Inner %'), num(starInner, v => { starInner = Math.max(10, Math.min(95, v)); }, 10, 95));
    if (shapeKind === 'rect') bar.append(h('span', { class: 'lbl' }, 'Corner radius (' + S.unit + ')'), num(trim(toU(rectRadius), 3), v => { rectRadius = Math.max(0, fromU(v || 0)); }, 0, 999, 'any'));
    bar.append(h('span', { class: 'hint' }, 'Drag on the mat. Shift keeps it even. A click makes a 1 in shape.'));
  } else if (tool === 'text') {
    bar.append(h('span', { class: 'hint' }, 'Click on the mat to place text, then type in the Properties panel.'));
  }
}

// ---------- properties panel ----------
let tab = 'props';
function setTab(t) { tab = t; document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); refreshPanel(); }
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); });
function numField(id, label, mm, onSet, opts = {}) {
  const inp = h('input', { type: 'number', id, step: 'any', value: mm == null ? '' : trim(toU(mm), U().dp), disabled: opts.dis });
  inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) onSet(fromU(v)); });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  return h('label', { class: 'f' }, h('span', {}, label), h('span', { class: 'fi' }, inp, h('i', {}, opts.unit || S.unit)));
}
function seg(options, value, onPick) { return h('div', { class: 'seg' }, ...options.map(([v, l]) => h('button', { type: 'button', class: String(v) === String(value) ? 'on' : '', onclick: () => onPick(v) }, l))); }
let textTimer = 0;
function editText(mut, immediate) {
  const t = sel.find(isText); if (!t) return;
  const run = () => { const want = { ...t.data.text }; mut(want); if (!fonts[want.font] && localByName(want.font)) { ensureFont(want.font).then(ok => { if (ok) run(); }); return; } try { step(() => { mut(t.data.text); regenText(t); }); } catch (e) { toast(e.message, 5000); } drawUI(); refreshStatus(); refreshLayers(); };
  clearTimeout(textTimer);
  if (immediate) run(); else textTimer = setTimeout(run, 250);
}
function refreshPanel() {
  const body = $('pbody');
  if (fontMenuClose && !(document.querySelector('.fmenu') || {}).contains?.(document.activeElement)) closeFontMenu(false);
  if (tab === 'layers') { refreshLayers(); return; }
  const ae = document.activeElement, keepId = ae && body.contains(ae) ? ae.id : null, caret = ae && ae.selectionStart;
  if (keepId === 'pText') return; // don't rebuild while typing text
  body.innerHTML = '';
  const b = selBounds(targets());
  if (sel.length) {
    const one = sel.length === 1 ? sel[0] : null;
    body.append(h('div', { class: 'sec' },
      h('h3', {}, sel.length === 1 ? nameOf(one) : sel.length + ' objects selected', h('small', {}, one ? (isText(one) ? 'text' : one instanceof P.Group ? 'group' : one instanceof P.CompoundPath ? 'shape with holes' : one.closed ? 'shape' : 'line') : '')),
      h('div', { class: 'g2' }, numField('pX', 'X from left', b.left, v => setBox('x', v)), numField('pY', 'Y from top', b.top, v => setBox('y', v)),
        numField('pW', 'Width', b.width, v => setBox('w', v)), numField('pH', 'Height', b.height, v => setBox('h', v))),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'pLock', checked: true }), 'Keep proportions'),
      h('div', { class: 'g2', style: 'margin-top:8px' },
        (() => { const inp = h('input', { type: 'number', id: 'pRot', step: 'any', value: 15, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); inp.nextSibling.click(); } } }); return h('label', { class: 'f' }, h('span', {}, 'Rotate by (°)'), h('span', { class: 'fi act' }, inp, h('button', { class: 'pb', type: 'button', title: 'Rotate the selection by this many degrees', onclick: () => { const d = parseFloat(inp.value); if (d) rotateSel(d); } }, 'Apply'))); })(),
        (() => { const inp = h('input', { type: 'number', id: 'pScale', step: 'any', value: 100, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); inp.nextSibling.click(); } } }); return h('label', { class: 'f' }, h('span', {}, 'Scale (%)'), h('span', { class: 'fi act' }, inp, h('button', { class: 'pb', type: 'button', title: 'Scale the selection by this percentage', onclick: () => scaleBy(parseFloat(inp.value)) }, 'Apply'))); })()),
      h('div', { class: 'iconrow', style: 'margin-top:10px' },
        ...[['i-rl', 'Rotate 90° left', () => rotateSel(-90)], ['i-rr', 'Rotate 90° right', () => rotateSel(90)], ['i-fh', 'Flip horizontal', () => flipSel(true)], ['i-fv', 'Flip vertical', () => flipSel(false)], ['i-ctr', 'Center on mat', centerOnMat], ['i-dup', 'Duplicate', duplicate]]
          .map(([i, t, f]) => h('button', { type: 'button', title: t, 'aria-label': t, onclick: f }, icon(i))))));
    // align / arrange
    body.append(h('div', { class: 'sec' }, h('h3', {}, 'Align and arrange', h('small', {}, sel.length === 1 ? 'to the mat' : 'to each other')),
      h('div', { class: 'iconrow' }, ...[['i-al', 'left'], ['i-ac', 'center'], ['i-ar', 'right'], ['i-at', 'top'], ['i-am', 'middle'], ['i-ab', 'bottom']].map(([i, k]) => h('button', { type: 'button', title: 'Align ' + k, 'aria-label': 'Align ' + k, onclick: () => align(k) }, icon(i)))),
      h('div', { class: 'iconrow', style: 'margin-top:4px' },
        h('button', { type: 'button', title: 'Distribute horizontally', 'aria-label': 'Distribute horizontally', disabled: sel.length < 3, onclick: () => distribute('h', 'space') }, icon('i-dh')),
        h('button', { type: 'button', title: 'Distribute vertically', 'aria-label': 'Distribute vertically', disabled: sel.length < 3, onclick: () => distribute('v', 'space') }, icon('i-dv')),
        h('button', { type: 'button', title: 'Bring to front', 'aria-label': 'Bring to front', onclick: () => arrange('front') }, icon('i-front')),
        h('button', { type: 'button', title: 'Send to back', 'aria-label': 'Send to back', onclick: () => arrange('back') }, icon('i-back')),
        h('button', { type: 'button', title: 'Lock', 'aria-label': 'Lock', onclick: () => toggleLock() }, icon('i-lock')),
        h('button', { type: 'button', title: 'Hide', 'aria-label': 'Hide', onclick: () => toggleHide() }, icon('i-eyeoff')))));
    // line type + colour
    const tools = new Set(sel.flatMap(o => leaves(o).map(toolOf))), cols = new Set(sel.flatMap(o => leaves(o).map(colorOf)));
    body.append(h('div', { class: 'sec' }, h('h3', {}, 'Line', h('small', {}, 'colour is for your eyes only')),
      seg([['cut', 'Cut'], ['draw', 'Draw (pen)']], tools.size === 1 ? [...tools][0] : '', v => setTool(v)),
      h('div', { class: 'swatches', style: 'margin-top:10px' }, ...SWATCHES.map(c => h('button', { type: 'button', class: cols.size === 1 && [...cols][0] === c ? 'on' : '', style: 'background:' + c, title: 'Colour ' + c, 'aria-label': 'Colour ' + c, onclick: () => setColor(c) })))));
    // svg source
    if (one && one.data.svg && !one.data.svg.absolute) {
      const d = one.data.svg;
      const s = h('select', { id: 'pDpi' }, ...[[72, 'Illustrator (72 ppi)'], [96, 'Inkscape / Figma / Canva / web (96 ppi)'], [90, 'Older Inkscape (90 ppi)'], [300, 'Print (300 ppi)']].map(([v, l]) => h('option', { value: v, selected: d.dpi === v }, l)));
      s.addEventListener('change', () => setSvgDpi(one, +s.value));
      body.append(h('div', { class: 'sec' }, h('h3', {}, 'Imported SVG', h('small', {}, { illustrator: 'from Illustrator', inkscape: 'from Inkscape', figma: 'from Figma', canva: 'from Canva', affinity: 'from Affinity', corel: 'from CorelDRAW', unknown: '' }[d.app] || '')),
        h('label', { class: 'f' }, h('span', {}, 'Made in (sets the real size)'), s), h('p', { class: 'note' }, 'If it came in at 75% or 133% of what you drew, pick the app it was made in.')));
    }
    if (one && /^Traced /.test(one.name || '')) body.append(h('div', { class: 'sec' }, h('h3', {}, 'Traced image'), h('div', { class: 'btnrow' }, h('button', { class: 'pb p', type: 'button', onclick: () => removeBorder([one]) }, 'Remove outer border')), h('p', { class: 'note' }, "Takes off the square left by the photo's edges or background. Also under Path and the right-click menu for any design.")));
    if (one && isText(one)) body.append(textSection(one));
    if (sel.some(isText) && !one) body.append(h('div', { class: 'sec' }, h('p', { class: 'note' }, 'Select a single text object to edit its words.')));
  } else {
    // document settings
    body.append(h('div', { class: 'sec' }, h('h3', {}, 'Mat', h('small', {}, 'cut area ' + fmtPair(mat().w, mat().h))),
      seg([['12x12', '12 × 12 in'], ['12x24', '12 × 24 in']], S.mat, setMat),
      h('h3', { style: 'margin-top:14px' }, 'Grid'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.grid, onchange: (e) => { S.grid = e.target.checked; saveSettings(); drawMat(); } }), 'Show grid'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.snap, onchange: (e) => { S.snap = e.target.checked; saveSettings(); } }), 'Snap to grid'),
      h('div', { class: 'g2', style: 'margin-top:8px' }, numField('pGrid', 'Snap spacing', S.gridStep, v => { if (v > 0) { S.gridStep = v; saveSettings(); } })),
      h('h3', { style: 'margin-top:14px' }, 'Export'),
      seg([['object', 'Piece per object'], ['single', 'One piece']], S.pieces, v => { S.pieces = v; saveSettings(); refreshPanel(); }),
      h('p', { class: 'note' }, objects().length ? objects().length + ' object' + (objects().length === 1 ? '' : 's') + ' on the mat. Click one to edit it, or drag a box around several.' : 'Add something with File › Open, the text tool or the shape tool.')));
  }
  body.append(checksSection());
  if (keepId && $(keepId)) { const el = $(keepId); el.focus(); try { if (caret != null) el.setSelectionRange(caret, caret); } catch (e) {} }
}
function textSection(t) {
  const sp = t.data.text, sc = textScale(t);
  const ta = h('textarea', { id: 'pText', rows: 2, spellcheck: 'false' }); ta.value = sp.str;
  ta.addEventListener('input', () => editText(s => { s.str = ta.value || ' '; }));
  ta.addEventListener('blur', () => { clearTimeout(textTimer); if (ta.value !== sp.str) editText(s => { s.str = ta.value || ' '; }, true); setTimeout(refreshPanel, 0); });
  // font picker: hovering a font previews it on the mat; click (or Enter) keeps it, moving away puts it back
  const orig = sp.font; let pvTimer = 0, pvWant = orig;
  const prevEl = fontPreview(orig, sp.str);
  const showOnMat = (name) => {
    pvWant = name; clearTimeout(pvTimer);
    const go = async () => {
      if (!(await ensureFont(name, true)) || pvWant !== name) return;
      if (t.data.text.font !== name) { const keep = t.data.text.font; t.data.text.font = name; try { regenText(t); } catch (e) { t.data.text.font = keep; try { regenText(t); } catch (_) {} } drawUI(); }
    };
    if (name === orig) go(); else pvTimer = setTimeout(go, 60);
    setPreviewFont(prevEl, name);
  };
  const fsel = fontPicker(orig, showOnMat, (name) => {
    clearTimeout(pvTimer); pvWant = null;
    if (t.data.text.font !== orig) { t.data.text.font = orig; try { regenText(t); } catch (e) {} } // so undo goes back to the real previous font
    S.font = name; saveSettings();
    ensureFont(name).then(ok => { if (ok) editText(s => { s.font = name; }, true); refreshPanel(); });
  });
  const num = (id, label, val, unit, set, step) => { const i = h('input', { type: 'number', id, step: step || 'any', value: val }); i.addEventListener('change', () => { const v = parseFloat(i.value); if (isFinite(v)) set(v); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); }); return h('label', { class: 'f' }, h('span', {}, label), h('span', { class: 'fi' }, i, h('i', {}, unit))); };
  const bend = h('input', { type: 'range', id: 'pBend', min: -100, max: 100, step: 1, value: sp.bend || 0, disabled: !!sp.path, style: 'width:100%' });
  bend.addEventListener('input', () => editText(s => { s.bend = +bend.value; }));
  const sec = h('div', { class: 'sec' }, h('h3', {}, 'Text', h('small', {}, sp.path ? 'on a path' : sp.bend ? 'curved' : '')),
    ta,
    h('div', { class: 'fi', style: 'margin-top:8px' }, fsel, h('button', { class: 'pb', type: 'button', onclick: () => $('fontIn').click(), title: 'Load a TTF, OTF or WOFF font file' }, 'File…')),
    prevEl,
    localFontsRow(),
    h('div', { class: 'g2', style: 'margin-top:8px' },
      num('pTSize', 'Letter height', trim(toU(sp.size * sc), U().dp), S.unit, v => { if (v > 0) editText(s => { s.size = fromU(v) / sc; }, true); }),
      num('pTSpace', 'Letter spacing', sp.spacing, '%', v => editText(s => { s.spacing = v; }, true), 1),
      num('pTLine', 'Line spacing', sp.line, '×', v => { if (v > 0) editText(s => { s.line = v; }, true); }, 0.05),
      h('label', { class: 'f' }, h('span', {}, 'Align'), seg([['left', 'L'], ['center', 'C'], ['right', 'R']], sp.align, v => { editText(s => { s.align = v; }, true); refreshPanel(); }))),
    h('label', { class: 'f', style: 'margin-top:8px' }, h('span', {}, 'Curve (' + (sp.bend || 0) + '%; drag left for a smile, right for an arch)'), bend));
  if (sp.path) {
    sec.append(h('div', { class: 'g2', style: 'margin-top:8px' },
      numField('pTOff', 'Start along path', sp.pathOffset || 0, v => editText(s => { s.pathOffset = v / sc; }, true)),
      h('label', { class: 'f' }, h('span', {}, 'Side'), seg([['above', 'On top'], ['below', 'Below']], sp.pathSide || 'above', v => { editText(s => { s.pathSide = v; }, true); refreshPanel(); }))));
  }
  sec.append(h('div', { class: 'btnrow' },
    (sp.path || sp.bend) ? h('button', { class: 'pb', type: 'button', onclick: () => releaseFromPath([t]) }, 'Straighten') : null,
    h('button', { class: 'pb', type: 'button', onclick: () => convertToShapes([t]), title: 'Turn the letters into ordinary shapes (needed for welding or point editing)' }, 'Convert to shapes')),
    h('p', { class: 'note' }, 'Letter height is the height of the capitals. To join script letters, convert to shapes and Weld.'));
  return sec;
}
function cssFont(name) {
  const e = fontList.find(f => f.name === name && f.css);
  if (e) return { family: '"' + e.css + '"', weight: 400, style: 'normal' };
  const lf = localByName(name); if (!lf) return null;
  const st = (lf.style || '').toLowerCase();
  return { family: '"' + lf.family.replace(/"/g, '') + '", sans-serif',
    weight: /black|heavy/.test(st) ? 900 : /extra ?bold|ultra ?bold/.test(st) ? 800 : /semi ?bold|demi/.test(st) ? 600 : /bold/.test(st) ? 700 : /medium/.test(st) ? 500 : /extra ?light|ultra ?light/.test(st) ? 200 : /light/.test(st) ? 300 : /thin|hairline/.test(st) ? 100 : 400,
    style: /italic|oblique/.test(st) ? 'italic' : 'normal' };
}
function styleFont(el, name) { const c = cssFont(name); el.style.fontFamily = c ? c.family : ''; el.style.fontWeight = c ? c.weight : ''; el.style.fontStyle = c ? c.style : ''; return el; }
function fontPreview(name, str) {
  const sample = (str || 'Aa Bb 123').split('\n')[0].slice(0, 40).trim() || 'Aa Bb 123';
  const el = h('div', { class: 'fprev', title: 'Preview' }, sample);
  return setPreviewFont(el, name);
}
function setPreviewFont(el, name) { styleFont(el, name); el.dataset.font = name; return el; }
const fontGroups = () => [
  ['Built in', fontList.filter(f => f.builtin).map(f => f.name)],
  ['Loaded from a file', fontList.filter(f => !f.builtin && !f.local).map(f => f.name)],
  ['On this computer (' + localFonts.length + ')', localFonts.map(f => f.name)],
];
/** a font dropdown that shows every font in itself and previews on hover */
function fontPicker(current, onPreview, onPick) {
  const known = fontGroups().some(([, l]) => l.includes(current));
  const nameEl = styleFont(h('span', { class: 'fpname' }, current + (known ? '' : ' (not on this computer)')), current);
  const btn = h('button', { type: 'button', class: 'fpick', id: 'pFont', title: current, 'aria-haspopup': 'listbox' }, nameEl, h('span', { class: 'fpcaret' }, '▾'));
  btn.addEventListener('click', () => (document.querySelector('.fmenu') ? closeFontMenu(true) : openFontMenu(btn, current, onPreview, onPick)));
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!document.querySelector('.fmenu')) openFontMenu(btn, current, onPreview, onPick); } });
  return btn;
}
let fontMenuClose = null;
function closeFontMenu(revert) { if (fontMenuClose) fontMenuClose(revert); }
function openFontMenu(btn, current, onPreview, onPick) {
  closeFontMenu(true);
  const q = h('input', { type: 'text', class: 'fsearch', placeholder: 'Search fonts', spellcheck: 'false', autocomplete: 'off' });
  const list = h('div', { class: 'flist', role: 'listbox' });
  for (const [label, names] of fontGroups()) {
    if (!names.length) continue;
    list.append(h('div', { class: 'fgrp' }, label));
    for (const n of names) {
      const row = styleFont(h('div', { class: 'frow' + (n === current ? ' cur' : ''), role: 'option', title: n }, n), n);
      row.dataset.name = n; list.append(row);
    }
  }
  const menu = h('div', { class: 'fmenu' }, q, list, h('div', { class: 'fhint' }, 'Hover to preview · click or Enter to use · Esc to cancel'));
  document.body.append(menu);
  // place it under the button (or above when there isn't room)
  const r = btn.getBoundingClientRect(), W = Math.max(r.width, 300), spaceBelow = innerHeight - r.bottom - 10, spaceAbove = r.top - 10;
  const hgt = Math.min(440, Math.max(spaceBelow, spaceAbove));
  Object.assign(menu.style, { width: W + 'px', left: Math.max(6, Math.min(r.left, innerWidth - W - 6)) + 'px', maxHeight: hgt + 'px' });
  if (spaceBelow >= Math.min(300, spaceAbove)) menu.style.top = (r.bottom + 4) + 'px'; else menu.style.bottom = (innerHeight - r.top + 4) + 'px';
  let hi = list.querySelector('.cur'), done = false;
  const setHi = (row, scroll) => { if (hi) hi.classList.remove('hi'); hi = row; if (row) { row.classList.add('hi'); if (scroll) row.scrollIntoView({ block: 'nearest' }); } };
  const visible = () => [...list.querySelectorAll('.frow')].filter(r => !r.hidden);
  const finish = (pick, revert) => {
    if (done) return; done = true; fontMenuClose = null;
    menu.remove(); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', onResize); window.removeEventListener('blur', onResize);
    if (pick) onPick(pick); else if (revert) onPreview(current);
    if (btn.isConnected) btn.focus({ preventScroll: true });
  };
  fontMenuClose = (revert) => finish(null, revert);
  const outside = (e) => { if (!menu.contains(e.target) && !btn.contains(e.target)) finish(null, true); };
  const onResize = () => finish(null, true);
  document.addEventListener('pointerdown', outside, true); window.addEventListener('resize', onResize); window.addEventListener('blur', onResize);
  list.addEventListener('pointerover', (e) => { const row = e.target.closest('.frow'); if (row && row !== hi) { setHi(row); onPreview(row.dataset.name); } });
  menu.addEventListener('pointerleave', () => { if (!done) { setHi(list.querySelector('.cur')); onPreview(current); } });
  list.addEventListener('click', (e) => { const row = e.target.closest('.frow'); if (row) finish(row.dataset.name); });
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase();
    let grpVisible = null, any = false;
    for (const el of list.children) {
      if (el.classList.contains('fgrp')) { if (grpVisible) grpVisible.hidden = !any; grpVisible = el; any = false; continue; }
      el.hidden = !!t && !el.dataset.name.toLowerCase().includes(t); if (!el.hidden) any = true;
    }
    if (grpVisible) grpVisible.hidden = !any;
    const v = visible(); if (!hi || hi.hidden) setHi(v[0] || null, true);
  });
  q.addEventListener('keydown', (e) => {
    const v = visible(), i = hi ? v.indexOf(hi) : -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : e.key === 'PageDown' ? 10 : -10;
      const row = v[Math.max(0, Math.min(v.length - 1, i < 0 ? 0 : i + d))];
      if (row) { setHi(row, true); onPreview(row.dataset.name); }
    } else if (e.key === 'Enter') { e.preventDefault(); if (hi) finish(hi.dataset.name); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null, true); }
    else if (e.key === 'Tab') finish(null, true);
  });
  if (hi) { hi.classList.add('hi'); hi.scrollIntoView({ block: 'center' }); }
  q.focus();
}
function localFontsRow() {
  if (localState === 'ready') return h('p', { class: 'note' }, localFonts.length + ' fonts from this computer are in the list.');
  if (!localSupported()) return h('p', { class: 'note' }, "This browser can't list the computer's fonts here (it needs Chrome or Edge, with the page opened as a file or over https). Use File… instead; on Windows the fonts are in C:\\Windows\\Fonts.");
  return h('div', { class: 'btnrow' }, h('button', { class: 'pb p', type: 'button', disabled: localState === 'loading', onclick: async () => { const ok = await loadLocalFonts(true); if (ok) toast(localFonts.length + ' fonts found on this computer.'); else if (localState === 'denied') toast('Font access was blocked. Allow it from the icon in the address bar, then try again.', 6000); refreshPanel(); } }, localState === 'loading' ? 'Finding fonts…' : 'Use fonts on this computer'),
    localState === 'denied' ? h('p', { class: 'note' }, 'Access was blocked. Allow fonts from the icon in the address bar to use them.') : null);
}
function checksSection() {
  const c = objects().length ? checks() : { off: [], tiny: [], hidden: 0 };
  const sec = h('div', { class: 'sec' }, h('h3', {}, 'Cut check', h('small', {}, 'details under ' + fmt(S.tiny) + ' ' + S.unit)));
  const list = h('div', { class: 'checks' });
  if (c.off.length) list.append(h('div', { class: 'chkitem' }, c.off.length + ' object' + (c.off.length === 1 ? ' is' : 's are') + ' off the mat (orange dashes). They will not cut where you expect.',
    h('br'), h('button', { type: 'button', onclick: () => setSel(c.off) }, 'Select them'), h('button', { type: 'button', onclick: autoLayoutDialog }, 'Auto layout')));
  if (c.tiny.length) list.append(h('div', { class: 'chkitem' }, c.tiny.length + ' tiny detail' + (c.tiny.length === 1 ? '' : 's') + ' (circled) may not cut or weed cleanly.',
    h('br'), h('button', { type: 'button', onclick: removeTiny }, 'Remove them'), h('button', { type: 'button', onclick: () => setSel([...new Set(c.tiny.map(t => t.o))]) }, 'Select')));
  if (c.hidden) list.append(h('div', { class: 'chkitem' }, c.hidden + ' hidden object' + (c.hidden === 1 ? ' is' : 's are') + ' left out of the export.', h('br'), h('button', { type: 'button', onclick: showAll }, 'Show all')));
  if (!list.children.length) list.append(h('div', { class: 'okitem' }, objects().length ? 'Everything fits on the mat and nothing is too small.' : 'Nothing on the mat yet.'));
  const tsel = h('select', { id: 'pTiny' }, ...[[1.5875, '1/16 in (1.6 mm)'], [3.175, '1/8 in (3.2 mm)'], [6.35, '1/4 in (6.4 mm)'], [0, 'Off']].map(([v, l]) => h('option', { value: v, selected: Math.abs(S.tiny - v) < 1e-6 }, l)));
  tsel.addEventListener('change', () => { S.tiny = +tsel.value; saveSettings(); drawUI(); refreshPanel(); });
  sec.append(list, h('label', { class: 'f', style: 'margin-top:8px' }, h('span', {}, 'Flag details smaller than'), tsel));
  return sec;
}

// ---------- layers ----------
function refreshLayers() {
  if (tab !== 'layers') return;
  const body = $('pbody'); body.innerHTML = '';
  const objs = objects().slice().reverse();
  if (!objs.length) { body.append(h('div', { class: 'empty' }, 'No objects yet.')); return; }
  const ul = h('ul', { class: 'layers' });
  for (const o of objs) {
    const li = h('li', { class: (isSel(o) ? 'on' : '') + (o.visible ? '' : ' hid'), title: 'Click to select, double-click to rename' },
      h('span', { class: 'sw', style: 'background:' + colorOf(leaves(o)[0] || o) + (toolOf(leaves(o)[0] || o) === 'draw' ? ';opacity:.45' : '') }),
      h('span', { class: 'nm' }, nameOf(o)),
      h('button', { type: 'button', class: o.visible ? '' : 'act', title: o.visible ? 'Hide' : 'Show', 'aria-label': o.visible ? 'Hide' : 'Show', onclick: (e) => { e.stopPropagation(); toggleHide([o]); refreshLayers(); } }, icon(o.visible ? 'i-eye' : 'i-eyeoff')),
      h('button', { type: 'button', class: o.locked ? 'act' : '', title: o.locked ? 'Unlock' : 'Lock', 'aria-label': o.locked ? 'Unlock' : 'Lock', onclick: (e) => { e.stopPropagation(); toggleLock([o]); refreshLayers(); } }, icon(o.locked ? 'i-lock' : 'i-unlock')));
    li.addEventListener('click', (e) => { if (o.locked || !o.visible) return; enteredGroup = null; if (e.shiftKey || e.ctrlKey || e.metaKey) setSel(isSel(o) ? sel.filter(x => x !== o) : [...sel, o]); else setSel([o]); });
    li.addEventListener('dblclick', () => {
      const nm = li.querySelector('.nm'); const inp = h('input', { type: 'text', value: nameOf(o) }); nm.innerHTML = ''; nm.append(inp); inp.focus(); inp.select();
      const done = (ok) => { if (ok && inp.value.trim()) step(() => { o.name = inp.value.trim(); }); refreshLayers(); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); });
      inp.addEventListener('blur', () => done(true));
    });
    ul.append(li);
  }
  body.append(h('div', { class: 'sec' }, h('h3', {}, 'Layers', h('small', {}, 'top of the list is on top')), ul,
    h('div', { class: 'btnrow' }, h('button', { class: 'pb', type: 'button', disabled: !sel.length, onclick: () => arrange('forward') }, 'Move up'), h('button', { class: 'pb', type: 'button', disabled: !sel.length, onclick: () => arrange('backward') }, 'Move down'),
      h('button', { class: 'pb', type: 'button', onclick: showAll }, 'Show all'), h('button', { class: 'pb', type: 'button', onclick: unlockAll }, 'Unlock all'))));
}

// ---------- status bar ----------
function refreshStatus(p) {
  const st = $('status'); if (!st) return;
  const b = selBounds(targets());
  const parts = [];
  if (p || cursorMm) { const q = p || cursorMm; parts.push('<span class="hide-s">X <b>' + fmt(q.x) + '</b> Y <b>' + fmt(q.y) + '</b> ' + S.unit + '</span>'); }
  if (b) parts.push((sel.length ? 'Selection ' : 'Design ') + '<b>' + esc(fmtPair(b.width, b.height)) + '</b> <span class="hide-s">(' + esc(altPair(b.width, b.height)) + ')</span>');
  parts.push(objects().length + ' object' + (objects().length === 1 ? '' : 's'));
  parts.push('<span class="hide-s">Mat ' + S.mat.replace('x', ' × ') + ' in</span>');
  if (S.snap) parts.push('<span class="hide-s">Snap on</span>');
  st.innerHTML = parts.join('<span style="opacity:.4">|</span>');
}

// ---------- commands & dialogs ----------
function selectAll() { enteredGroup = null; setSel(objects().filter(o => o.visible && !o.locked)); }
function setMat(m) { if (!MATS[m]) return; step(() => { S.mat = m; }); saveSettings(); fitView(); refreshPanel(); }
function setUnit(u) { S.unit = u; saveSettings(); $('unitBtn').textContent = u; drawRulers(); drawMat(); drawUI(); refreshPanel(); refreshStatus(); refreshOptbar(); }
function cycleUnit() { setUnit(UNIT_ORDER[(UNIT_ORDER.indexOf(S.unit) + 1) % UNIT_ORDER.length]); toast('Units: ' + { mm: 'millimetres', cm: 'centimetres', in: 'inches', ft: 'feet' }[S.unit]); }
function zoomSel() { const b = selBounds(); if (!b) return; const vs = view.viewSize; view.zoom = Math.min(baseZoom * 40, Math.min((vs.width - 80) / Math.max(b.width, 1), (vs.height - 80) / Math.max(b.height, 1))); view.center = b.center; viewChanged(); }
async function resizeDialog() {
  const b = selBounds(targets()); if (!b) return;
  const v = await dialog('Resize by scale', [{ id: 'pct', label: 'Scale', value: 100, unit: '%', min: 1 }, { type: 'note', text: 'Currently ' + fmtPair(b.width, b.height) + '.' }], { ok: 'Resize' });
  if (v && v.pct > 0) scaleBy(v.pct);
}
async function gridDialog() {
  const v = await dialog('Grid', [{ id: 'g', label: 'Snap spacing', value: trim(toU(S.gridStep), 3), unit: S.unit, min: 0.01 }, { id: 'show', label: 'Show grid', type: 'check', value: S.grid }, { id: 'snap', label: 'Snap to grid', type: 'check', value: S.snap }], { ok: 'Save' });
  if (!v) return; if (v.g > 0) S.gridStep = fromU(v.g); S.grid = v.show; S.snap = v.snap; saveSettings(); drawMat(); refreshPanel();
}
async function newDoc() {
  const v = await dialog('Clear the mat?', [{ type: 'note', text: 'This removes everything on the mat. You can undo it.' }], { ok: 'Clear mat' });
  if (!v) return; step(() => { contentLayer.removeChildren(); }); enteredGroup = null; setSel([]); docName = 'design';
}
function lastSaved() { try { const d = JSON.parse(localStorage.getItem('baja2-last') || 'null'); return d && d.content && d.content[1] && d.content[1].children && d.content[1].children.length ? d : null; } catch (e) { return null; } }
function restoreLast() { const d = lastSaved(); if (d) loadProjectData(d, 'last mat'); }

async function exportDialog() {
  const list = objects();
  if (!list.length) { toast('Nothing to export yet.'); return; }
  const c = checks(), notes = [];
  if (c.off.length) notes.push(c.off.length + ' object' + (c.off.length === 1 ? ' is' : 's are') + ' off the mat.');
  if (c.tiny.length) notes.push(c.tiny.length + ' tiny detail' + (c.tiny.length === 1 ? '' : 's') + ' may not cut cleanly.');
  if (c.hidden) notes.push(c.hidden + ' hidden object' + (c.hidden === 1 ? ' is' : 's are') + ' left out.');
  const v = await dialog('Export FCM for the USB stick', [
    { id: 'name', label: 'File name', type: 'text', value: baseName(docName) },
    { id: 'pieces', label: 'Pieces', type: 'select', value: S.pieces, options: [['object', 'One piece per object'], ['single', 'Everything as one piece (layout locked)']] },
    { type: 'note', text: 'Mat ' + S.mat.replace('x', ' × ') + ' in. Cut and draw lines are kept per object.' + (notes.length ? ' Heads up: ' + notes.join(' ') : '') },
  ], { ok: 'Save .fcm' });
  if (!v) return;
  S.pieces = v.pieces; saveSettings();
  let r;
  try { r = buildFcmFor(list, v.pieces === 'single' ? 'single' : 'object'); } catch (e) { toast(e.message); return; }
  docName = baseName(v.name);
  const where = await saveBytes(new Blob([r.bytes], { type: 'application/octet-stream' }), docName + '.fcm', 'FCM cut file', { 'application/octet-stream': ['.fcm'] });
  if (where) toast('Saved ' + where + ' · ' + r.pieceCount + ' piece' + (r.pieceCount === 1 ? '' : 's') + ', ' + r.pathCount + ' path' + (r.pathCount === 1 ? '' : 's') + '.' + (/Downloads\)$/.test(where) ? ' Copy it to the USB stick.' : ''), 6000);
}

function showKeys() {
  const keys = [['Select tool', 'V'], ['Edit points', 'A'], ['Pen', 'P'], ['Freehand', 'F'], ['Shapes', 'S'], ['Text', 'T'], ['Hand (pan)', 'H or hold Space'],
    ['Undo / redo', 'Ctrl+Z / Ctrl+Y'], ['Cut / copy / paste', 'Ctrl+X / C / V'], ['Duplicate', 'Ctrl+D'], ['Delete', 'Del'], ['Select all / none', 'Ctrl+A / Ctrl+Shift+A'],
    ['Group / ungroup', 'Ctrl+G / Ctrl+Shift+G'], ['Weld', 'Ctrl+Shift+W'], ['Offset', 'Ctrl+Shift+O'], ['Weeding box', 'Ctrl+Shift+B'],
    ['Bring forward / to front', 'Ctrl+] / Ctrl+Shift+]'], ['Send backward / to back', 'Ctrl+[ / Ctrl+Shift+['], ['Lock / unlock all', 'Ctrl+L / Ctrl+Shift+L'], ['Hide / show all', 'Ctrl+3 / Ctrl+Shift+3'],
    ['Rotate 90°', 'R / Shift+R'], ['Flip', 'Shift+H / Shift+V'], ['Nudge', 'Arrows (Shift = bigger)'], ['Zoom', 'Ctrl+scroll, pinch, Ctrl+= / Ctrl+−'], ['Fit mat / zoom to selection', 'Ctrl+0 / Ctrl+2'],
    ['Snap to grid', "Ctrl+'"], ['Units', 'U'], ['Open / save project / export', 'Ctrl+O / Ctrl+S / Ctrl+E'], ['Enter a group', 'Double-click'], ['Constrain while dragging', 'Shift'],
    ['Resize from the centre', 'Alt + drag a handle'], ['Stretch a corner freely', 'Shift + drag a corner'], ['Skew (slant)', 'Ctrl + drag a side handle'], ['Skew in 15° steps', 'Ctrl+Shift + drag a side handle']];
  dialog('Keyboard shortcuts', [{ type: 'node', node: h('div', { class: 'keys' }, ...keys.map(([a, b]) => h('div', {}, h('span', {}, a), h('kbd', {}, b)))) }], { ok: 'Close', noCancel: true, wide: true });
}
function showHowTo() {
  dialog('Loading a file on the machine', [
    { type: 'note', text: '1. Export FCM (top right) and save it to a USB stick. In Chrome or Edge the save window lets you pick the stick directly.' },
    { type: 'note', text: '2. Plug the stick into the cutting machine and open the file from its USB / saved data screen.' },
    { type: 'note', text: '3. First time? Cut a 1 in square (Shapes, click once) and measure it to confirm the scale.' },
    { type: 'note', text: 'Lines set to Draw are drawn with the pen holder; Cut lines use the blade.' },
  ], { ok: 'Got it', noCancel: true });
}
function showAbout() {
  dialog('About ' + APP.name, [
    { type: 'node', node: h('div', { style: 'display:flex;gap:14px;align-items:center;margin:4px 0 8px' }, h('img', { src: document.querySelector('.brand img').src, alt: '', style: 'width:56px;height:56px' }), h('div', {}, h('div', { style: 'font-family:var(--disp);font-weight:700;font-size:20px;letter-spacing:.04em' }, APP.name), h('div', { class: 'note', style: 'margin:0' }, 'Version ' + APP.version + ' · © 2026 ' + APP.publisher))) },
    { type: 'note', text: 'An independent, offline design tool that makes FCM cut files for compatible cutting machines. Open source under the MIT licence; see Help › Licence.' },
    { type: 'note', text: 'Built with Paper.js, opentype.js, Clipper and VectorCraft Image Trace, and the Montserrat, Archivo, Bebas Neue, Alfa Slab One, Permanent Marker and Chakra Petch fonts. Full credits are in Help › Third-party notices.' },
    ...(LINKS.home || LINKS.coffee ? [{ type: 'node', node: h('div', { class: 'aboutlinks' }, LINKS.home ? h('button', { type: 'button', onclick: () => openLink(LINKS.home) }, 'Project page') : null, LINKS.issues ? h('button', { type: 'button', onclick: () => openLink(LINKS.issues) }, 'Report a problem') : null, LINKS.coffee ? h('button', { type: 'button', class: 'coffee', onclick: () => openLink(LINKS.coffee) }, '☕ Buy me a coffee') : null) }] : []),
    { type: 'note', text: 'Tested with the ScanNCut SDX85C. Brother and ScanNCut are trademarks of Brother Industries, Ltd. This app is not made, endorsed or supported by Brother; the names are used only to say which machines it works with.' },
  ], { ok: 'Close', noCancel: true });
}
const LINKS = window.BAJA_LINKS || {};
function openLink(url) { if (url) window.open(url, '_blank', 'noopener'); }
function linkItems() {
  const items = [];
  if (LINKS.home || LINKS.issues || LINKS.coffee) items.push('-');
  if (LINKS.home) items.push({ l: 'Project page and updates', a: () => openLink(LINKS.home) });
  if (LINKS.issues) items.push({ l: 'Report a problem or idea', a: () => openLink(LINKS.issues) });
  if (LINKS.coffee) items.push({ l: 'Buy me a coffee ☕', a: () => openLink(LINKS.coffee) });
  return items;
}
function showDoc(title, text) {
  const pre = h('pre', { class: 'doc', tabindex: '0' }, text);
  return dialog(title, [{ type: 'node', node: pre }], { ok: 'Close', noCancel: true, wide: true });
}
const showLicence = () => showDoc('Licence', window.BAJA_LICENSE || '');
const showNotices = () => showDoc('Third-party notices', window.BAJA_NOTICES || '');
const showPrivacy = () => showDoc('Privacy', window.BAJA_PRIVACY || '');

// ---------- image tracing (VectorCraft Image Trace, compiled to WebAssembly, run in a worker) ----------
const TRACE_WORKER = `let ex = null, bytes = null;
async function boot() { const r = await WebAssembly.instantiate(bytes, {}); ex = r.instance.exports; }
onmessage = async (e) => {
  const m = e.data;
  if (m.init) { bytes = m.bytes; try { await boot(); postMessage({ ready: true }); } catch (err) { postMessage({ fail: String(err) }); } return; }
  try {
    if (!ex) await boot();
    const px = m.rgba, s = new TextEncoder().encode(m.settings);
    const pp = ex.bt_alloc(px.length); new Uint8Array(ex.memory.buffer, pp, px.length).set(px);
    const sp = ex.bt_alloc(s.length); new Uint8Array(ex.memory.buffer, sp, s.length).set(s);
    const r = ex.bt_trace(pp, px.length, m.w, m.h, sp, s.length);
    const len = new DataView(ex.memory.buffer).getUint32(r, true);
    const txt = new TextDecoder().decode(new Uint8Array(ex.memory.buffer, r + 4, len).slice());
    ex.bt_free(r, len + 4);
    postMessage({ id: m.id, result: JSON.parse(txt) });
  } catch (err) { ex = null; postMessage({ id: m.id, result: { error: 'The tracer stopped on this image (' + err + ').' } }); }
};`;
let traceReady = null, traceSeq = 0;
const traceWaiters = new Map();
function tracer() {
  if (traceReady) return traceReady;
  traceReady = (async () => {
    if (!window.BAJA_TRACE_WASM) throw new Error('The tracer is missing from this file.');
    const gz = b64ToBuf(window.BAJA_TRACE_WASM);
    const bytes = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const w = new Worker(URL.createObjectURL(new Blob([TRACE_WORKER], { type: 'text/javascript' })));
    await new Promise((res, rej) => { w.onmessage = (e) => { if (e.data.ready) res(); else if (e.data.fail) rej(new Error(e.data.fail)); }; w.onerror = (e) => rej(new Error(e.message || 'worker failed')); w.postMessage({ init: true, bytes }, [bytes]); });
    w.onmessage = (e) => { const f = traceWaiters.get(e.data.id); if (f) { traceWaiters.delete(e.data.id); f(e.data.result); } };
    return w;
  })();
  traceReady.catch(() => { traceReady = null; });
  return traceReady;
}
async function vcTrace(imgd, settings) {
  const w = await tracer(), id = ++traceSeq, rgba = new Uint8Array(imgd.data);
  return new Promise(res => { traceWaiters.set(id, res); w.postMessage({ id, rgba, w: imgd.width, h: imgd.height, settings: JSON.stringify(settings) }, [rgba.buffer]); });
}
// preset defaults (mirroring VectorCraft's presets) so the dialog can show and adjust them
const TRACE_PRESETS = [
  ['Black and White Logo', 'bw', { threshold: 128, paths: 50, corners: 75, noise: 5, snap: true }],
  ['Silhouettes', 'bw', { threshold: 200, paths: 50, corners: 50, noise: 90, snap: false }],
  ['Sketched Art', 'bw', { threshold: 150, paths: 50, corners: 50, noise: 20, snap: false }],
  ['Line Art', 'bw', { threshold: 128, paths: 50, corners: 75, noise: 20, snap: false }],
  ['Technical Drawing', 'bw', { threshold: 128, paths: 50, corners: 100, noise: 1, snap: true }],
  ['Outline', 'bw', { threshold: 128, paths: 50, corners: 75, noise: 20, snap: false }],
  ['Flat Logo', 'logo', { colors: 8, paths: 60, corners: 50, noise: 6, snap: true }],
  ['3 Colors', 'color', { colors: 3, paths: 50, corners: 50, noise: 15, snap: false }],
  ['6 Colors', 'color', { colors: 6, paths: 50, corners: 50, noise: 8, snap: false }],
  ['16 Colors', 'color', { colors: 16, paths: 50, corners: 50, noise: 8, snap: false }],
  ['Auto Color', 'color', { colors: 6, paths: 65, corners: 60, noise: 16, snap: false }],
  ['Shades of Gray', 'color', { colors: 8, paths: 50, corners: 50, noise: 15, snap: false }],
  ['Low Fidelity Photo', 'color', { colors: 20, paths: 50, corners: 50, noise: 10, snap: false }],
  ['High Fidelity Photo', 'color', { colors: 64, paths: 50, corners: 50, noise: 5, snap: false }],
];
const presetKind = (name) => (TRACE_PRESETS.find(p => p[0] === name) || TRACE_PRESETS[0])[1];
function traceSettings(o) {
  const kind = presetKind(o.preset);
  const st = { preset: o.preset, paths: +o.paths, corners: +o.corners, noise: Math.max(0, Math.round(+o.noise)), snapCurvesToLines: !!o.snap, ignoreWhite: !!o.ignore };
  if (kind === 'bw') st.threshold = Math.max(1, Math.min(254, Math.round(+o.thr)));
  else st.colors = Math.max(2, Math.min(64, Math.round(+o.colors)));
  if (kind !== 'bw' && o.ignore) st.ignoreBackground = !!o.bgOnly;
  return st;
}
/** Drop the photo's edge: rectangular shapes or outlines that run along the image's sides, peeled layer by
 *  layer (a dark border band, then the background inside it), keeping round or irregular designs that touch the edge. */
function stripFrame(res, w, hgt, kind) {
  if (!res || !res.paths) return { res, removed: 0 };
  const tol = Math.max(1.5, 0.006 * Math.max(w, hgt));
  const rectish = (k) => { const b = k.bounds; return b.width > 0 && b.height > 0 && Math.abs(k.area) >= 0.9 * b.width * b.height; };
  let items = res.paths.map(p => { const cp = new P.CompoundPath({ pathData: p.d, insert: false }); return { p, kids: cp.children.length ? cp.children.slice() : [cp] }; });
  let R = new P.Rectangle(0, 0, w, hgt), removed = 0;
  const along = (b) => b.left <= R.left + tol && b.top <= R.top + tol && b.right >= R.right - tol && b.bottom >= R.bottom - tol;
  for (let pass = 0; pass < 4; pass++) {
    let hit = false;
    const liveN = items.filter(it => it.kids.length && !it.p.stroke).length;
    if (kind === 'bw' || liveN <= 1) {
      for (const it of items) {
        if (it.p.stroke) continue;
        const before = it.kids.length;
        it.kids = it.kids.filter(k => !(along(k.bounds) && rectish(k)));
        if (it.kids.length < before) { removed += before - it.kids.length; hit = true; }
      }
    } else {
      const live = items.filter(it => it.kids.length);
      for (const it of live) {
        if (live.length - (hit ? 1 : 0) <= 1) break;
        const outer = it.kids.reduce((a, k) => Math.abs(k.area) > Math.abs(a.area) ? k : a, it.kids[0]);
        if (along(outer.bounds) && rectish(outer)) { it.kids = []; removed++; hit = true; }
      }
    }
    if (!hit) break;
    // the next layer in is measured against what is left
    let nb = null; for (const it of items) for (const k of it.kids) nb = nb ? nb.unite(k.bounds) : k.bounds.clone();
    if (!nb) break; R = nb;
  }
  const out = items.filter(it => it.kids.length).map(it => ({ ...it.p, d: it.kids.map(k => k.pathData).join(' ') }));
  return { res: { ...res, paths: out }, removed };
}
/** Remove the outer border from objects already on the mat: a background layer the size of the design, or an outline around everything else. */
function removeBorder(list) {
  list = (list || sel).filter(Boolean);
  if (!list.length) { toast('Select the traced design first.'); return; }
  let n = 0;
  step(() => {
    for (const o of list) {
      const lv = leaves(o), ob = o.bounds, near = (a, b) => Math.abs(a - b) <= Math.max(0.3, 0.004 * Math.max(ob.width, ob.height));
      const same = (b) => near(b.left, ob.left) && near(b.top, ob.top) && near(b.right, ob.right) && near(b.bottom, ob.bottom);
      if (lv.length > 1) { const bg = lv.filter(l => same(l.bounds)); if (bg.length && bg.length < lv.length) { for (const l of bg) l.remove(); n += bg.length; continue; } }
      const ps = pathsOf(o);
      const outer = ps.filter(p => same(p.bounds) && ps.some(q => q !== p && p.bounds.contains(q.bounds)));
      if (outer.length && outer.length < ps.length) { for (const p of outer) { const par = p.parent; p.remove(); if (par && par !== contentLayer && !par.children.length) par.remove(); } n += outer.length; }
    }
  });
  selChanged();
  toast(n ? 'Removed the outer border.' : 'No border found around the selected design.');
}
function openTrace(file) {
  const img = new Image();
  img.onload = () => traceDialog(img, file.name);
  img.onerror = () => toast(file.name + ': could not open that image.');
  img.src = URL.createObjectURL(file);
}
function traceImageData(img, maxSide) {
  const big = Math.max(img.naturalWidth, img.naturalHeight);
  const s = Math.min(1, maxSide / big);
  const w = Math.max(1, Math.round(img.naturalWidth * s)), hh = Math.max(1, Math.round(img.naturalHeight * s));
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, hh);
  return g.getImageData(0, 0, w, hh);
}
function traceDialog(img, name) {
  const prev = h('canvas', {}), info = h('p', {}, 'Starting the tracer…');
  const imgd = traceImageData(img, 1400);
  let latest = 0, lastRes = null;
  const draw = async (o) => {
    const my = ++latest; info.textContent = 'Tracing…';
    let res;
    try { res = await vcTrace(imgd, traceSettings(o)); } catch (e) { info.textContent = 'Tracer could not start: ' + e.message; return; }
    if (my !== latest) return;
    lastRes = res;
    let removedN = 0;
    if (o.frame && !res.error) { const s2 = stripFrame(res, imgd.width, imgd.height, presetKind(o.preset)); res = s2.res; removedN = s2.removed; }
    const scale = Math.min(1, 900 / Math.max(imgd.width, imgd.height));
    prev.width = Math.round(imgd.width * scale); prev.height = Math.round(imgd.height * scale);
    const g = prev.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, prev.width, prev.height);
    g.globalAlpha = 0.22; g.drawImage(img, 0, 0, prev.width, prev.height); g.globalAlpha = 1; g.setTransform(scale, 0, 0, scale, 0, 0);
    if (res.error) { info.textContent = res.error; return; }
    const kind = presetKind(o.preset);
    for (const p of res.paths) {
      const pp = new Path2D(p.d);
      if (p.stroke) { g.strokeStyle = '#1f6fd6'; g.lineWidth = 1.5 / scale; g.stroke(pp); continue; }
      g.fillStyle = kind === 'bw' ? 'rgba(214,36,122,.28)' : p.color + 'b0'; g.fill(pp, 'nonzero');
      g.strokeStyle = '#d6247a'; g.lineWidth = 1 / scale; g.stroke(pp);
    }
    const nf = res.paths.filter(p => !p.stroke).length, ns = res.paths.length - nf;
    info.textContent = nf + ' shape' + (nf === 1 ? '' : 's') + (ns ? ' and ' + ns + ' pen line' + (ns === 1 ? '' : 's') : '') + ', ' + res.anchors + ' points' + (res.palette && res.palette.length > 1 ? ', ' + res.palette.length + ' colours' : '') + '.' + (removedN ? ' Photo edge removed.' : '');
  };
  let t = 0; const later = (o) => { clearTimeout(t); t = setTimeout(() => draw(o), 180); };
  const wmm = Math.min(mat().w - 20, 152.4);
  const d0 = TRACE_PRESETS[0][2];
  const ctl = [
    { id: 'preset', label: 'Preset', type: 'select', value: TRACE_PRESETS[0][0], options: TRACE_PRESETS.map(p => [p[0], p[0]]), onInput: null },
    { id: 'frame', label: "Remove the photo's edge (background frame)", type: 'check', value: true, onInput: later },
    { id: 'outer', label: 'Outer edge only (fill holes)', type: 'check', value: false, onInput: later },
    { id: 'thr', label: 'Darkness cut-off (black and white presets)', value: d0.threshold, min: 1, max: 254, step: 1, onInput: later },
    { id: 'colors', label: 'Colours (colour presets)', value: 6, min: 2, max: 64, step: 1, onInput: later },
    { id: 'paths', label: 'Path fidelity (0 smooth – 100 tight)', value: d0.paths, min: 0, max: 100, step: 1, onInput: later },
    { id: 'corners', label: 'Corners (0 round – 100 sharp)', value: d0.corners, min: 0, max: 100, step: 1, onInput: later },
    { id: 'noise', label: 'Ignore specks smaller than (px)', value: d0.noise, min: 0, max: 500, step: 1, onInput: later },
    { id: 'snap', label: 'Snap to straight lines and true circles', type: 'check', value: d0.snap, onInput: later },
    { id: 'ignore', label: 'Leave out white', type: 'check', value: true, onInput: later },
    { id: 'bgOnly', label: 'Only white touching the edge (keep enclosed white)', type: 'check', value: false, onInput: later },
    { id: 'w', label: 'Width on mat', value: trim(toU(wmm), 2), unit: S.unit, min: 0.1 },
  ];
  dialog('Trace an image: ' + name, [{ type: 'node', node: h('div', { class: 'trace' }, h('div', { class: 'tprev' }, prev), h('div', { id: 'tracectl' })) }, ...ctl],
    { ok: 'Place on mat', wide: true,
      onOpen: (body, read) => {
        const box = body.querySelector('#tracectl'); for (const el of [...body.querySelectorAll('.row,.chk')]) box.append(el); box.append(info);
        const ps = body.querySelector('#d_preset');
        const syncVis = () => { const k = presetKind(ps.value); body.querySelector('#d_thr').closest('.row').hidden = k !== 'bw'; body.querySelector('#d_colors').closest('.row').hidden = k === 'bw'; body.querySelector('#d_bgOnly').closest('.chk').hidden = k === 'bw'; };
        ps.addEventListener('change', () => {
          const p = TRACE_PRESETS.find(x => x[0] === ps.value)[2];
          for (const k of ['paths', 'corners', 'noise']) body.querySelector('#d_' + k).value = p[k];
          if (p.threshold != null) body.querySelector('#d_thr').value = p.threshold;
          if (p.colors != null) body.querySelector('#d_colors').value = p.colors;
          body.querySelector('#d_snap').checked = p.snap;
          syncVis(); draw(read());
        });
        syncVis(); draw(read());
      } })
    .then(async (v) => {
      if (!v) return;
      let res = lastRes;
      try { res = await vcTrace(imgd, traceSettings(v)); } catch (e) { toast('Tracer error: ' + e.message, 5000); return; }
      if (res && !res.error && v.frame) res = stripFrame(res, imgd.width, imgd.height, presetKind(v.preset)).res;
      if (!res || res.error || !res.paths.length) { toast(res && res.error ? res.error : 'Nothing was traced. Try another preset or cut-off.', 5000); return; }
      const k = fromU(v.w || 100) / imgd.width, kind = presetKind(v.preset);
      const mk = (ds, nm, extra) => { const cp = new P.CompoundPath({ pathData: ds.join(' '), insert: false }); cp.scale(k, new P.Point(0, 0)); cp.name = nm; Object.assign(cp.data, extra || {}); return cp; };
      const fills = res.paths.filter(p => !p.stroke), strokes = res.paths.filter(p => p.stroke);
      const kids = [];
      if (kind === 'bw') { if (fills.length) kids.push(mk(fills.map(p => p.d), 'Traced shape')); }
      else {
        const byCol = new Map();
        for (const p of fills) { if (!byCol.has(p.color)) byCol.set(p.color, []); byCol.get(p.color).push(p.d); }
        for (const [c, ds] of byCol) kids.push(mk(ds, 'Colour ' + c, { color: c }));
      }
      if (v.outer) for (let i = 0; i < kids.length; i++) {
        const u = kids[i].unite(new P.Path({ insert: false }), { insert: false });
        const parts = u instanceof P.CompoundPath ? u.children.slice() : [u];
        const outers = parts.filter(p => !parts.some(q => q !== p && q.bounds.contains(p.bounds) && q.contains(p.interiorPoint)));
        const n = outers.length === 1 ? outers[0].clone({ insert: false }) : new P.CompoundPath({ children: outers.map(p => p.clone({ insert: false })), insert: false });
        n.name = kids[i].name; Object.assign(n.data, kids[i].data); kids[i] = n;
      }
      if (strokes.length) kids.push(mk(strokes.map(p => p.d), 'Traced lines (pen)', { tool: 'draw' }));
      if (!kids.length) { toast('Nothing was traced.'); return; }
      const item = kids.length === 1 ? kids[0] : new P.Group({ children: kids, insert: false });
      item.name = 'Traced ' + name.replace(/\.\w+$/, '');
      step(() => { addObj(item); placeNew(item); });
      setSel([item]); docName = baseName(name);
      toast('Traced image placed: ' + fmtPair(item.bounds.width, item.bounds.height) + (strokes.length ? '. Thin lines are set to Draw (pen); switch them to Cut if you want them cut.' : '.'), 5000);
    });
}

// ---------- keyboard ----------
function runCmd(c) {
  ({ import: () => $('fileIn').click(), trace: () => $('imgIn').click(), welcomeText: () => { const m = mat(); addTextAt(new P.Point(12.7, 12.7), 'Text'); setTimeout(() => { const ta = $('pText'); if (ta) { ta.focus(); ta.select(); } }, 60); },
    welcomeShape: () => { setToolMode('shape'); toast('Drag on the mat to draw a shape.'); }, restore: restoreLast })[c]?.();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-cmd]'); if (b && !b.closest('#rail')) runCmd(b.dataset.cmd); });
document.addEventListener('keydown', (e) => {
  if (dlgOpen) return;
  const tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select';
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), sh = e.shiftKey;
  if (mod && k === 's') { e.preventDefault(); saveProject(); return; }
  if (mod && k === 'o') { e.preventDefault(); $('fileIn').click(); return; }
  if (mod && k === 'e') { e.preventDefault(); exportDialog(); return; }
  if (typing) { if (e.key === 'Escape') { e.target.blur(); e.preventDefault(); } return; }
  if (e.key === 'Escape' && welcomeOpen()) { e.preventDefault(); closeWelcome(); return; }
  if (e.key === ' ' && !e.repeat) { spaceHeld = true; canvas.style.cursor = 'grab'; e.preventDefault(); return; }
  const U0 = U(), stp = sh ? U0.big : U0.nudge;
  const map = [
    [mod && k === 'z' && !sh, undo], [mod && (k === 'y' || (k === 'z' && sh)), redo],
    [mod && k === 'c', copySel], [mod && k === 'x', cutSel], [mod && k === 'v', paste], [mod && k === 'd', duplicate],
    [mod && k === 'a' && !sh, selectAll], [mod && k === 'a' && sh, () => { enteredGroup = null; setSel([]); }],
    [mod && k === 'g' && !sh, group], [mod && k === 'g' && sh, ungroup],
    [mod && sh && k === 'w', () => booleanOp('weld')], [mod && sh && k === 'o', offsetDialog], [mod && sh && k === 'b', weedingDialog],
    [mod && (e.code === 'BracketRight') && sh, () => arrange('front')], [mod && e.code === 'BracketRight' && !sh, () => arrange('forward')],
    [mod && e.code === 'BracketLeft' && sh, () => arrange('back')], [mod && e.code === 'BracketLeft' && !sh, () => arrange('backward')],
    [mod && k === 'l' && !sh, () => toggleLock()], [mod && k === 'l' && sh, unlockAll], [mod && e.code === 'Digit3' && !sh, () => toggleHide()], [mod && e.code === 'Digit3' && sh, showAll],
    [mod && (k === '=' || k === '+'), () => zoomAt(1.4)], [mod && (k === '-' || k === '_'), () => zoomAt(1 / 1.4)], [mod && k === '0', fitView], [mod && e.code === 'Digit2' && !sh, zoomSel],
    [mod && e.code === 'Quote', () => { S.snap = !S.snap; saveSettings(); toast('Snap to grid ' + (S.snap ? 'on' : 'off')); refreshStatus(); }],
    [!mod && (k === 'delete' || k === 'backspace'), () => { if (tool === 'node' && nodeSel.length) nodeAction('delete'); else deleteSel(); }],
    [!mod && k === 'escape', () => { if (pen) finishPen(false); else if (tool !== 'select') setToolMode('select'); else if (enteredGroup) { enteredGroup = null; setSel([]); } else setSel([]); }],
    [!mod && k === 'enter', () => { if (pen) finishPen(false); }],
    [!mod && k.startsWith('arrow') && sel.length > 0, () => moveSel(k === 'arrowleft' ? -stp : k === 'arrowright' ? stp : 0, k === 'arrowup' ? -stp : k === 'arrowdown' ? stp : 0)],
    [!mod && !sh && k === 'v', () => setToolMode('select')], [!mod && !sh && k === 'a', () => setToolMode('node')], [!mod && !sh && k === 'p', () => setToolMode('pen')],
    [!mod && !sh && k === 'f', () => setToolMode('free')], [!mod && !sh && k === 's', () => setToolMode('shape')], [!mod && !sh && k === 't', () => setToolMode('text')], [!mod && !sh && k === 'h', () => setToolMode('hand')],
    [!mod && sh && k === 'h', () => flipSel(true)], [!mod && sh && k === 'v', () => flipSel(false)], [!mod && k === 'r', () => rotateSel(sh ? -90 : 90)],
    [!mod && k === 'u', cycleUnit], [!mod && k === '?', showKeys],
  ];
  for (const [cond, fn] of map) if (cond) { e.preventDefault(); fn(); return; }
});
document.addEventListener('keyup', (e) => { if (e.key === ' ') { spaceHeld = false; canvas.style.cursor = ''; } });
window.addEventListener('blur', () => { spaceHeld = false; });

// ---------- files & drag-drop ----------
$('fileIn').addEventListener('change', (e) => { openFiles([...e.target.files]); e.target.value = ''; });
$('imgIn').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) openTrace(f); e.target.value = ''; });
$('fontIn').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadFontFile(f).then(nm => { if (nm) { S.font = nm; saveSettings(); const t = sel.find(isText); if (t) editText(s => { s.font = nm; }, true); refreshPanel(); } }); e.target.value = ''; });
let dropOv = null;
document.addEventListener('dragover', (e) => { e.preventDefault(); if (!dropOv) { dropOv = h('div', { class: 'dropov' }, 'Drop SVG, FCM, image, font or project'); document.body.append(dropOv); } });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget && dropOv) { dropOv.remove(); dropOv = null; } });
document.addEventListener('drop', (e) => { e.preventDefault(); if (dropOv) { dropOv.remove(); dropOv = null; } if (e.dataTransfer && e.dataTransfer.files.length) openFiles([...e.dataTransfer.files]); });

$('unitBtn').addEventListener('click', cycleUnit);
$('exportBtn').addEventListener('click', exportDialog);
$('zIn').addEventListener('click', () => zoomAt(1.4));
$('zOut').addEventListener('click', () => zoomAt(1 / 1.4));
$('zPct').addEventListener('click', fitView);
window.addEventListener('beforeunload', () => { try { if (objects().length) localStorage.setItem('baja2-last', JSON.stringify(projectData())); } catch (e) {} });

// ---------- desktop app bridge ----------
if (window.bajaHost) {
  document.documentElement.classList.add('desktop');
  if (window.bajaHost.customBar) document.documentElement.classList.add('wco'); // our top bar is the window's title bar
  setTimeout(syncTitleBar, 0);
  window.bajaHost.onOpenFiles((list) => openFiles(list.map(f => new File([f.bytes], f.name))));
}
let lastTitle = '';
setInterval(() => { const t = (objects().length ? baseName(docName) + ' - ' : '') + APP.name; if (t !== lastTitle) { lastTitle = t; document.title = t; } }, 700);

// ---------- start ----------
buildMenubar();
$('unitBtn').textContent = S.unit;
setToolMode('select');
$('restoreWrap').hidden = !lastSaved();
$('welcomeClose').addEventListener('click', closeWelcome);
$('welcome').addEventListener('pointerdown', (e) => { if (e.target.id === 'welcome') closeWelcome(); }); // click outside the card
// any welcome-card button also closes it (the actions themselves are all in the File menu and tool bar too)
$('welcome').querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', closeWelcome));
loadLocalFonts(false).then(ok => { if (ok) refreshPanel(); });
fitView();
changed();
window.BAJA = { P, objects, sel: () => sel, setSel, step, undo, redo, booleanOp, offsetPolys, clipperToItem, align, distribute, arrange, group, ungroup, rotateSel, flipSel, setTool,
  importSvgText, importFcmBytes, buildFcmFor, exportShapes, checks, removeTiny, addTextAt, convertToShapes, textOnPath, regenText, projectData, loadProjectData, vcTrace, setToolMode,
  removeBorder, stripFrame, loadLocalFonts, ensureFont, localFonts, fonts, sfntFromCollection,
  makeShape: (k, a, b) => { shapeKind = k; const s = makeShape(new P.Point(a), new P.Point(b), false); step(() => addObj(s, shapeName())); return s; }, nodeStart: (o) => { setToolMode('node'); nodeStart(o, o.bounds.center); }, nodeAction,
  get nodeTarget() { return nodeTarget; }, set nodeSel(v) { nodeSel = v; }, contentLayer, view, fitView, zoomAt, S, setMat, setUnit, editText, tilingCalc: () => 0 };
