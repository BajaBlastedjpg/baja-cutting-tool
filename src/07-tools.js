// ===== 07 tools: pointer input, selection overlay, drawing tools, point editing =====
let tool = 'select';
let shapeKind = 'rect', polySides = 6, starPoints = 5, starInner = 45, rectRadius = 0, freeSmooth = 2.5;
let nodeTarget = null, nodeSel = []; // point-edit state: a Path and selected segment indices
let pen = null; // pen tool in progress: { path }
let marquee = null, liveShape = null, freePath = null;
let rotLabel = null;

const HS = () => px(8); // handle size in mm
function handlePoints(b) {
  return { nw: b.topLeft, n: b.topCenter, ne: b.topRight, e: b.rightCenter, se: b.bottomRight, s: b.bottomCenter, sw: b.bottomLeft, w: b.leftCenter, rot: b.topCenter.subtract(new P.Point(0, px(26))) };
}

function drawUI() {
  if (!uiLayer) return;
  uiLayer.removeChildren();
  uiLayer.activate();
  const strokeSel = { strokeColor: COL.sel, strokeWidth: 1.2, strokeScaling: false };
  // checks: tiny details
  const ck = objects().length ? checks() : { off: [], tiny: [] };
  for (const t of ck.tiny) new P.Path.Circle({ center: t.r.center, radius: Math.max(px(8), Math.max(t.r.width, t.r.height) / 2 + px(4)), strokeColor: COL.off, strokeWidth: 1.6, strokeScaling: false, dashArray: [3, 2] });
  for (const o of ck.off) new P.Path.Rectangle({ rectangle: o.bounds, strokeColor: COL.off, strokeWidth: 1.4, strokeScaling: false, dashArray: [6, 3] });
  // tile preview
  if (tilePreview) {
    const { b, c } = tilePreview, m = mat();
    for (let r = 0; r < c.rows; r++) for (let col = 0; col < c.cols; col++) new P.Path.Rectangle({ rectangle: new P.Rectangle(b.left + col * c.sx, b.top + r * c.sy, m.w, m.h), strokeColor: COL.off, strokeWidth: 1.6, strokeScaling: false, dashArray: [8, 4] });
  }
  if (enteredGroup && enteredGroup.parent) new P.Path.Rectangle({ rectangle: enteredGroup.bounds.expand(px(10)), strokeColor: COL.sel, strokeWidth: 1, strokeScaling: false, dashArray: [2, 3], opacity: 0.7 });
  if (tool === 'node' && nodeTarget && nodeTarget.parent) drawNodes();
  else if (sel.length && tool !== 'node') {
    for (const it of sel) if (sel.length > 1) new P.Path.Rectangle({ rectangle: it.bounds, ...strokeSel, strokeWidth: 0.8, opacity: 0.6 });
    const b = selBounds();
    if (b) {
      const grouped = sel.length === 1 && sel[0] instanceof P.Group && !isText(sel[0]);
      new P.Path.Rectangle({ rectangle: b, ...strokeSel, dashArray: grouped ? [9, 3] : [5, 4] });
      if (!sel.some(it => it.locked)) {
        const hp = handlePoints(b), s = HS();
        new P.Path.Line({ from: b.topCenter, to: hp.rot, ...strokeSel });
        new P.Path.Circle({ center: hp.rot, radius: s * 0.6, fillColor: COL.panel, strokeColor: COL.sel, strokeWidth: 2, strokeScaling: false });
        for (const k of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
          if ((k === 'n' || k === 's') && b.width * view.zoom < 30) continue;
          if ((k === 'e' || k === 'w') && b.height * view.zoom < 30) continue;
          new P.Path.Rectangle({ rectangle: new P.Rectangle(hp[k].subtract(s / 2), new P.Size(s, s)), fillColor: COL.panel, strokeColor: COL.sel, strokeWidth: 1.6, strokeScaling: false });
        }
      }
      const label = rotLabel != null ? trim(rotLabel, 1) + '°' : fmtPair(b.width, b.height);
      new P.PointText({ point: b.bottomLeft.add(new P.Point(0, px(16))), content: label, fillColor: COL.sel, fontSize: px(12), fontFamily: 'Archivo, system-ui, sans-serif', fontWeight: 600 });
    }
  }
  if (marquee) new P.Path.Rectangle({ from: marquee.a, to: marquee.b, strokeColor: COL.sel, strokeWidth: 1, strokeScaling: false, dashArray: [4, 3], fillColor: new P.Color(0.12, 0.37, 0.84, 0.08) });
  if (pen && pen.path) {
    for (const sgm of pen.path.segments) new P.Path.Rectangle({ rectangle: new P.Rectangle(sgm.point.subtract(px(3.5)), new P.Size(px(7), px(7))), fillColor: COL.panel, strokeColor: COL.sel, strokeWidth: 1.4, strokeScaling: false });
    if (pen.hover && pen.path.segments.length) new P.Path.Line({ from: pen.path.lastSegment.point, to: pen.hover, strokeColor: COL.sel, strokeWidth: 1, strokeScaling: false, dashArray: [3, 3] });
  }
  contentLayer.activate();
}

