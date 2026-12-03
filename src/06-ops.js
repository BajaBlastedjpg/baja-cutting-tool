// ===== 06 ops: transform, arrange, booleans, offset, weeding, checks, layout, tiling =====
function needSel(n, msg) { if (sel.length < (n || 1)) { toast(msg || 'Select something first.'); return false; } return true; }

// ---------- transforms ----------
function rotateSel(deg) { const t = targets(); if (!t.length) return; const c = selBounds(t).center; step(() => { for (const it of t) it.rotate(deg, c); }); selChanged(); }
function flipSel(h) { const t = targets(); if (!t.length) return; const c = selBounds(t).center; step(() => { for (const it of t) it.scale(h ? -1 : 1, h ? 1 : -1, c); }); selChanged(); }
function moveSel(dx, dy) { if (!sel.length) return; step(() => { for (const it of sel) it.translate(new P.Point(dx, dy)); }); selChanged(); }
function setBox(field, v) {
  const t = targets(), b = selBounds(t); if (!b || !isFinite(v)) return;
  const lock = $('pLock') ? $('pLock').checked : true;
  step(() => {
    if (field === 'x') for (const it of t) it.translate(new P.Point(v - b.left, 0));
    else if (field === 'y') for (const it of t) it.translate(new P.Point(0, v - b.top));
    else if (v > 0.01) {
      const f = field === 'w' ? v / b.width : v / b.height;
      const sx = lock || field === 'w' ? f : 1, sy = lock || field === 'h' ? f : 1;
      for (const it of t) it.scale(sx, sy, b.topLeft);
    }
  });
  selChanged();
}
function scaleBy(pct) { const t = targets(), b = selBounds(t); if (!b || !(pct > 0)) return; step(() => { for (const it of t) it.scale(pct / 100, b.center); }); selChanged(); }
function centerOnMat() { const t = targets(), b = selBounds(t); if (!b) return; const m = mat(); step(() => { for (const it of t) it.translate(new P.Point(m.w / 2 - b.center.x, m.h / 2 - b.center.y)); }); selChanged(); }

// ---------- align / distribute / arrange ----------
function align(how) {
  const t = targets(); if (!t.length) return;
  const ref = t.length === 1 ? new P.Rectangle(0, 0, mat().w, mat().h) : selBounds(t);
  step(() => {
    for (const it of t) {
      const b = it.bounds; let dx = 0, dy = 0;
      if (how === 'left') dx = ref.left - b.left; else if (how === 'center') dx = ref.center.x - b.center.x; else if (how === 'right') dx = ref.right - b.right;
      else if (how === 'top') dy = ref.top - b.top; else if (how === 'middle') dy = ref.center.y - b.center.y; else if (how === 'bottom') dy = ref.bottom - b.bottom;
      it.translate(new P.Point(dx, dy));
    }
  });
  selChanged();
}
function distribute(axis, mode) {
  if (sel.length < 3) { toast('Select at least three objects to distribute.'); return; }
  const t = sel.slice(), h = axis === 'h';
  t.sort((a, b) => h ? a.bounds.center.x - b.bounds.center.x : a.bounds.center.y - b.bounds.center.y);
  step(() => {
    if (mode === 'center') {
      const c0 = h ? t[0].bounds.center.x : t[0].bounds.center.y, c1 = h ? t[t.length - 1].bounds.center.x : t[t.length - 1].bounds.center.y;
      t.forEach((it, i) => { const target = c0 + (c1 - c0) * i / (t.length - 1); const c = h ? it.bounds.center.x : it.bounds.center.y; it.translate(h ? new P.Point(target - c, 0) : new P.Point(0, target - c)); });
    } else {
      const tot = t.reduce((a, it) => a + (h ? it.bounds.width : it.bounds.height), 0);
      const span = h ? t[t.length - 1].bounds.right - t[0].bounds.left : t[t.length - 1].bounds.bottom - t[0].bounds.top;
      const gap = (span - tot) / (t.length - 1);
      let pos = h ? t[0].bounds.left : t[0].bounds.top;
      for (const it of t) { const cur = h ? it.bounds.left : it.bounds.top; it.translate(h ? new P.Point(pos - cur, 0) : new P.Point(0, pos - cur)); pos += (h ? it.bounds.width : it.bounds.height) + gap; }
    }
  });
  selChanged();
}
function arrange(how) {
  if (!needSel()) return;
  const list = sel.slice().sort((a, b) => a.index - b.index);
  step(() => {
    if (how === 'front') list.forEach(it => it.bringToFront());
    else if (how === 'back') list.slice().reverse().forEach(it => it.sendToBack());
    else if (how === 'forward') list.slice().reverse().forEach(it => { const n = it.nextSibling; if (n && !list.includes(n)) it.insertAbove(n); });
    else if (how === 'backward') list.forEach(it => { const p = it.previousSibling; if (p && !list.includes(p)) it.insertBelow(p); });
  });
  selChanged();
}

