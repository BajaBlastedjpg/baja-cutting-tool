// ===== 04 text: fonts, layout, curved text, text on path =====
const fonts = {};
const fontList = [];
function b64ToBuf(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return u.buffer; }
function registerFont(name, buf, builtin) {
  const font = opentype.parse(buf);
  fonts[name] = font;
  let css = null;
  try { css = 'bajaf-' + fontList.length; const ff = new FontFace(css, buf); document.fonts.add(ff); ff.load().catch(() => {}); } catch (e) { css = null; }
  const ex = fontList.find(f => f.name === name);
  if (ex) ex.css = css; else fontList.push({ name, builtin, css });
  return font;
}
for (const f of (window.BAJA_FONTS || [])) { try { registerFont(f.name, b64ToBuf(f.data), true); } catch (e) {} }
if (!S.font) S.font = fontList.length ? fontList[0].name : ''; // a font from this computer stays chosen; new text falls back until it loads

function loadFontFile(file) {
  return file.arrayBuffer().then(buf => {
    const font = opentype.parse(buf);
    const nm = (font.names.fullName && (font.names.fullName.en || Object.values(font.names.fullName)[0])) || file.name.replace(/\.\w+$/, '');
    registerFont(nm, buf, false);
    toast('Loaded font ' + nm);
    return nm;
  }).catch(() => { toast(file.name + ': could not read this font (TTF, OTF or WOFF; not WOFF2)', 5000); return null; });
}

// ---------- fonts installed on this computer (Local Font Access: Chrome / Edge) ----------
const localFonts = [];           // { name, family, style, fd }
let localState = 'idle';         // idle | loading | ready | denied | unsupported
const localSupported = () => typeof window.queryLocalFonts === 'function' && window.isSecureContext;
const localByName = (n) => localFonts.find(f => f.name === n);
async function loadLocalFonts(fromClick) {
  if (!localSupported()) { localState = 'unsupported'; return false; }
  if (localState === 'ready') return true;
  try {
    if (!fromClick && navigator.permissions) {
      const st = await navigator.permissions.query({ name: 'local-fonts' }).catch(() => null);
      if (!st || st.state !== 'granted') return false;
    }
    localState = 'loading';
    const list = await window.queryLocalFonts();
    const seen = new Set();
    localFonts.length = 0;
    for (const fd of list) {
      const nm = fd.fullName || (fd.family + ' ' + fd.style);
      if (seen.has(nm) || fonts[nm]) continue; seen.add(nm);
      localFonts.push({ name: nm, family: fd.family, style: fd.style, fd });
    }
    localFonts.sort((a, b) => a.family.localeCompare(b.family) || styleRank(a.style) - styleRank(b.style) || a.style.localeCompare(b.style));
    localState = 'ready';
    if (localByName(S.font) && !fonts[S.font]) ensureFont(S.font);
    return true;
  } catch (e) { localState = e && e.name === 'NotAllowedError' ? 'denied' : 'idle'; return false; }
}
function styleRank(s) { s = (s || '').toLowerCase(); return s === 'regular' || s === 'normal' ? 0 : s === 'bold' ? 1 : s === 'italic' ? 2 : 3; }
/** pull one font out of a .ttc collection, matching its PostScript name when given */
function sfntFromCollection(buf, wantPs) {
  const dv = new DataView(buf);
  if (dv.getUint32(0) !== 0x74746366) return buf; // not 'ttcf'
  const n = dv.getUint32(8), faces = [];
  for (let i = 0; i < n; i++) faces.push(extractFace(buf, dv.getUint32(12 + 4 * i)));
  if (wantPs) for (const f of faces) { try { const ps = opentype.parse(f).names.postScriptName; if (ps && Object.values(ps).includes(wantPs)) return f; } catch (e) {} }
  return faces[0];
}
function extractFace(buf, off) {
  const dv = new DataView(buf), src = new Uint8Array(buf), num = dv.getUint16(off + 4), tabs = [];
  for (let i = 0; i < num; i++) { const r = off + 12 + 16 * i; tabs.push([dv.getUint32(r), dv.getUint32(r + 4), dv.getUint32(r + 8), dv.getUint32(r + 12)]); }
  let total = 12 + 16 * num; for (const t of tabs) total += (t[3] + 3) & ~3;
  const out = new ArrayBuffer(total), od = new DataView(out), ou = new Uint8Array(out);
  ou.set(src.subarray(off, off + 12), 0);
  let pos = 12 + 16 * num;
  tabs.forEach((t, i) => { const r = 12 + 16 * i; od.setUint32(r, t[0]); od.setUint32(r + 4, t[1]); od.setUint32(r + 8, pos); od.setUint32(r + 12, t[3]); ou.set(src.subarray(t[2], t[2] + t[3]), pos); pos += (t[3] + 3) & ~3; });
  return out;
}
const fontLoads = {};
/** make sure a font is parsed and ready (built-in, loaded file, or installed on this computer) */
function ensureFont(name, quiet) {
  if (fonts[name]) return Promise.resolve(true);
  const lf = localByName(name);
  if (!lf) return Promise.resolve(false);
  if (!fontLoads[name]) fontLoads[name] = (async () => {
    try {
      const buf = sfntFromCollection(await (await lf.fd.blob()).arrayBuffer(), lf.fd.postscriptName);
      fonts[name] = opentype.parse(buf);
      if (!fontList.some(f => f.name === name)) fontList.push({ name, builtin: false, local: true });
      return true;
    } catch (e) { if (!quiet) toast(name + ': this font could not be read (it may be a bitmap or protected font).', 5000); delete fontLoads[name]; return false; }
  })();
  return fontLoads[name];
}