function drawNodes() {
  const p = nodeTarget, m = p.parent && p.parent !== contentLayer ? p.parent.globalMatrix : new P.Matrix();
  const T = (pt) => m.transform(pt);
  const outline = p.clone(); outline.transform(m); outline.strokeColor = COL.sel; outline.strokeWidth = 1.2; outline.strokeScaling = false; outline.fillColor = null; outline.dashArray = []; uiLayer.addChild(outline);
  const s = px(7);
  p.segments.forEach((sg, i) => {
    const on = nodeSel.includes(i), pt = T(sg.point);
    if (on) for (const hd of [sg.handleIn, sg.handleOut]) {
      if (hd.isZero()) continue; const hp = T(sg.point.add(hd));
      new P.Path.Line({ from: pt, to: hp, strokeColor: COL.sel, strokeWidth: 1, strokeScaling: false });
      new P.Path.Circle({ center: hp, radius: px(4), fillColor: COL.panel, strokeColor: COL.sel, strokeWidth: 1.4, strokeScaling: false });
    }
    new P.Path.Rectangle({ rectangle: new P.Rectangle(pt.subtract(s / 2), new P.Size(s, s)), fillColor: on ? COL.sel : COL.panel, strokeColor: COL.sel, strokeWidth: 1.4, strokeScaling: false });
  });
}

// ---------- hit testing ----------
function hitObject(pt) {
  const res = contentLayer.hitTest(pt, { fill: true, stroke: true, segments: false, tolerance: 6 / view.zoom,
    match: (hr) => { const t = topOf(hr.item); return t && t.visible && !t.locked && !(rootObj(hr.item).locked) && rootObj(hr.item).visible; } });
  return res ? topOf(res.item) : null;
}
function hitHandle(pt) {
  if (!sel.length || sel.some(it => it.locked)) return null;
  const b = selBounds(); if (!b) return null;
  const hp = handlePoints(b), tol = px(9);
  for (const k in hp) {
    if ((k === 'n' || k === 's') && b.width * view.zoom < 30) continue;
    if ((k === 'e' || k === 'w') && b.height * view.zoom < 30) continue;
    if (hp[k].getDistance(pt) <= tol) return k;
  }
  return null;
}

// ---------- pointer plumbing ----------
const ptrs = new Map();
let drag = null, pinch = null, spaceHeld = false;
const vpt = (e) => { const r = canvas.getBoundingClientRect(); return new P.Point(e.clientX - r.left, e.clientY - r.top); };
const ppt = (e) => view.viewToProject(vpt(e));
const snapPt = (p) => S.snap ? new P.Point(Math.round(p.x / S.gridStep) * S.gridStep, Math.round(p.y / S.gridStep) * S.gridStep) : p;

