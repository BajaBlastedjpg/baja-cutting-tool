// ===== 05 io: import SVG / FCM / projects, export FCM, saving =====
let docName = 'design';
const baseName = (n) => (n || 'design').replace(/\.(svg|fcm|json|cwbaja|png|jpe?g|gif|bmp|webp)$/i, '').replace(/\.baja$/i, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) || 'design';

function subToPathData(sub, tf) {
  let d = '';
  const f = (p) => { const q = tf ? tf(p) : p; return q[0].toFixed(4) + ' ' + q[1].toFixed(4); };
  for (const sp of sub) {
    d += 'M' + f(sp.start);
    for (const g of sp.segs) d += g.t === 'L' ? 'L' + f(g.p) : 'C' + f(g.c1) + ' ' + f(g.c2) + ' ' + f(g.p);
    if (sp.closed) d += 'Z';
  }
  return d;
}

/** where to put freshly imported things: keep their own spot if the mat is empty and they fit, else next to what's there */
function placeNew(item) {
  const m = mat(), b = item.bounds, gap = 6.35;
  const others = objects().filter(o => o !== item && o.visible);
  const fits = b.left >= -0.01 && b.top >= -0.01 && b.right <= m.w + 0.01 && b.bottom <= m.h + 0.01;
  if (!others.length && fits) return;
  let tx = gap, ty = gap;
  if (others.length) {
    const eb = selBounds(others);
    if (eb.right + gap + b.width <= m.w) { tx = eb.right + gap; ty = Math.max(0, eb.top); }
    else if (eb.bottom + gap + b.height <= m.h) { tx = Math.max(0, eb.left); ty = eb.bottom + gap; }
    else { tx = eb.right + gap; ty = Math.max(0, eb.top); }
  }
  item.translate(new P.Point(tx - b.left, ty - b.top));
}

function importSvgText(text, name) {
  let doc;
  try {
    doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.getElementsByTagName('parsererror').length || !doc.documentElement || doc.documentElement.localName !== 'svg') throw 0;
  } catch (e) { toast(name + ': not a valid SVG file.'); return null; }
  const units = F.analyzeUnits(doc.documentElement, text);
  const dpi = units.suggestedDpi;
  const k = units.mmPerUser(dpi), o = units.origin;
  const geo = F.extractGeometry(doc);
  if (!geo.shapes.length) { toast(name + ': no vector shapes found. ' + geo.warnings.join(' ')); return null; }
  const tf = (p) => [(p[0] - o.x) * k, (p[1] - o.y) * k];
  const kids = geo.shapes.map(s => { const cp = new P.CompoundPath({ pathData: subToPathData(s.subpaths, tf), insert: false }); cp.name = s.id && !/^(path|rect|circle|ellipse|polygon|polyline|line)$/.test(s.id) ? s.id : null; return cp; });
  let item = kids.length === 1 ? kids[0] : new P.Group({ children: kids, insert: false });
  item.name = name.replace(/\.svg$/i, '');
  item.data.svg = { app: units.app, absolute: units.absolute, dpi, auto: dpi };
  step(() => { addObj(item); placeNew(item); });
  setSel([item]);
  if (geo.warnings.length) toast(name + ': ' + geo.warnings.join(' '), 6000);
  else if (units.app === 'illustrator' && !units.absolute) toast('Illustrator file: sized at 72 ppi so it matches what you drew.', 4000);
  docName = baseName(name);
  return item;
}
/** rescale an imported SVG when the user says it came from a different-ppi app */
function setSvgDpi(item, dpi) {
  const d = item.data.svg; if (!d || d.absolute || !dpi || dpi === d.dpi) return;
  step(() => { item.scale(d.dpi / dpi, item.bounds.topLeft); d.dpi = dpi; });
  selChanged();
}