// ---------- grouping / lock / hide ----------
function group() {
  if (sel.length < 2) { toast('Select two or more objects to group.'); return; }
  let g;
  step(() => {
    const list = sel.slice().sort((a, b) => a.index - b.index);
    const top = list[list.length - 1];
    g = new P.Group(); g.insertAbove(top);
    for (const it of list) { if (isText(it)) { g.addChild(it); } else g.addChild(it); }
    styleObj(g);
  });
  enteredGroup = null; setSel([g]);
}
function ungroup() {
  const gs = sel.filter(it => it instanceof P.Group && !isText(it));
  if (!gs.length) { toast('Select a group to ungroup.'); return; }
  const made = [];
  step(() => {
    for (const g of gs) {
      const kids = g.removeChildren();
      for (const k of kids) {
        if (g.data.color && !k.data.color) k.data.color = g.data.color;
        if (g.data.tool && !k.data.tool) k.data.tool = g.data.tool;
        k.insertBelow(g); styleObj(k); made.push(k);
      }
      g.remove();
    }
  });
  enteredGroup = null; setSel(made);
}
function toggleLock(list) { list = list || sel; if (!list.length) return; const v = !list.every(it => it.locked); step(() => list.forEach(it => { it.locked = v; })); if (v) sel = sel.filter(it => !it.locked); selChanged(); }
function unlockAll() { step(() => objects().forEach(o => { o.locked = false; })); selChanged(); }
function toggleHide(list) { list = list || sel; if (!list.length) return; const v = list.every(it => !it.visible); step(() => list.forEach(it => { it.visible = v; })); if (!v) sel = sel.filter(it => it.visible); selChanged(); }
function showAll() { step(() => objects().forEach(o => { o.visible = true; })); selChanged(); }
function setTool(tool) { if (!needSel()) return; step(() => { for (const it of sel) { for (const d of it.getItems({ match: x => x.data && x.data.tool })) delete d.data.tool; it.data.tool = tool; styleObj(rootObj(it)); } }); selChanged(); }
function setColor(c) { if (!needSel()) return; step(() => { for (const it of sel) { for (const d of it.getItems({ match: x => x.data && x.data.color })) delete d.data.color; it.data.color = c; styleObj(rootObj(it)); } }); selChanged(); }