function defaultSpec(str) {
  return { str: str || 'Text', font: fonts[S.font] ? S.font : (fontList.find(f => f.builtin) || fontList[0] || {}).name, size: 25.4, spacing: 0, line: 1.2, align: 'left', bend: 0, path: null, pathOffset: 0, pathSide: 'above' };
}

/** Build glyph CompoundPaths in the text object's local coordinates. */
function buildGlyphs(spec) {
  const font = fonts[spec.font];
  if (!font) throw new Error('Font "' + spec.font + '" is not loaded. Load it with Text › Load font file.');
  const upm = font.unitsPerEm;
  const capRatio = (font.tables.os2 && font.tables.os2.sCapHeight ? font.tables.os2.sCapHeight : upm * 0.7) / upm;
  const fs = spec.size / capRatio;
  const opts = { kerning: true, letterSpacing: (spec.spacing || 0) / 100 };
  const out = [];
  const glyphCP = (glyph, gx, gy) => {
    const d = glyph.getPath(gx, gy, fs).toPathData(4);
    if (!d) return null;
    const cp = new P.CompoundPath({ pathData: d, insert: false });
    return cp.children.length ? cp : null;
  };
  const special = spec.path || spec.bend;
  const lines = special ? [spec.str.replace(/\s*\n\s*/g, ' ')] : spec.str.replace(/\r/g, '').split('\n');
  const widths = lines.map(l => font.getAdvanceWidth(l, fs, opts));
  const maxW = Math.max(0, ...widths);
  lines.forEach((line, li) => {
    const x0 = special ? 0 : spec.align === 'center' ? (maxW - widths[li]) / 2 : spec.align === 'right' ? maxW - widths[li] : 0;
    const y = spec.size + li * spec.line * fs;
    const placed = [];
    font.forEachGlyph(line, x0, y, fs, opts, (glyph, gx, gy) => { placed.push({ glyph, gx, gy, adv: (glyph.advanceWidth || 0) * fs / upm }); });
    if (!special) { for (const g of placed) { const cp = glyphCP(g.glyph, g.gx, g.gy); if (cp) out.push(cp); } return; }
    const W = widths[li];
    let guide = null, L = 0;
    if (spec.path) { guide = new P.CompoundPath({ pathData: spec.path.d, insert: false }); guide = guide.children[0] || null; L = guide ? guide.length : 0; }
    for (const g of placed) {
      const cp = glyphCP(g.glyph, g.gx, g.gy); if (!cp) continue;
      const cx = g.gx + g.adv / 2;
      cp.translate(new P.Point(-cx, -y));
      let pos, ang;
      if (guide) {
        let s = (spec.pathOffset || 0) + cx;
        if (guide.closed) s = ((s % L) + L) % L; else if (s < 0 || s > L) { continue; }
        const pt = guide.getPointAt(s), tan = guide.getTangentAt(s);
        if (!pt || !tan) continue;
        ang = tan.angle;
        pos = spec.pathSide === 'below' ? pt.add(tan.rotate(90).multiply(spec.size)) : pt;
      } else {
        const R = W / (2 * Math.PI * Math.min(100, Math.abs(spec.bend)) / 100), th = (cx - W / 2) / R;
        if (spec.bend > 0) { pos = new P.Point(R * Math.sin(th) + W / 2, y + R - R * Math.cos(th)); ang = th * 180 / Math.PI; }
        else { pos = new P.Point(R * Math.sin(th) + W / 2, y - (R - R * Math.cos(th))); ang = -th * 180 / Math.PI; }
      }
      cp.rotate(ang, new P.Point(0, 0));
      cp.translate(pos);
      out.push(cp);
    }
  });
  return out;
}