function importFcmBytes(buf, name) {
  let f;
  try { f = F.parseFcm(new Uint8Array(buf)); } catch (e) { toast(name + ': ' + e.message); return null; }
  const wasEmpty = !objects().length;
  const kids = [];
  f.pieces.forEach((p, i) => {
    for (const tool of ['cut', 'draw']) {
      const sub = p.subpaths.filter(sp => (sp.tool || 'cut') === tool);
      if (!sub.length) continue;
      const cp = new P.CompoundPath({ pathData: subToPathData(sub), insert: false });
      cp.transform(new P.Matrix(p.M[0], p.M[1], p.M[2], p.M[3], p.M[4], p.M[5]));
      cp.name = 'Piece ' + (i + 1) + (tool === 'draw' ? ' (draw)' : '');
      if (tool === 'draw') cp.data.tool = 'draw';
      kids.push(cp);
    }
  });
  if (!kids.length) { toast(name + ': no cut lines in this file.'); return null; }
  const item = kids.length === 1 ? kids[0] : new P.Group({ children: kids, insert: false });
  item.name = name.replace(/\.fcm$/i, '');
  step(() => {
    if (wasEmpty && f.mat !== S.mat) { S.mat = f.mat; saveSettings(); drawMat(); }
    addObj(item); placeNew(item);
  });
  if (wasEmpty) fitView();
  setSel([item]);
  toast('Opened ' + name + ': ' + f.pieces.length + ' piece' + (f.pieces.length === 1 ? '' : 's') + (f.fileType === 'print-and-cut' ? ' (print-and-cut: cut lines only)' : ''));
  docName = baseName(name);
  return item;
}

// ---------- export geometry ----------
function leafSubpaths(leaf) {
  const tool = toolOf(leaf), out = [];
  for (const p of pathsOf(leaf)) {
    if (!p.visible || p.segments.length < 2) continue;
    const m = p.globalMatrix;
    const T = (pt) => { const q = m.transform(pt); return [q.x, q.y]; };
    const segs = [];
    for (const c of p.curves) {
      if (c.hasHandles()) segs.push({ t: 'C', c1: T(c.point1.add(c.handle1)), c2: T(c.point2.add(c.handle2)), p: T(c.point2) });
      else segs.push({ t: 'L', p: T(c.point2) });
    }
    if (segs.length) out.push({ start: T(p.firstSegment.point), segs, closed: p.closed, tool });
  }
  return out;
}
function visibleLeaves(o) {
  if (!o.visible) return [];
  if (o instanceof P.CompoundPath || o instanceof P.Path) return [o];
  const out = []; for (const c of o.children || []) out.push(...visibleLeaves(c)); return out;
}
function exportShapes(list, mode) {
  const groups = [];
  for (const o of list) {
    if (!o.visible) continue;
    const sub = []; for (const l of visibleLeaves(o)) sub.push(...leafSubpaths(l));
    if (!sub.length) continue;
    if (mode === 'single' && groups.length) groups[0].subpaths.push(...sub); else groups.push({ subpaths: sub });
  }
  return groups;
}
function buildFcmFor(list, mode, matKey) {
  const shapes = exportShapes(list, mode);
  if (!shapes.length) throw new Error('Nothing visible to cut.');
  return F.buildFcm(shapes, { mat: matKey || S.mat, pieces: 'separate' });
}

// ---------- saving ----------
let inFrame = false;
try { inFrame = window.self !== window.top; } catch (e) { inFrame = true; }
async function saveBytes(data, name, desc, accept) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/octet-stream' });
  if (window.bajaHost) { // desktop app: the system's own save dialog
    const ext = Object.values(accept || {}).flat().map(e => e.replace(/^\./, ''));
    return await window.bajaHost.saveFile(name, desc, ext, new Uint8Array(await blob.arrayBuffer()));
  }
  if (window.showSaveFilePicker && !inFrame) {
    try {
      const hdl = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: desc, accept }] });
      const w = await hdl.createWritable(); await w.write(blob); await w.close();
      return hdl.name;
    } catch (e) { if (e && e.name === 'AbortError') return null; }
  }
  const url = URL.createObjectURL(blob);
  const a = $('dl'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
  return name + ' (Downloads)';
}
/** save several files: into a chosen folder when the browser allows, else one download each */
async function saveMany(files) {
  if (window.bajaHost) {
    const list = []; for (const f of files) list.push({ name: f.name, bytes: new Uint8Array(await f.blob.arrayBuffer()) });
    return await window.bajaHost.saveToFolder(list);
  }
  if (window.showDirectoryPicker && !inFrame) {
    try {
      const dir = await window.showDirectoryPicker({ mode: 'readwrite' });
      for (const f of files) { const fh = await dir.getFileHandle(f.name, { create: true }); const w = await fh.createWritable(); await w.write(f.blob); await w.close(); }
      return 'folder ' + dir.name;
    } catch (e) { if (e && e.name === 'AbortError') return null; }
  }
  for (const f of files) { const url = URL.createObjectURL(f.blob); const a = $('dl'); a.href = url; a.download = f.name; a.click(); await new Promise(r => setTimeout(r, 350)); setTimeout(() => URL.revokeObjectURL(url), 8000); }
  return 'Downloads';
}