// ---------- booleans (paper.js keeps curves) ----------
/** one closed PathItem in global coordinates for an object */
function solidOf(o) {
  const parts = [];
  for (const p of pathsOf(o)) { if (!p.closed || p.segments.length < 3) continue; const c = p.clone({ insert: false }); c.transform(p.parent && p.parent !== contentLayer ? p.parent.globalMatrix : new P.Matrix()); parts.push(c); }
  if (!parts.length) return null;
  // honour holes: even-odd within the object
  let acc = new P.CompoundPath({ children: parts, insert: false, fillRule: 'evenodd' });
  acc = acc.unite(new P.Path({ insert: false }), { insert: false }); // normalises winding
  return acc;
}
function finishBool(result, list, name) {
  if (!result || result.isEmpty()) { toast('That left nothing to cut.'); return null; }
  const top = list.slice().sort((a, b) => a.index - b.index).pop();
  const color = list[0].data.color, tool = list[0].data.tool;
  result.name = name; if (color) result.data.color = color; if (tool) result.data.tool = tool;
  result.insertAbove(top);
  for (const it of list) it.remove();
  styleObj(result);
  return result;
}
function booleanOp(kind) {
  const list = sel.filter(o => pathsOf(o).some(p => p.closed));
  if (kind !== 'divide' && list.length < 2) { toast('Select two or more closed shapes.'); return; }
  if (kind === 'divide' && list.length < 2) { toast('Select two or more overlapping shapes to divide.'); return; }
  const ordered = list.slice().sort((a, b) => a.index - b.index);
  const solids = ordered.map(solidOf).filter(Boolean);
  let out = null, made = [];
  step(() => {
    if (kind === 'weld') { let r = solids[0]; for (const s of solids.slice(1)) r = r.unite(s, { insert: false }); out = finishBool(r, ordered, 'Weld'); }
    else if (kind === 'subtract') { let r = solids[0]; for (const s of solids.slice(1)) r = r.subtract(s, { insert: false }); out = finishBool(r, ordered, 'Subtract'); }
    else if (kind === 'intersect') { let r = solids[0]; for (const s of solids.slice(1)) r = r.intersect(s, { insert: false }); out = finishBool(r, ordered, 'Overlap'); }
    else if (kind === 'exclude') { let r = solids[0]; for (const s of solids.slice(1)) r = r.exclude(s, { insert: false }); out = finishBool(r, ordered, 'Remove overlap'); }
    else if (kind === 'divide') {
      let pieces = [solids[0]];
      for (const s of solids.slice(1)) {
        const next = [];
        let rest = s;
        for (const p of pieces) {
          const a = p.intersect(s, { insert: false }), b = p.subtract(s, { insert: false });
          if (!a.isEmpty()) next.push(a); if (!b.isEmpty()) next.push(b);
          rest = rest.subtract(p, { insert: false });
        }
        if (!rest.isEmpty()) next.push(rest);
        pieces = next;
      }
      // split multi-part results into separate pieces
      const flat = [];
      for (const p of pieces) {
        if (p instanceof P.CompoundPath) {
          const outer = p.children.filter(c => c.clockwise === p.children[0].clockwise);
          if (outer.length > 1) { for (const o of outer) { let part = o.clone({ insert: false }); for (const hole of p.children.filter(c => c.clockwise !== p.children[0].clockwise)) if (o.contains(hole.interiorPoint)) part = part.subtract(hole, { insert: false }); flat.push(part); } continue; }
        }
        flat.push(p);
      }
      const g = new P.Group({ insert: false });
      flat.forEach((p, i) => { p.name = 'Piece ' + (i + 1); g.addChild(p); });
      out = finishBool(g, ordered, 'Divided');
    }
  });
  if (out) setSel([out]);
}

// ---------- offset / contour (Clipper, polyline result) ----------
const CL = window.ClipperLib, CS = 1000; // micrometres
function polysOf(o, flat) {
  const polys = [];
  for (const p of pathsOf(o)) {
    if (p.segments.length < 2) continue;
    const c = p.clone({ insert: false });
    c.transform(p.parent && p.parent !== contentLayer ? p.parent.globalMatrix : new P.Matrix());
    c.flatten(flat || 0.05);
    const poly = c.segments.map(s => ({ X: Math.round(s.point.x * CS), Y: Math.round(s.point.y * CS) }));
    polys.push({ poly, closed: p.closed });
  }
  return polys;
}
function clipperToItem(paths) {
  const kids = paths.filter(p => p.length > 2).map(p => new P.Path({ segments: p.map(q => [q.X / CS, q.Y / CS]), closed: true, insert: false }));
  if (!kids.length) return null;
  return kids.length === 1 ? kids[0] : new P.CompoundPath({ children: kids, insert: false });
}
function offsetPolys(list, dist, corner, outerOnly) {
  const co = new CL.ClipperOffset(2, 0.02 * CS);
  const jt = corner === 'round' ? CL.JoinType.jtRound : corner === 'miter' ? CL.JoinType.jtMiter : CL.JoinType.jtSquare;
  let closed = [];
  for (const o of list) for (const p of polysOf(o)) {
    if (p.closed) closed.push(p.poly);
    else co.AddPath(p.poly, jt, corner === 'round' ? CL.EndType.etOpenRound : CL.EndType.etOpenButt);
  }
  closed = CL.Clipper.SimplifyPolygons(closed, CL.PolyFillType.pftEvenOdd);
  if (closed.length) co.AddPaths(closed, jt, CL.EndType.etClosedPolygon);
  const sol = new CL.Paths();
  co.Execute(sol, dist * CS);
  let res = CL.Clipper.CleanPolygons(sol, 0.005 * CS);
  if (outerOnly) res = res.filter(p => CL.Clipper.Orientation(p));
  return res;
}
async function offsetDialog() {
  if (!needSel(1, 'Select the shapes to offset.')) return;
  const v = await dialog('Offset / contour line', [
    { id: 'd', label: 'Distance', value: trim(toU(3.175), 3), unit: S.unit, min: 0 },
    { id: 'dir', label: 'Direction', type: 'select', value: 'out', options: [['out', 'Outward'], ['in', 'Inward']] },
    { id: 'corner', label: 'Corners', type: 'select', value: 'round', options: [['round', 'Round'], ['miter', 'Sharp'], ['bevel', 'Bevel']] },
    { id: 'outer', label: 'Outer contour only (fill holes)', type: 'check', value: false },
    { id: 'keep', label: 'Keep the original', type: 'check', value: true },
    { type: 'note', text: 'Outward around several objects merges them into one contour, great for sticker backings and shadow layers.' },
  ], { ok: 'Create offset' });
  if (!v || !(v.d > 0)) return;
  const dist = fromU(v.d) * (v.dir === 'in' ? -1 : 1);
  const list = sel.slice();
  const res = offsetPolys(list, dist, v.corner, v.outer);
  const item = clipperToItem(res);
  if (!item) { toast('The offset came out empty. Try a smaller inward distance.'); return; }
  step(() => {
    item.name = (v.dir === 'in' ? 'Inset ' : 'Offset ') + trim(v.d, 3) + ' ' + S.unit;
    item.data.color = SWATCHES[1];
    const bottom = list.slice().sort((a, b) => a.index - b.index)[0];
    contentLayer.addChild(item); if (v.dir === 'out') item.insertBelow(bottom); else item.insertAbove(list[list.length - 1]);
    if (!v.keep) for (const o of list) o.remove();
    styleObj(item);
  });
  setSel([item]);
}