function makeText(spec, at) {
  const glyphs = buildGlyphs(spec);
  const g = new P.Group({ applyMatrix: false, insert: false });
  g.addChildren(glyphs);
  g.data.text = spec;
  if (at && glyphs.length) g.translate(at.subtract(g.bounds.topLeft));
  return g;
}
function regenText(g) {
  const glyphs = buildGlyphs(g.data.text);
  g.removeChildren(); g.addChildren(glyphs); styleObj(g);
}
const isText = (o) => !!(o && o.data && o.data.text);
const textScale = (g) => { const m = g.matrix; return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };

function addTextAt(pt, str) {
  const spec = defaultSpec(str);
  let g;
  try { g = makeText(spec, pt); } catch (e) { toast(e.message, 5000); return null; }
  step(() => addObj(g, null));
  setSel([g]);
  return g;
}
function convertToShapes(list) {
  const made = [];
  step(() => {
    for (const g of list) {
      if (!isText(g)) { made.push(g); continue; }
      const m = g.matrix.clone();
      const kids = g.removeChildren();
      for (const k of kids) k.transform(m);
      const ng = new P.Group({ children: kids });
      ng.name = 'Text shapes: ' + g.data.text.str.split('\n')[0].slice(0, 18);
      ng.data.color = g.data.color; ng.data.tool = g.data.tool;
      ng.insertAbove(g); g.remove(); styleObj(ng); made.push(ng);
    }
  });
  setSel(made);
}
function textOnPath() {
  const t = sel.find(isText), guideObj = sel.find(o => !isText(o) && pathsOf(o).length);
  if (!t || !guideObj) { toast('Select one text object and one shape or line, then choose Text on Path.', 4500); return; }
  const gp = pathsOf(guideObj)[0].clone({ insert: false });
  gp.transform(t.matrix.inverted());
  step(() => {
    const sp = t.data.text;
    sp.path = { d: gp.pathData }; sp.bend = 0; sp.pathOffset = sp.pathOffset || 0;
    regenText(t);
  });
  setSel([t]);
  toast('Text placed on the path. The guide shape is still there: hide it, set it to Draw, or delete it.', 5000);
}
function releaseFromPath(list) {
  step(() => { for (const t of list.filter(isText)) { t.data.text.path = null; t.data.text.bend = 0; regenText(t); } });
  selChanged();
}
