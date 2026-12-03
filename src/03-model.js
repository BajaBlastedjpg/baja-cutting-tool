// ===== 03 model: objects, styling, selection, history, clipboard =====
const SWATCHES = ['#ff3f93', '#1f6fd6', '#1d8a4a', '#e07b00', '#7a3fd0', '#c8102e', '#00a3a3', '#3b3b3b'];
const DEFAULT_COLOR = SWATCHES[0];

const objects = () => contentLayer.children.slice();
/** the selectable object for a hit item: a child of the entered group, or a top-level object */
function topOf(item) {
  if (!item) return null;
  if (enteredGroup && enteredGroup.parent && item.isDescendant(enteredGroup)) { let it = item; while (it.parent !== enteredGroup) it = it.parent; return it; }
  let it = item; while (it.parent && it.parent !== contentLayer) it = it.parent;
  return it.parent === contentLayer ? it : null;
}
let enteredGroup = null; // when a group is "entered" (double-click), its children become selectable

/** leaf style units: Paths not inside a CompoundPath, and CompoundPaths */
function leaves(item) {
  if (item instanceof P.CompoundPath || item instanceof P.Path) return [item];
  const out = [];
  for (const c of item.children || []) out.push(...leaves(c));
  return out;
}
/** all geometric Paths (incl. compound children) */
function pathsOf(item) {
  if (item instanceof P.Path) return [item];
  if (item instanceof P.CompoundPath) return item.children.filter(c => c instanceof P.Path);
  const out = []; for (const c of item.children || []) out.push(...pathsOf(c)); return out;
}
function rootObj(item) { let it = item; while (it.parent && it.parent !== contentLayer) it = it.parent; return it; }
function toolOf(leaf) { let it = leaf; while (it && it !== contentLayer) { if (it.data && it.data.tool) return it.data.tool; it = it.parent; } return 'cut'; }
function colorOf(leaf) { let it = leaf; while (it && it !== contentLayer) { if (it.data && it.data.color) return it.data.color; it = it.parent; } return DEFAULT_COLOR; }

function styleObj(obj) {
  for (const l of leaves(obj)) {
    const c = new P.Color(colorOf(l)), t = toolOf(l);
    const open = l instanceof P.Path ? !l.closed : l.children.some(p => !p.closed) && l.children.every(p => !p.closed);
    l.strokeColor = c; l.strokeWidth = 1.4; l.strokeScaling = false; l.strokeJoin = 'round';
    l.dashArray = t === 'draw' ? [5, 3] : [];
    let fr = false; for (let it = l; it && it !== contentLayer; it = it.parent) if (it.data && it.data.frame) { fr = true; break; }
    if (t === 'draw' || open || fr) l.fillColor = null;
    else { const f = c.clone(); f.alpha = 0.17; l.fillColor = f; }
    l.fillRule = 'evenodd';
  }
}
function styleAll() { for (const o of objects()) styleObj(o); }

function nameOf(o) {
  if (o.name) return o.name;
  if (o.data && o.data.text) return 'Text: ' + o.data.text.str.split('\n')[0].slice(0, 24);
  if (o instanceof P.Group) return 'Group (' + o.children.length + ')';
  if (o instanceof P.CompoundPath) return 'Compound shape';
  return o.closed ? 'Shape' : 'Line';
}
function addObj(item, name, data) {
  if (name) item.name = name;
  if (data) Object.assign(item.data, data);
  contentLayer.addChild(item);
  styleObj(item);
  return item;
}

// ---------- selection ----------
let sel = [];
function setSel(list) { sel = list.filter(Boolean); selChanged(); }
function isSel(it) { return sel.includes(it); }
function selBounds(list) {
  list = list || sel; let b = null;
  for (const it of list) { const r = it.strokeBounds && it.bounds; if (!r) continue; b = b ? b.unite(r) : r.clone(); }
  return b;
}
function targets() { return sel.length ? sel : objects().filter(o => o.visible && !o.locked); }
function selChanged() {
  sel = sel.filter(it => it.parent); // drop removed
  drawUI(); refreshPanel(); refreshStatus(); refreshOptbar();
}

// ---------- history ----------
let hist = [], fut = [];
function snap() { return { json: contentLayer.exportJSON({ asString: true }), mat: S.mat }; }
function restoreSnap(s) {
  enteredGroup = null;
  contentLayer.removeChildren();
  const tmp = new P.Layer({ insert: false });
  tmp.importJSON(s.json);
  contentLayer.addChildren(tmp.removeChildren());
  if (s.mat !== S.mat) { S.mat = s.mat; drawMat(); }
  styleAll();
  sel = [];
}
let pending = null;
function begin() { if (!pending) pending = snap(); }
function commit(label) {
  const s = pending || null; pending = null;
  if (s) { hist.push(s); if (hist.length > 80) hist.shift(); fut = []; }
  changed();
}
/** run fn as one undoable step */
function step(fn, label) { begin(); try { fn(); } finally { commit(label); } }
function undo() { if (!hist.length) return; fut.push(snap()); restoreSnap(hist.pop()); changed(); setSel([]); toast('Undone'); }
function redo() { if (!fut.length) return; hist.push(snap()); restoreSnap(fut.pop()); changed(); setSel([]); toast('Redone'); }

function closeWelcome() { const w = $('welcome'); if (w && !w.hidden) w.hidden = true; }
const welcomeOpen = () => !$('welcome').hidden;
let saveT = 0;
function changed() {
  sel = sel.filter(it => it.parent);
  if (contentLayer.children.length) closeWelcome(); // shown once at start-up, never brought back
  drawUI(); refreshPanel(); refreshStatus(); refreshOptbar();
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { if (contentLayer.children.length) localStorage.setItem('baja2-last', JSON.stringify(projectData())); } catch (e) {} }, 500);
}

// ---------- clipboard ----------
let clip = null, pasteN = 0;
function copySel() { if (!sel.length) return false; clip = sel.map(it => it.exportJSON({ asString: false })); pasteN = 0; toast('Copied ' + sel.length + ' object' + (sel.length === 1 ? '' : 's')); return true; }
function cutSel() { if (copySel()) step(() => { for (const it of sel) it.remove(); sel = []; }); }
function paste() {
  if (!clip) return;
  pasteN++;
  const made = [];
  step(() => {
    for (const j of clip) {
      const tmp = new P.Group({ insert: false });
      const it = tmp.importJSON(j);
      contentLayer.addChild(it);
      it.translate(new P.Point(6.35 * pasteN, 6.35 * pasteN));
      styleObj(it); made.push(it);
    }
  });
  enteredGroup = null; setSel(made);
}
function duplicate() {
  if (!sel.length) return;
  const made = [];
  step(() => { for (const it of sel) { const c = it.clone(); c.insertAbove(it); c.translate(new P.Point(6.35, 6.35)); styleObj(rootObj(c)); made.push(c); } });
  setSel(made);
}
function deleteSel() {
  if (!sel.length) return;
  step(() => { for (const it of sel) { const par = it.parent; it.remove(); if (par && par !== contentLayer && par.children && !par.children.length && !(par instanceof P.Layer)) par.remove(); } });
  sel = []; selChanged();
}