// ---------- weeding box ----------
async function weedingDialog() {
  const t = targets(); if (!t.length) { toast('Nothing on the mat to box.'); return; }
  const v = await dialog('Weeding box', [
    { id: 'm', label: 'Margin', value: trim(toU(6.35), 3), unit: S.unit, min: 0 },
    { id: 'style', label: 'Corners', type: 'select', value: 'square', options: [['square', 'Square'], ['round', 'Rounded']] },
    { id: 'lines', label: 'Add weeding lines between pieces', type: 'check', value: true },
    { id: 'grp', label: 'Group with the design', type: 'check', value: false },
  ], { ok: 'Add weeding box' });
  if (!v) return;
  const mm = fromU(v.m || 0), b = selBounds(t).expand(mm * 2);
  const box = new P.Path.Rectangle({ rectangle: b, radius: v.style === 'round' ? Math.min(mm, 6) : 0, insert: false });
  const kids = [box];
  if (v.lines) {
    const gaps = (axis) => {
      const iv = t.map(o => axis === 'x' ? [o.bounds.left, o.bounds.right] : [o.bounds.top, o.bounds.bottom]).sort((a, b) => a[0] - b[0]);
      const out = []; let end = iv[0][1];
      for (let i = 1; i < iv.length; i++) { if (iv[i][0] > end + 0.5) out.push((end + iv[i][0]) / 2); end = Math.max(end, iv[i][1]); }
      return out;
    };
    for (const x of gaps('x')) kids.push(new P.Path.Line({ from: [x, b.top], to: [x, b.bottom], insert: false }));
    for (const y of gaps('y')) kids.push(new P.Path.Line({ from: [b.left, y], to: [b.right, y], insert: false }));
  }
  const g = kids.length === 1 ? box : new P.Group({ children: kids, insert: false });
  g.name = 'Weeding box'; g.data.color = SWATCHES[7]; g.data.frame = true;
  step(() => {
    const bottom = t.slice().sort((a, c) => a.index - c.index)[0];
    contentLayer.addChild(g); g.insertBelow(bottom); styleObj(g);
    if (v.grp) { const grp = new P.Group(); grp.insertAbove(t.slice().sort((a, c) => a.index - c.index).pop()); grp.addChildren([g, ...t]); styleObj(grp); }
  });
  setSel([g.parent === contentLayer ? g : g.parent]);
  toast(kids.length > 1 ? 'Weeding box with ' + (kids.length - 1) + ' weeding line' + (kids.length === 2 ? '' : 's') + ' added.' : 'Weeding box added.');
}