// ---------- projects ----------
function projectData() {
  return { app: 'baja-fcm-cutting-tool', version: 2, saved: new Date().toISOString(), name: docName, mat: S.mat, content: contentLayer.exportJSON({ asString: false }) };
}
function loadProjectData(data, label) {
  if (!data || data.app !== 'baja-fcm-cutting-tool') { toast((label || 'File') + ': not a Baja Cutting Tool project file.'); return false; }
  begin();
  try {
    enteredGroup = null;
    contentLayer.removeChildren();
    if (data.version >= 2 && data.content) {
      const tmp = new P.Layer({ insert: false }); tmp.importJSON(data.content);
      contentLayer.addChildren(tmp.removeChildren());
    } else if (Array.isArray(data.items)) { // projects from the earlier single-page version
      const groups = new Map();
      for (const r of data.items) {
        const sub = r.sub.map(sp => ({ start: sp.s, closed: !!sp.c, segs: sp.g.map(a => a.length === 2 ? { t: 'L', p: a } : { t: 'C', c1: [a[0], a[1]], c2: [a[2], a[3]], p: [a[4], a[5]] }) }));
        const cp = new P.CompoundPath({ pathData: subToPathData(sub), insert: false });
        cp.transform(new P.Matrix(r.M[0], r.M[1], r.M[2], r.M[3], r.M[4], r.M[5]));
        if (r.group != null) { if (!groups.has(r.group)) { const g = new P.Group(); contentLayer.addChild(g); groups.set(r.group, g); } groups.get(r.group).addChild(cp); }
        else contentLayer.addChild(cp);
      }
    }
    if (data.mat && MATS[data.mat]) { S.mat = data.mat; saveSettings(); }
    docName = baseName(data.name || label);
    styleAll();
  } catch (e) { pending && restoreSnap(pending); pending = null; toast((label || 'File') + ': this project file is damaged.'); return false; }
  commit();
  fitView(); setSel([]);
  const missing = [...new Set(objects().filter(isText).map(t => t.data.text.font))].filter(f => !fonts[f]);
  toast('Opened ' + (label || 'project') + (missing.length ? '. Load ' + missing.join(', ') + ' to edit its text.' : ''), 4000);
  return true;
}
async function saveProject() {
  if (!objects().length) { toast('Nothing to save yet.'); return; }
  const desk = !!window.bajaHost; // the desktop app owns the .baja extension
  const name = baseName(docName) + (desk ? '.baja' : '.baja.json');
  const where = await saveBytes(new Blob([JSON.stringify(projectData())], { type: 'application/json' }), name, 'Baja Cutting Tool project', desk ? { 'application/json': ['.baja'] } : { 'application/json': ['.json'] });
  if (where) toast('Saved project ' + where);
}

function openFiles(files) {
  for (const f of files) {
    const n = f.name.toLowerCase();
    if (n.endsWith('.fcm')) f.arrayBuffer().then(b => { importFcmBytes(b, f.name); });
    else if (n.endsWith('.json') || n.endsWith('.baja') || n.endsWith('.cwbaja')) f.text().then(t => { let d; try { d = JSON.parse(t); } catch (e) { toast(f.name + ': not a project file.'); return; } loadProjectData(d, f.name); });
    else if (/\.(ttf|otf|woff)$/.test(n)) loadFontFile(f).then(() => refreshPanel());
    else if (/\.(png|jpe?g|gif|bmp|webp)$/.test(n)) openTrace(f);
    else f.text().then(t => { importSvgText(t, f.name); });
  }
}
