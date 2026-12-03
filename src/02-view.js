// ===== 02 view: paper setup, mat, grid, rulers, zoom & pan =====
const canvas = $('cv');
P.setup(canvas);
P.settings.hitTolerance = 0;
const view = P.view;
const matLayer = new P.Layer({ name: 'mat' });
const contentLayer = new P.Layer({ name: 'content' });
const uiLayer = new P.Layer({ name: 'ui' });
contentLayer.activate();

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
function resolveColor(name) {
  // light-dark() values resolve through a probe element
  const p = document.body.appendChild(h('span', { style: 'color:var(' + name + ');display:none' }));
  const c = getComputedStyle(p).color; p.remove(); return c;
}
let COL = {};
function readColors() {
  COL = { mat: resolveColor('--mat'), frame: resolveColor('--matframe'), grid: resolveColor('--grid'), grid2: resolveColor('--grid2'), sel: resolveColor('--sel'),
    off: resolveColor('--off'), ink: resolveColor('--ink'), muted: resolveColor('--muted'), panel: resolveColor('--panel'), line: resolveColor('--line'), desk: resolveColor('--desk') };
}
readColors();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.theme === 'system') themeChanged(); });
function themeChanged() { readColors(); drawMat(); drawRulers(); drawUI(); syncTitleBar(); }
function syncTitleBar() { if (!window.bajaHost) return; const el = document.querySelector('.top'); if (!el) return; const cs = getComputedStyle(el); window.bajaHost.setTitleBarColors(cs.backgroundColor, cs.color); }

const px = (n) => n / view.zoom; // screen px -> mm at current zoom

function drawMat() {
  matLayer.removeChildren();
  const m = mat();
  const fx = (m.outerW - m.w) / 2, fy = 12;
  matLayer.addChild(new P.Path.Rectangle({ rectangle: new P.Rectangle(-fx, -fy, m.outerW, m.outerH), radius: 6, fillColor: COL.frame }));
  matLayer.addChild(new P.Path.Rectangle({ rectangle: new P.Rectangle(0, 0, m.w, m.h), fillColor: COL.mat, strokeColor: COL.grid2, strokeWidth: 1, strokeScaling: false }));
  if (S.grid) {
    const vb = view.bounds;
    const x0 = Math.max(0, vb.left), x1 = Math.min(m.w, vb.right), y0 = Math.max(0, vb.top), y1 = Math.min(m.h, vb.bottom);
    if (x1 > x0 && y1 > y0) {
      const minor = pickStep(10), major = pickStep(54);
      const isMaj = (v) => Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const minorP = new P.CompoundPath({ strokeColor: COL.grid, strokeWidth: 0.7, strokeScaling: false });
      const majorP = new P.CompoundPath({ strokeColor: COL.grid2, strokeWidth: 1, strokeScaling: false });
      for (let i = Math.ceil(x0 / minor - 1e-9); i * minor <= x1 + 1e-9; i++) { const x = i * minor; (isMaj(x) ? majorP : minorP).addChild(new P.Path.Line([x, y0], [x, y1])); }
      for (let i = Math.ceil(y0 / minor - 1e-9); i * minor <= y1 + 1e-9; i++) { const y = i * minor; (isMaj(y) ? majorP : minorP).addChild(new P.Path.Line([x0, y], [x1, y])); }
      matLayer.addChildren([minorP, majorP]);
    }
  }
}
function pickStep(minPx) { const st = U().steps; for (const s of st) if (s * view.zoom >= minPx) return s; return st[st.length - 1]; }

const rT = $('rulerTop'), rL = $('rulerLeft');
function sizeRuler(c) { const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d)); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return { g, w: r.width, h: r.height }; }
function drawRulers() {
  const major = pickStep(56), minor = pickStep(8);
  const lab = (v) => trim(v / U().f, 3);
  const top = sizeRuler(rT), left = sizeRuler(rL);
  for (const [R, horiz] of [[top, true], [left, false]]) {
    const g = R.g;
    g.fillStyle = COL.panel; g.fillRect(0, 0, R.w, R.h);
    g.strokeStyle = COL.line; g.beginPath(); if (horiz) { g.moveTo(0, R.h - .5); g.lineTo(R.w, R.h - .5); } else { g.moveTo(R.w - .5, 0); g.lineTo(R.w - .5, R.h); } g.stroke();
    const b = view.bounds, a0 = horiz ? b.left : b.top, a1 = horiz ? b.right : b.bottom;
    g.fillStyle = COL.muted; g.strokeStyle = COL.muted; g.font = '10.5px Archivo, system-ui, sans-serif'; g.lineWidth = 1;
    for (let i = Math.ceil(a0 / minor); i * minor <= a1; i++) {
      const v = i * minor, isM = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const p = horiz ? view.projectToView(new P.Point(v, 0)).x : view.projectToView(new P.Point(0, v)).y;
      const len = isM ? 9 : 4;
      g.beginPath();
      if (horiz) { g.moveTo(Math.round(p) + .5, R.h); g.lineTo(Math.round(p) + .5, R.h - len); } else { g.moveTo(R.w, Math.round(p) + .5); g.lineTo(R.w - len, Math.round(p) + .5); }
      g.stroke();
      if (isM) {
        if (horiz) { g.textAlign = 'left'; g.fillText(lab(v), p + 3, 10); }
        else { g.save(); g.translate(11, p + 3); g.rotate(-Math.PI / 2); g.textAlign = 'right'; g.fillText(lab(v), 0, 0); g.restore(); }
      }
    }
    // cursor marker
    if (cursorMm) {
      const p = horiz ? view.projectToView(cursorMm).x : view.projectToView(cursorMm).y;
      g.strokeStyle = COL.sel; g.beginPath(); if (horiz) { g.moveTo(p, 0); g.lineTo(p, R.h); } else { g.moveTo(0, p); g.lineTo(R.w, p); } g.stroke();
    }
  }
  $('unitCorner').textContent = S.unit;
}
let cursorMm = null;

function fitView() {
  const m = mat(), vs = view.viewSize;
  const z = Math.min((vs.width - 40) / m.outerW, (vs.height - 40) / m.outerH);
  view.zoom = Math.max(0.05, z);
  view.center = new P.Point(m.w / 2, (m.outerH - 24) / 2);
  viewChanged();
}
let baseZoom = 1;
function zoomAt(f, viewPt) {
  const old = view.zoom, nz = Math.min(baseZoom * 40, Math.max(baseZoom * 0.25, old * f));
  if (nz === old) return;
  const pp = viewPt ? view.viewToProject(viewPt) : view.center;
  view.zoom = nz;
  const after = viewPt ? view.viewToProject(viewPt) : view.center;
  view.center = view.center.add(pp.subtract(after));
  viewChanged();
}
function zoomTo(factor) { // 1 = fit
  const m = mat(), vs = view.viewSize;
  baseZoom = Math.min((vs.width - 40) / m.outerW, (vs.height - 40) / m.outerH);
  view.zoom = baseZoom * factor; viewChanged();
}
let vcRaf = 0;
function viewChanged() {
  if (vcRaf) return;
  vcRaf = requestAnimationFrame(() => {
    vcRaf = 0;
    const m = mat(), vs = view.viewSize;
    baseZoom = Math.min((vs.width - 40) / m.outerW, (vs.height - 40) / m.outerH);
    drawMat(); drawRulers(); drawUI();
    $('zPct').textContent = Math.round(view.zoom / baseZoom * 100) + '%';
  });
}
view.onResize = () => { viewChanged(); };