// ---------- checks: off-mat, tiny details, open paths ----------
function checks() {
  const m = mat(), out = { off: [], tiny: [], hidden: 0 };
  for (const o of objects()) {
    if (!o.visible) { out.hidden++; continue; }
    const b = o.bounds;
    if (b.left < -0.05 || b.top < -0.05 || b.right > m.w + 0.05 || b.bottom > m.h + 0.05) out.off.push(o);
    if (S.tiny > 0) for (const p of pathsOf(o)) { if (!p.visible) continue; const pb = p.bounds, gm = p.parent && p.parent !== contentLayer ? p.parent.globalMatrix : null; const r = gm ? gm._transformBounds(pb) : pb; if (Math.max(r.width, r.height) < S.tiny) out.tiny.push({ p, r, o }); }
  }
  return out;
}
function removeTiny() {
  const t = checks().tiny; if (!t.length) return;
  step(() => {
    for (const { p } of t) { const par = p.parent; p.remove(); if (par && par !== contentLayer && !par.children.length) { const gp = par.parent; par.remove(); if (gp && gp !== contentLayer && gp.children && !gp.children.length) gp.remove(); } }
  });
  toast('Removed ' + t.length + ' tiny detail' + (t.length === 1 ? '' : 's') + '.'); selChanged();
}

// ---------- auto layout (MaxRects packing) ----------
async function autoLayoutDialog() {
  const list = targets();
  if (!list.length) { toast('Nothing to arrange.'); return; }
  const v = await dialog('Auto layout', [
    { id: 'gap', label: 'Space between', value: trim(toU(3.175), 3), unit: S.unit, min: 0 },
    { id: 'rot', label: 'Rotation', type: 'select', value: '90', options: [['none', "Don't rotate"], ['90', 'Allow 90° turns'], ['any', 'Any angle (tightest box)']] },
    { type: 'note', text: (sel.length ? 'Packs the ' + list.length + ' selected objects' : 'Packs everything') + ' into the top-left of the mat to save material.' },
  ], { ok: 'Arrange' });
  if (!v) return;
  const gap = fromU(v.gap || 0), m = mat();
  const fitted = [], left = [];
  step(() => {
    if (v.rot === 'any') for (const it of list) {
      let best = 0, bestA = it.bounds.area;
      for (let a = 5; a < 180; a += 5) { const c = it.clone({ insert: false }); c.rotate(a); if (c.bounds.area < bestA - 1e-6) { bestA = c.bounds.area; best = a; } }
      if (best) it.rotate(best);
    }
    const free = [new P.Rectangle(0, 0, m.w + gap, m.h + gap)];
    const order = list.slice().sort((a, b) => Math.max(b.bounds.width, b.bounds.height) - Math.max(a.bounds.width, a.bounds.height));
    for (const it of order) {
      const w0 = it.bounds.width + gap, h0 = it.bounds.height + gap;
      let best = null;
      const opts = v.rot === 'none' ? [[w0, h0, false]] : [[w0, h0, false], [h0, w0, true]];
      for (const fr of free) for (const [w, hgt, r] of opts) {
        if (w <= fr.width + 1e-6 && hgt <= fr.height + 1e-6) {
          const score = Math.min(fr.width - w, fr.height - hgt), y = fr.y, x = fr.x;
          if (!best || y < best.y - 1e-6 || (Math.abs(y - best.y) < 1e-6 && (x < best.x - 1e-6 || (Math.abs(x - best.x) < 1e-6 && score < best.score)))) best = { x, y, w, h: hgt, r, score };
        }
      }
      if (!best) { left.push(it); continue; }
      if (best.r) it.rotate(90);
      it.translate(new P.Point(best.x - it.bounds.left, best.y - it.bounds.top));
      fitted.push(it);
      const used = new P.Rectangle(best.x, best.y, best.w, best.h);
      for (let i = free.length - 1; i >= 0; i--) {
        const fr = free[i]; if (!fr.intersects(used)) continue;
        free.splice(i, 1);
        if (used.left > fr.left) free.push(new P.Rectangle(fr.left, fr.top, used.left - fr.left, fr.height));
        if (used.right < fr.right) free.push(new P.Rectangle(used.right, fr.top, fr.right - used.right, fr.height));
        if (used.top > fr.top) free.push(new P.Rectangle(fr.left, fr.top, fr.width, used.top - fr.top));
        if (used.bottom < fr.bottom) free.push(new P.Rectangle(fr.left, used.bottom, fr.width, fr.bottom - used.bottom));
      }
      for (let i = free.length - 1; i >= 0; i--) for (let j = 0; j < free.length; j++) if (i !== j && free[j].contains(free[i])) { free.splice(i, 1); break; }
    }
    let x = m.w + 12;
    for (const it of left) { it.translate(new P.Point(x - it.bounds.left, 0 - it.bounds.top)); x += it.bounds.width + gap; }
  });
  selChanged();
  toast(left.length ? left.length + ' object' + (left.length === 1 ? " didn't" : "s didn't") + ' fit and were set beside the mat.' : 'Arranged ' + fitted.length + ' object' + (fitted.length === 1 ? '' : 's') + '.', 4500);
}