canvas.addEventListener('pointerdown', (e) => {
  if (dlgOpen) return;
  canvas.focus({ preventScroll: true });
  ptrs.set(e.pointerId, vpt(e));
  canvas.setPointerCapture(e.pointerId);
  closeMenus();
  if (ptrs.size === 2) {
    if (drag && drag.snap) { restoreSnap(drag.snap); changed(); }
    drag = null; marquee = null; liveShape && liveShape.remove(); liveShape = null; freePath && freePath.remove(); freePath = null;
    const [a, b] = [...ptrs.values()];
    pinch = { d: a.getDistance(b) || 1, mid: a.add(b).divide(2), zoom: view.zoom, center: view.center };
    return;
  }
  if (ptrs.size > 2) return;
  if (e.button === 1 || e.button === 2 && false || (e.button === 0 && (spaceHeld || tool === 'hand'))) {
    e.preventDefault(); drag = { kind: 'pan', start: vpt(e), center: view.center }; canvas.style.cursor = 'grabbing'; return;
  }
  if (e.button !== 0) return;
  const p = ppt(e);
  if (tool === 'select') selectDown(e, p);
  else if (tool === 'node') nodeDown(e, p);
  else if (tool === 'pen') penDown(e, p);
  else if (tool === 'free') { freePath = new P.Path({ segments: [p], strokeColor: COL.sel, strokeWidth: 1.6, strokeScaling: false }); uiLayer.addChild(freePath); drag = { kind: 'free' }; }
  else if (tool === 'shape') { drag = { kind: 'shape', start: snapPt(p) }; }
  else if (tool === 'text') { const t = addTextAt(snapPt(p), 'Text'); setToolMode('select'); if (t) setTimeout(() => { const ta = $('pText'); if (ta) { ta.focus(); ta.select(); } }, 50); }
});

canvas.addEventListener('pointermove', (e) => {
  const v = vpt(e), p = view.viewToProject(v);
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, v);
  cursorMm = p; refreshStatus(p); drawRulers();
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = a.getDistance(b) || 1, mid = a.add(b).divide(2);
    view.zoom = Math.min(baseZoom * 40, Math.max(baseZoom * 0.25, pinch.zoom * d / pinch.d));
    // keep the project point under the original midpoint under the current midpoint
    view.center = pinch.center; const ref = view.viewToProject(pinch.mid); const now = view.viewToProject(mid);
    view.center = view.center.add(ref.subtract(now));
    viewChanged(); return;
  }
  if (tool === 'pen' && pen) { pen.hover = p; if (drag && drag.kind === 'pen') { const sg = pen.path.lastSegment; const hd = p.subtract(sg.point); sg.handleOut = hd; sg.handleIn = hd.multiply(-1); } drawUI(); }
  if (!drag) { hoverCursor(p); return; }
  if (drag.kind === 'pan') { const d = v.subtract(drag.start); view.center = drag.center.subtract(d.divide(view.zoom)); viewChanged(); return; }
  if (drag.kind === 'free') { freePath.add(p); return; }
  if (drag.kind === 'shape') { if (liveShape) liveShape.remove(); liveShape = makeShape(drag.start, snapPt(p), e.shiftKey); if (liveShape) { uiLayer.addChild(liveShape); liveShape.strokeColor = COL.sel; liveShape.strokeWidth = 1.4; liveShape.strokeScaling = false; liveShape.dashArray = [4, 3]; } return; }
  if (drag.kind === 'marquee') { marquee.b = p; const r = new P.Rectangle(marquee.a, marquee.b); const pool = enteredGroup ? enteredGroup.children : objects(); const hit = pool.filter(o => o.visible && !o.locked && o.bounds.intersects(r)); sel = drag.add ? [...new Set([...drag.base, ...hit])] : hit; drawUI(); refreshStatus(); return; }
  if (drag.kind === 'nodes' || drag.kind === 'handle') { nodeMove(p, e); return; }
  const d = p.subtract(drag.start);
  if (!drag.moved && d.length * view.zoom < 3) return;
  if (!drag.moved) { drag.moved = true; begin(); }
  if (drag.kind === 'move') {
    let dd = d;
    if (S.snap) { const tl = drag.b0.topLeft.add(d); const s = snapPt(tl); dd = s.subtract(drag.b0.topLeft); }
    if (e.shiftKey) dd = Math.abs(dd.x) > Math.abs(dd.y) ? new P.Point(dd.x, 0) : new P.Point(0, dd.y);
    const step = dd.subtract(drag.last); drag.last = dd;
    for (const it of drag.list) it.translate(step);
  } else if (drag.kind === 'scale') {
    // Photoshop-style modifiers, read live so they can be pressed or released mid-drag:
    //   Alt    = transform from the centre
    //   Shift  = corners: unlock proportions (they keep proportions by default)
    //   Ctrl   = side handle: skew along that edge (Ctrl+Shift snaps the angle to 15°)
    const k = drag.handle, b = drag.b0, corner = k.length === 2;
    const pivot = e.altKey ? b.center : drag.anchor;
    const hp = handlePoints(b)[k];
    let M;
    if ((e.ctrlKey || e.metaKey) && !corner) {
      const horiz = k === 'n' || k === 's';           // top/bottom handles slide the edge sideways
      const arm = horiz ? hp.y - pivot.y : hp.x - pivot.x; // distance from the fixed line to the dragged edge
      let shear = (horiz ? p.x - drag.start.x : p.y - drag.start.y) / (arm || 1e-6);
      let deg = Math.atan(shear) * 180 / Math.PI;
      if (e.shiftKey) { deg = Math.round(deg / 15) * 15; shear = Math.tan(deg * Math.PI / 180); }
      deg = Math.max(-80, Math.min(80, deg)); shear = Math.tan(deg * Math.PI / 180);
      M = horiz ? new P.Matrix(1, 0, shear, 1, -shear * pivot.y, 0) : new P.Matrix(1, shear, 0, 1, 0, -shear * pivot.x);
      rotLabel = deg * (horiz ? -1 : 1) * (arm < 0 ? -1 : 1);
    } else {
      let sx = 1, sy = 1;
      const fx0 = hp.x - pivot.x, fy0 = hp.y - pivot.y; // where the grabbed handle started, relative to the pivot
      if (k.includes('e') || k.includes('w')) sx = (p.x - pivot.x) / (fx0 || 1e-6);
      if (k.includes('n') || k.includes('s')) sy = (p.y - pivot.y) / (fy0 || 1e-6);
      if (corner && !e.shiftKey) { const f = Math.max(Math.abs(sx), Math.abs(sy)) * Math.sign(sx * sy || 1); sx = sy = Math.abs(f) < 0.01 ? 0.01 : f; }
      if (!corner) { if (k === 'n' || k === 's') sx = 1; else sy = 1; }
      if (Math.abs(sx) < 0.005) sx = 0.005 * Math.sign(sx || 1); if (Math.abs(sy) < 0.005) sy = 0.005 * Math.sign(sy || 1);
      M = new P.Matrix().translate(pivot).scale(sx, sy).translate(pivot.negate());
      rotLabel = null;
    }
    // apply only the change since the last move, so switching modifiers mid-drag stays exact
    const delta = M.clone().append(drag.lastM.inverted());
    drag.lastM = M;
    for (const it of drag.list) it.transform(delta);
  } else if (drag.kind === 'rotate') {
    const c = drag.center;
    let ang = p.subtract(c).angle - drag.start.subtract(c).angle;
    if (e.shiftKey) ang = Math.round(ang / 15) * 15;
    ang = ((ang + 540) % 360) - 180;
    for (const it of drag.list) it.rotate(ang - drag.last, c);
    drag.last = ang; rotLabel = ang;
  }
  drawUI(); refreshStatus();
});

function endPointer(e) {
  ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) pinch = null; return; }
  if (!drag) return;
  const d = drag; drag = null; canvas.style.cursor = '';
  if (d.kind === 'pan') return;
  if (d.kind === 'pen') { return; }
  if (d.kind === 'free') { finishFree(); return; }
  if (d.kind === 'shape') {
    const end = ppt(e);
    if (liveShape) liveShape.remove(); liveShape = null;
    let shp = makeShape(d.start, snapPt(end), e.shiftKey);
    if (!shp || shp.bounds.width * view.zoom < 4 && shp.bounds.height * view.zoom < 4) { shp && shp.remove(); const s = 25.4; shp = makeShape(d.start, d.start.add(new P.Point(s, shapeKind === 'line' ? 0 : s)), false); }
    step(() => addObj(shp, shapeName()));
    setSel([shp]); return;
  }
  if (d.kind === 'marquee') { if (!marquee || marquee.a.getDistance(marquee.b) * view.zoom < 3) { if (!d.add) { sel = []; if (enteredGroup) enteredGroup = null; } } marquee = null; selChanged(); return; }
  if (d.kind === 'nodes' || d.kind === 'handle') { if (d.moved) commit(); drawUI(); return; }
  if (d.kind === 'move' && !d.moved && d.clickOnly) { sel = [d.clickOnly]; }
  if (d.moved) commit();
  rotLabel = null;
  selChanged();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); const p = ppt(e); const o = hitObject(p); if (o && !isSel(o)) setSel([o]); openContextMenu(e.clientX, e.clientY); });