// ---------- tiling: split a big design across several mats ----------
let tilePreview = null;
async function tilingDialog() {
  const list = objects().filter(o => o.visible);
  if (!list.length) { toast('Nothing to tile.'); return; }
  const b = selBounds(list), m = mat();
  const calc = (ov) => { const sx = m.w - ov, sy = m.h - ov; return { cols: Math.max(1, Math.ceil((b.width - ov) / sx - 1e-9)), rows: Math.max(1, Math.ceil((b.height - ov) / sy - 1e-9)), sx, sy }; };
  const info = h('p', {});
  const upd = (vals) => { const ov = fromU(vals.ov || 0); const c = calc(ov); info.textContent = 'Design is ' + fmtPair(b.width, b.height) + '. That makes ' + c.cols + ' × ' + c.rows + ' = ' + (c.cols * c.rows) + ' mat' + (c.cols * c.rows === 1 ? '' : 's') + ' on ' + S.mat.replace('x', ' × ') + '.'; tilePreview = { b, ov, c }; drawUI(); };
  const v = await dialog('Tiling', [
    { type: 'node', node: info },
    { id: 'ov', label: 'Overlap between tiles', value: trim(toU(6.35), 3), unit: S.unit, min: 0, onInput: upd },
    { id: 'name', label: 'File name', type: 'text', value: baseName(docName) },
    { type: 'note', text: 'Each tile is saved as its own .fcm (name_r1c1.fcm, ...). In Chrome or Edge you can pick the USB stick as the folder.' },
  ], { ok: 'Export tiles', onOpen: (body, read) => upd(read()), onClose: () => { tilePreview = null; drawUI(); } });
  if (!v) return;
  const ov = fromU(v.ov || 0), c = calc(ov);
  const files = [];
  for (let r = 0; r < c.rows; r++) for (let col = 0; col < c.cols; col++) {
    const rect = new P.Rectangle(b.left + col * c.sx, b.top + r * c.sy, m.w, m.h);
    const clipR = new P.Path.Rectangle({ rectangle: rect, insert: false });
    const shapes = [];
    for (const o of list) for (const l of visibleLeaves(o)) for (const p of pathsOf(l)) {
      if (p.segments.length < 2) continue;
      const g = p.clone({ insert: false }); g.transform(p.parent && p.parent !== contentLayer ? p.parent.globalMatrix : new P.Matrix());
      if (!g.bounds.intersects(rect)) continue;
      let part = rect.contains(g.bounds) ? g : g.intersect(clipR, { insert: false, trace: g.closed });
      if (!part || part.isEmpty()) continue;
      part.translate(new P.Point(-rect.left, -rect.top));
      part.data.tool = toolOf(l);
      shapes.push(part);
    }
    if (!shapes.length) continue;
    const sub = [];
    for (const s of shapes) for (const p of (s instanceof P.CompoundPath ? s.children : [s])) {
      if (p.segments.length < 2) continue;
      const T = (pt) => [pt.x, pt.y], segs = [];
      for (const cv of p.curves) segs.push(cv.hasHandles() ? { t: 'C', c1: T(cv.point1.add(cv.handle1)), c2: T(cv.point2.add(cv.handle2)), p: T(cv.point2) } : { t: 'L', p: T(cv.point2) });
      sub.push({ start: T(p.firstSegment.point), segs, closed: p.closed, tool: s.data.tool });
    }
    const res = F.buildFcm([{ subpaths: sub }], { mat: S.mat, pieces: 'separate' });
    files.push({ name: baseName(v.name) + '_r' + (r + 1) + 'c' + (col + 1) + '.fcm', blob: new Blob([res.bytes], { type: 'application/octet-stream' }) });
  }
  if (!files.length) { toast('No tiles had anything to cut.'); return; }
  const where = await saveMany(files);
  if (where) toast('Saved ' + files.length + ' tile' + (files.length === 1 ? '' : 's') + ' to ' + where + '.', 5000);
}