canvas.addEventListener('dblclick', (e) => {
  const p = ppt(e);
  if (tool === 'pen') { finishPen(false); return; }
  if (tool === 'node') { nodeDbl(p); return; }
  const o = hitObject(p);
  if (!o) { if (enteredGroup) { enteredGroup = null; setSel([]); } return; }
  if (isText(o)) { setSel([o]); setTab('props'); setTimeout(() => { const ta = $('pText'); if (ta) { ta.focus(); ta.select(); } }, 30); return; }
  if (o instanceof P.Group) { enteredGroup = o; const inner = hitObject(p); setSel(inner && inner !== o ? [inner] : []); toast('Editing inside the group. Click outside it or press Esc to leave.'); return; }
  if (o instanceof P.Path || o instanceof P.CompoundPath) { setToolMode('node'); nodeStart(o, p); }
});
canvas.addEventListener('pointerleave', () => { cursorMm = null; drawRulers(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0022)), vpt(e));
  else { view.center = view.center.add(new P.Point(e.shiftKey ? e.deltaY : e.deltaX, e.shiftKey ? 0 : e.deltaY).divide(view.zoom)); viewChanged(); }
}, { passive: false });

function hoverCursor(p) {
  if (spaceHeld || tool === 'hand') { canvas.style.cursor = 'grab'; return; }
  if (tool === 'select') {
    const hd = hitHandle(p);
    if (hd) { canvas.style.cursor = hd === 'rot' ? 'crosshair' : ({ nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' })[hd]; return; }
    canvas.style.cursor = hitObject(p) ? 'move' : 'default'; return;
  }
  canvas.style.cursor = tool === 'text' ? 'text' : tool === 'node' ? 'default' : 'crosshair';
}

// ---------- select tool ----------
function selectDown(e, p) {
  const hd = hitHandle(p);
  if (hd) {
    const b = selBounds();
    if (hd === 'rot') { drag = { kind: 'rotate', start: p, center: b.center, list: sel.slice(), last: 0 }; return; }
    const opp = { nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e' }[hd];
    drag = { kind: 'scale', handle: hd, start: p, b0: b, anchor: handlePoints(b)[opp], list: sel.slice(), lastM: new P.Matrix() };
    return;
  }
  const o = hitObject(p);
  if (enteredGroup && o && !o.isDescendant(enteredGroup)) enteredGroup = null;
  if (o) {
    let clickOnly = null;
    if (e.shiftKey || e.ctrlKey || e.metaKey) { if (isSel(o)) { setSel(sel.filter(x => x !== o)); return; } sel = [...sel, o]; }
    else if (!isSel(o)) sel = [o];
    else if (sel.length > 1) clickOnly = o;
    drag = { kind: 'move', start: p, list: sel.slice(), last: new P.Point(0, 0), b0: selBounds(), clickOnly };
    selChanged(); return;
  }
  if (enteredGroup && !enteredGroup.bounds.contains(p)) enteredGroup = null;
  drag = { kind: 'marquee', add: e.shiftKey, base: sel.slice() };
  marquee = { a: p, b: p };
}

// ---------- shapes ----------
function shapeName() { return { rect: 'Rectangle', ellipse: 'Ellipse', polygon: 'Polygon', star: 'Star', triangle: 'Triangle', heart: 'Heart', arrow: 'Arrow', line: 'Line' }[shapeKind]; }
function makeShape(a, b, constrain) {
  let r = new P.Rectangle(a, b);
  if (shapeKind === 'line') { let to = b; if (constrain) { const d = b.subtract(a); const ang = Math.round(d.angle / 45) * 45; to = a.add(new P.Point({ angle: ang, length: d.length })); } return new P.Path.Line({ from: a, to, insert: false }); }
  if (constrain) { const s = Math.max(r.width, r.height); r = new P.Rectangle(a, a.add(new P.Point(Math.sign(b.x - a.x || 1) * s, Math.sign(b.y - a.y || 1) * s))); }
  if (r.width < 1e-3 || r.height < 1e-3) return null;
  let s;
  switch (shapeKind) {
    case 'rect': s = new P.Path.Rectangle({ rectangle: r, radius: Math.min(rectRadius, r.width / 2, r.height / 2), insert: false }); break;
    case 'ellipse': s = new P.Path.Ellipse({ rectangle: r, insert: false }); break;
    case 'polygon': s = new P.Path.RegularPolygon({ center: [0, 0], sides: Math.max(3, polySides | 0), radius: 50, insert: false }); break;
    case 'triangle': s = new P.Path({ segments: [[50, 0], [100, 100], [0, 100]], closed: true, insert: false }); break;
    case 'star': s = new P.Path.Star({ center: [0, 0], points: Math.max(3, starPoints | 0), radius1: 50, radius2: 50 * Math.min(95, Math.max(10, starInner)) / 100, insert: false }); break;
    case 'heart': s = new P.Path({ pathData: 'M50 92C30 76 4 58 4 32 4 16 16 4 30 4 40 4 47 10 50 18 53 10 60 4 70 4 84 4 96 16 96 32 96 58 70 76 50 92Z', insert: false }); break;
    case 'arrow': s = new P.Path({ segments: [[0, 35], [60, 35], [60, 10], [100, 50], [60, 90], [60, 65], [0, 65]], closed: true, insert: false }); break;
  }
  if (shapeKind !== 'rect' && shapeKind !== 'ellipse') s.bounds = r;
  return s;
}

// ---------- freehand ----------
function finishFree() {
  if (!freePath) return;
  const fp = freePath; freePath = null; fp.remove();
  if (fp.segments.length < 3 || fp.length * view.zoom < 6) return;
  const path = new P.Path({ segments: fp.segments.map(s => s.point), insert: false });
  if (path.firstSegment.point.getDistance(path.lastSegment.point) * view.zoom < 12) { path.lastSegment.remove(); path.closed = true; }
  path.simplify(freeSmooth);
  step(() => addObj(path, 'Freehand'));
  setSel([path]);
}

// ---------- pen ----------
function penDown(e, p) {
  p = snapPt(p);
  if (!pen) { pen = { path: new P.Path({ insert: false }) }; }
  const path = pen.path;
  if (path.segments.length > 2 && path.firstSegment.point.getDistance(p) * view.zoom < 10) { finishPen(true); return; }
  path.add(p);
  drag = { kind: 'pen' };
  drawUI();
}
function finishPen(close) {
  if (!pen) return;
  const path = pen.path; pen = null;
  // a double-click adds a duplicate last point; drop it
  while (path.segments.length > 1 && path.lastSegment.point.getDistance(path.segments[path.segments.length - 2].point) * view.zoom < 2) path.lastSegment.remove();
  if (path.segments.length >= 2) { if (close) path.closed = true; step(() => addObj(path, close ? 'Pen shape' : 'Pen line')); setSel([path]); }
  drawUI();
}

// ---------- point editing ----------
function nodeStart(item, p) {
  let path = item;
  if (item instanceof P.CompoundPath || item instanceof P.Group) {
    const hits = contentLayer.hitTest(p, { fill: true, stroke: true, tolerance: 6 / view.zoom, match: (hr) => hr.item instanceof P.Path && hr.item.isDescendant(item) || hr.item === item });
    const cand = pathsOf(item);
    path = hits && hits.item instanceof P.Path ? hits.item : (hits && hits.item instanceof P.CompoundPath ? hits.item.children[0] : cand[0]);
    if (hits && hits.item instanceof P.CompoundPath) { let best = null, bd = Infinity; for (const c of hits.item.children) { const d = c.getNearestPoint(p).getDistance(p); if (d < bd) { bd = d; best = c; } } path = best || path; }
  }
  if (rootObj(item) && isText(rootObj(item))) { toast('Convert text to shapes first (Path › Convert to Shapes) to edit its points.', 4500); return; }
  nodeTarget = path || null; nodeSel = [];
  setSel([topOf(item) || item]);
}
function nodeLocal(p) { const m = nodeTarget.parent && nodeTarget.parent !== contentLayer ? nodeTarget.parent.globalMatrix : null; return m ? m.inverseTransform(p) : p; }
function nodeDown(e, p) {
  if (nodeTarget && nodeTarget.parent) {
    const lp = nodeLocal(p), tol = 8 / view.zoom;
    for (const i of nodeSel) { const sg = nodeTarget.segments[i]; if (!sg) continue;
      for (const k of ['handleIn', 'handleOut']) if (!sg[k].isZero() && sg.point.add(sg[k]).getDistance(lp) < tol) { drag = { kind: 'handle', seg: i, which: k, alt: e.altKey }; return; } }
    const idx = nodeTarget.segments.findIndex(sg => sg.point.getDistance(lp) < tol);
    if (idx >= 0) {
      if (e.shiftKey) nodeSel = nodeSel.includes(idx) ? nodeSel.filter(x => x !== idx) : [...nodeSel, idx];
      else if (!nodeSel.includes(idx)) nodeSel = [idx];
      drag = { kind: 'nodes', start: lp, last: lp };
      drawUI(); refreshOptbar(); return;
    }
  }
  const o = hitObject(p);
  if (o) { nodeStart(o, p); drawUI(); refreshOptbar(); return; }
  nodeTarget = null; nodeSel = []; setSel([]); refreshOptbar();
}
function nodeMove(p, e) {
  const lp = nodeLocal(p);
  if (!drag.moved) { drag.moved = true; begin(); }
  if (drag.kind === 'nodes') {
    const d = lp.subtract(drag.last); drag.last = lp;
    for (const i of nodeSel) nodeTarget.segments[i].point = nodeTarget.segments[i].point.add(d);
  } else {
    const sg = nodeTarget.segments[drag.seg]; const v = lp.subtract(sg.point);
    sg[drag.which] = v;
    if (!e.altKey && !drag.alt) { const other = drag.which === 'handleIn' ? 'handleOut' : 'handleIn'; if (!sg[other].isZero()) sg[other] = v.normalize(-sg[other].length); }
  }
  styleObj(rootObj(nodeTarget)); drawUI();
}
function nodeDbl(p) {
  if (!nodeTarget) return;
  const lp = nodeLocal(p);
  const loc = nodeTarget.getNearestLocation(lp);
  if (loc && loc.point.getDistance(lp) * view.zoom < 10) {
    const isOnPoint = nodeTarget.segments.some(sg => sg.point.getDistance(lp) * view.zoom < 8);
    if (isOnPoint) return;
    step(() => { const sg = nodeTarget.divideAt(loc); nodeSel = sg ? [sg.index] : []; });
    drawUI(); refreshOptbar();
  }
}
function nodeAction(kind) {
  if (!nodeTarget) { toast('Pick a shape with the point tool first.'); return; }
  const segs = nodeSel.map(i => nodeTarget.segments[i]).filter(Boolean);
  step(() => {
    if (kind === 'add') {
      const targetsC = segs.length ? segs.map(s => s.curve).filter(Boolean) : nodeTarget.curves.slice();
      for (const c of targetsC.reverse()) c.divideAtTime(0.5);
      nodeSel = [];
    } else if (kind === 'delete') {
      for (const s of segs.sort((a, b) => b.index - a.index)) if (nodeTarget.segments.length > 2) s.remove();
      nodeSel = [];
    } else if (kind === 'curve') { for (const s of segs) s.smooth({ type: 'catmull-rom' }); if (!segs.length) nodeTarget.smooth({ type: 'catmull-rom' }); }
    else if (kind === 'straight') { for (const s of segs.length ? segs : nodeTarget.segments) { s.handleIn = null; s.handleOut = null; } }
    else if (kind === 'symmetric') { for (const s of segs) { const a = s.handleOut.isZero() ? s.handleIn.multiply(-1) : s.handleOut; const len = (s.handleIn.length + s.handleOut.length) / 2 || a.length; s.handleOut = a.normalize(len); s.handleIn = a.normalize(-len); } }
    else if (kind === 'open') {
      if (!nodeTarget.closed) return;
      const i = segs.length ? segs[0].index : 0;
      nodeTarget.closed = false;
      // rotate the segment list so the path starts and ends at the chosen point
      const s = nodeTarget.removeSegments(0, i); nodeTarget.addSegments(s);
      const f = nodeTarget.firstSegment; nodeTarget.add(new P.Segment(f.point.clone(), f.handleIn.clone(), null)); f.handleIn = null;
      nodeSel = [];
    } else if (kind === 'close') { if (!nodeTarget.closed) { if (nodeTarget.firstSegment.point.getDistance(nodeTarget.lastSegment.point) < 0.05) nodeTarget.lastSegment.remove(); nodeTarget.closed = true; } }
    styleObj(rootObj(nodeTarget));
  });
  drawUI(); refreshOptbar(); refreshPanel();
}
