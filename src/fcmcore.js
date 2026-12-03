/*
 * fcmcore.js: FCM cut-file reader and writer for Baja Cutting Tool.
 * Copyright (c) 2026 Baja.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Written independently for interoperability. The binary layout follows the
 * open-source fcmlib project (MPL-2.0, github.com/justjanne/fcmlib). Header
 * values such as the format version and generator id are kept at the values
 * cutting machines are known to accept. No third-party program code is included.
 * Works in the browser (pass a DOM Document) and in Node (pass an xmldom Document).
 */
(function (root) {
  'use strict';

  // ---------- units ----------
  const UNIT_MM = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, q: 0.25 };

  function parseLen(s) {
    if (s == null) return null;
    const m = String(s).trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/i);
    if (!m) return null;
    return { v: parseFloat(m[1]), u: m[2].toLowerCase() };
  }

  function parseViewBox(s) {
    if (!s) return null;
    const n = String(s).trim().split(/[\s,]+/).map(Number);
    if (n.length !== 4 || n.some(isNaN) || n[2] <= 0 || n[3] <= 0) return null;
    return { x: n[0], y: n[1], w: n[2], h: n[3] };
  }

  /** Work out how SVG user units map to millimetres. */
  function analyzeUnits(svg, sourceText) {
    const text = sourceText || '';
    const vb = parseViewBox(svg.getAttribute('viewBox'));
    const W = parseLen(svg.getAttribute('width'));
    const H = parseLen(svg.getAttribute('height'));
    let app = 'unknown';
    if (/Adobe Illustrator/i.test(text)) app = 'illustrator';
    else if (/inkscape/i.test(text)) app = 'inkscape';
    else if (/Affinity/i.test(text)) app = 'affinity';
    else if (/CorelDRAW/i.test(text)) app = 'corel';
    else if (/figma/i.test(text)) app = 'figma';
    else if (/Canva/i.test(text)) app = 'canva';

    const absW = W && UNIT_MM[W.u] ? W : null;
    const absH = H && UNIT_MM[H.u] ? H : null;
    const info = {
      app,
      viewBox: vb,
      widthAttr: svg.getAttribute('width'),
      heightAttr: svg.getAttribute('height'),
      absolute: false,
      suggestedDpi: app === 'illustrator' ? 72 : 96,
      origin: vb ? { x: vb.x, y: vb.y } : { x: 0, y: 0 },
      // returns mm per user unit for a given dpi
      mmPerUser: null,
      artboardUser: vb ? { w: vb.w, h: vb.h } : (W && H ? { w: W.v, h: H.v } : null),
    };

    if (absW || absH) {
      info.absolute = true;
      let k;
      if (vb) {
        const kx = absW ? (absW.v * UNIT_MM[absW.u]) / vb.w : null;
        const ky = absH ? (absH.v * UNIT_MM[absH.u]) / vb.h : null;
        k = kx != null && ky != null ? Math.min(kx, ky) : (kx != null ? kx : ky);
      } else {
        k = 25.4 / 96; // no viewBox: user units are CSS px
        info.artboardUser = {
          w: absW ? (absW.v * UNIT_MM[absW.u]) / k : 0,
          h: absH ? (absH.v * UNIT_MM[absH.u]) / k : 0,
        };
      }
      info.mmPerUser = () => k;
    } else {
      // px or unitless: physical size depends on the authoring app's DPI
      let pxPerUser = 1;
      if (vb && W && (W.u === 'px' || W.u === '')) pxPerUser = W.v / vb.w;
      else if (vb && H && (H.u === 'px' || H.u === '')) pxPerUser = H.v / vb.h;
      info.mmPerUser = (dpi) => (25.4 / dpi) * pxPerUser;
    }
    return info;
  }

  // ---------- 2D affine ----------
  // [a,b,c,d,e,f]: x' = a x + c y + e, y' = b x + d y + f
  const I = [1, 0, 0, 1, 0, 0];
  function mul(A, B) {
    return [
      A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
      A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
      A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
    ];
  }
  function apply(M, p) { return [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]]; }

  function parseTransform(s) {
    let M = I.slice();
    if (!s) return M;
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
    let m;
    while ((m = re.exec(s))) {
      const a = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
      let T = I;
      switch (m[1]) {
        case 'matrix': if (a.length === 6) T = a; break;
        case 'translate': T = [1, 0, 0, 1, a[0] || 0, a[1] || 0]; break;
        case 'scale': T = [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0]; break;
        case 'rotate': {
          const r = (a[0] || 0) * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
          T = [c, sn, -sn, c, 0, 0];
          if (a.length >= 3) T = mul(mul([1, 0, 0, 1, a[1], a[2]], T), [1, 0, 0, 1, -a[1], -a[2]]);
          break;
        }
        case 'skewX': T = [1, 0, Math.tan(a[0] * Math.PI / 180), 1, 0, 0]; break;
        case 'skewY': T = [1, Math.tan(a[0] * Math.PI / 180), 0, 1, 0, 0]; break;
      }
      M = mul(M, T);
    }
    return M;
  }

  // ---------- path data ----------
  // Subpath: { start:[x,y], segs:[{t:'L',p}|{t:'C',c1,c2,p}], closed }
  function parsePathData(d) {
    const out = [];
    if (!d) return out;
    let i = 0;
    const n = d.length;
    const ws = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
    const num = () => {
      ws();
      const m = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(d.slice(i, i + 40));
      if (!m) return null;
      i += m[0].length;
      return parseFloat(m[0]);
    };
    const flag = () => { ws(); const c = d[i]; if (c === '0' || c === '1') { i++; return c === '1'; } return null; };
    const isCmd = () => { ws(); return i < n && /[MmLlHhVvCcSsQqTtAaZz]/.test(d[i]); };

    let cur = [0, 0], startPt = [0, 0], sp = null, cmd = null;
    let lastC2 = null, lastQ = null, prev = null;
    const begin = (p) => { sp = { start: p.slice(), segs: [], closed: false }; out.push(sp); startPt = p.slice(); };
    const L = (p) => { if (!sp) begin(cur); sp.segs.push({ t: 'L', p }); };
    const C = (c1, c2, p) => { if (!sp) begin(cur); sp.segs.push({ t: 'C', c1, c2, p }); };

    while (i < n) {
      ws();
      if (i >= n) break;
      if (isCmd()) { cmd = d[i++]; }
      else if (cmd == null) break;
      const rel = cmd === cmd.toLowerCase();
      const C_ = cmd.toUpperCase();
      if (C_ === 'Z') {
        if (sp) {
          const last = sp.segs.length ? sp.segs[sp.segs.length - 1].p : sp.start;
          if (Math.abs(last[0] - startPt[0]) > 1e-9 || Math.abs(last[1] - startPt[1]) > 1e-9) L(startPt.slice());
          sp.closed = true;
        }
        cur = startPt.slice(); sp = null; prev = 'Z';
        continue;
      }
      const bx = rel ? cur[0] : 0, by = rel ? cur[1] : 0;
      let ok = true;
      switch (C_) {
        case 'M': {
          const x = num(), y = num(); if (x == null || y == null) { ok = false; break; }
          cur = [bx + x, by + y]; begin(cur);
          cmd = rel ? 'l' : 'L'; // implicit lineto after moveto
          break;
        }
        case 'L': { const x = num(), y = num(); if (x == null || y == null) { ok = false; break; } cur = [bx + x, by + y]; L(cur.slice()); break; }
        case 'H': { const x = num(); if (x == null) { ok = false; break; } cur = [rel ? cur[0] + x : x, cur[1]]; L(cur.slice()); break; }
        case 'V': { const y = num(); if (y == null) { ok = false; break; } cur = [cur[0], rel ? cur[1] + y : y]; L(cur.slice()); break; }
        case 'C': {
          const a = [num(), num(), num(), num(), num(), num()]; if (a.some(v => v == null)) { ok = false; break; }
          const c1 = [bx + a[0], by + a[1]], c2 = [bx + a[2], by + a[3]], p = [bx + a[4], by + a[5]];
          C(c1, c2, p); lastC2 = c2; cur = p; break;
        }
        case 'S': {
          const a = [num(), num(), num(), num()]; if (a.some(v => v == null)) { ok = false; break; }
          const c1 = (prev === 'C' || prev === 'S') && lastC2 ? [2 * cur[0] - lastC2[0], 2 * cur[1] - lastC2[1]] : cur.slice();
          const c2 = [bx + a[0], by + a[1]], p = [bx + a[2], by + a[3]];
          C(c1, c2, p); lastC2 = c2; cur = p; break;
        }
        case 'Q': {
          const a = [num(), num(), num(), num()]; if (a.some(v => v == null)) { ok = false; break; }
          const q = [bx + a[0], by + a[1]], p = [bx + a[2], by + a[3]];
          C(lerp(cur, q, 2 / 3), lerp(p, q, 2 / 3), p); lastQ = q; cur = p; break;
        }
        case 'T': {
          const a = [num(), num()]; if (a.some(v => v == null)) { ok = false; break; }
          const q = (prev === 'Q' || prev === 'T') && lastQ ? [2 * cur[0] - lastQ[0], 2 * cur[1] - lastQ[1]] : cur.slice();
          const p = [bx + a[0], by + a[1]];
          C(lerp(cur, q, 2 / 3), lerp(p, q, 2 / 3), p); lastQ = q; cur = p; break;
        }
        case 'A': {
          const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag(), x = num(), y = num();
          if ([rx, ry, rot, fa, fs, x, y].some(v => v == null)) { ok = false; break; }
          const p = [bx + x, by + y];
          for (const s of arcToCubics(cur, p, rx, ry, rot, fa, fs)) {
            if (s.t === 'L') L(s.p); else C(s.c1, s.c2, s.p);
          }
          cur = p; break;
        }
        default: ok = false;
      }
      if (!ok) break;
      prev = C_ === 'M' ? 'M' : C_;
      if (C_ !== 'C' && C_ !== 'S') lastC2 = null;
      if (C_ !== 'Q' && C_ !== 'T') lastQ = null;
    }
    return out.filter(s => s.segs.length > 0);
  }

  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  function arcToCubics(p0, p1, rx, ry, phiDeg, fa, fs) {
    if (p0[0] === p1[0] && p0[1] === p1[1]) return [];
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (rx === 0 || ry === 0) return [{ t: 'L', p: p1 }];
    const phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
    const x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
    let lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const rx2 = rx * rx, ry2 = ry * ry;
    let num = rx2 * ry2 - rx2 * y1 * y1 - ry2 * x1 * x1;
    const den = rx2 * y1 * y1 + ry2 * x1 * x1;
    let co = Math.sqrt(Math.max(0, num / den));
    if (fa === fs) co = -co;
    const cxp = co * (rx * y1 / ry), cyp = co * (-ry * x1 / rx);
    const cx = cp * cxp - sp * cyp + (p0[0] + p1[0]) / 2;
    const cy = sp * cxp + cp * cyp + (p0[1] + p1[1]) / 2;
    const ang = (ux, uy, vx, vy) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const th1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry);
    let dth = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
    if (!fs && dth > 0) dth -= 2 * Math.PI;
    if (fs && dth < 0) dth += 2 * Math.PI;
    const nseg = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9));
    const d = dth / nseg, k = (4 / 3) * Math.tan(d / 4);
    const pt = (t) => {
      const x = rx * Math.cos(t), y = ry * Math.sin(t);
      return [cp * x - sp * y + cx, sp * x + cp * y + cy];
    };
    const der = (t) => {
      const x = -rx * Math.sin(t), y = ry * Math.cos(t);
      return [cp * x - sp * y, sp * x + cp * y];
    };
    const segs = [];
    let t = th1;
    for (let s = 0; s < nseg; s++) {
      const t2 = t + d;
      const a = pt(t), b = pt(t2), da = der(t), db = der(t2);
      segs.push({
        t: 'C',
        c1: [a[0] + k * da[0], a[1] + k * da[1]],
        c2: [b[0] - k * db[0], b[1] - k * db[1]],
        p: s === nseg - 1 ? p1.slice() : b,
      });
      t = t2;
    }
    return segs;
  }

  // ---------- shapes -> path data ----------
  function numAttr(el, name, def) {
    const v = el.getAttribute(name);
    if (v == null || v === '') return def;
    const l = parseLen(v);
    if (!l) return def;
    if (UNIT_MM[l.u]) return (l.v * UNIT_MM[l.u]) / (25.4 / 96); // absolute length inside content -> CSS px
    return l.v;
  }

  function shapeToPathD(el) {
    const tag = localName(el);
    const f = (k, d = 0) => numAttr(el, k, d);
    switch (tag) {
      case 'path': return el.getAttribute('d') || '';
      case 'rect': {
        const x = f('x'), y = f('y'), w = f('width'), h = f('height');
        if (w <= 0 || h <= 0) return '';
        let rx = el.getAttribute('rx') != null ? f('rx') : null;
        let ry = el.getAttribute('ry') != null ? f('ry') : null;
        if (rx == null && ry != null) rx = ry;
        if (ry == null && rx != null) ry = rx;
        rx = Math.min(Math.max(rx || 0, 0), w / 2); ry = Math.min(Math.max(ry || 0, 0), h / 2);
        if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
        return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}` +
          `A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}` +
          `V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
      }
      case 'circle': case 'ellipse': {
        const cx = f('cx'), cy = f('cy');
        const rx = tag === 'circle' ? f('r') : f('rx'), ry = tag === 'circle' ? f('r') : f('ry');
        if (rx <= 0 || ry <= 0) return '';
        return `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}` +
          `A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z`;
      }
      case 'line': return `M${f('x1')} ${f('y1')}L${f('x2')} ${f('y2')}`;
      case 'polyline': case 'polygon': {
        const pts = (el.getAttribute('points') || '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
        if (pts.length < 4) return '';
        let d = `M${pts[0]} ${pts[1]}`;
        for (let k = 2; k + 1 < pts.length; k += 2) d += `L${pts[k]} ${pts[k + 1]}`;
        return tag === 'polygon' ? d + 'Z' : d;
      }
    }
    return '';
  }

  function localName(el) { return (el.localName || el.nodeName || '').replace(/^.*:/, ''); }

  // ---------- DOM walk ----------
  const SKIP = new Set(['defs', 'symbol', 'clipPath', 'mask', 'pattern', 'marker', 'metadata', 'title', 'desc',
    'style', 'script', 'linearGradient', 'radialGradient', 'filter', 'foreignObject', 'namedview']);
  const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

  function styleProp(el, prop) {
    const st = el.getAttribute('style');
    if (st) {
      const m = new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)').exec(st);
      if (m) return m[1].trim();
    }
    return el.getAttribute(prop);
  }

  function findById(doc, id) {
    if (doc.getElementById) { const e = doc.getElementById(id); if (e) return e; }
    const all = doc.getElementsByTagName('*');
    for (let k = 0; k < all.length; k++) if (all[k].getAttribute('id') === id) return all[k];
    return null;
  }

  /**
   * Extract all cuttable geometry, in SVG root user units.
   * Returns { shapes:[{ id, subpaths }], warnings:[] }
   */
  function extractGeometry(doc) {
    const svg = doc.documentElement;
    const shapes = [], warnings = new Set();
    let textCount = 0, imageCount = 0;

    function walk(el, M, depth) {
      if (depth > 64) return;
      const tag = localName(el);
      if (SKIP.has(tag)) return;
      if (styleProp(el, 'display') === 'none' || styleProp(el, 'visibility') === 'hidden') return;
      let T = M;
      const tr = el.getAttribute && el.getAttribute('transform');
      if (tr) T = mul(M, parseTransform(tr));

      if (tag === 'text') { textCount++; return; }
      if (tag === 'image') { imageCount++; return; }

      if (tag === 'use') {
        const href = el.getAttribute('href') || el.getAttribute('xlink:href') ||
          (el.getAttributeNS && el.getAttributeNS('http://www.w3.org/1999/xlink', 'href'));
        if (!href || href[0] !== '#') return;
        const ref = findById(doc, href.slice(1));
        if (!ref) return;
        let U = mul(T, [1, 0, 0, 1, numAttr(el, 'x', 0), numAttr(el, 'y', 0)]);
        if (localName(ref) === 'symbol') {
          const vb = parseViewBox(ref.getAttribute('viewBox'));
          const w = numAttr(el, 'width', 0), h = numAttr(el, 'height', 0);
          if (vb && w && h) U = mul(U, [Math.min(w / vb.w, h / vb.h), 0, 0, Math.min(w / vb.w, h / vb.h), 0, 0]);
          if (vb) U = mul(U, [1, 0, 0, 1, -vb.x, -vb.y]);
          for (const c of children(ref)) walk(c, U, depth + 1);
        } else {
          walk(ref, U, depth + 1);
        }
        return;
      }

      if (tag === 'svg' && el !== svg) {
        // nested viewport: honour x/y and viewBox scale
        let U = mul(T, [1, 0, 0, 1, numAttr(el, 'x', 0), numAttr(el, 'y', 0)]);
        const vb = parseViewBox(el.getAttribute('viewBox'));
        const w = numAttr(el, 'width', 0), h = numAttr(el, 'height', 0);
        if (vb && w && h) { const s = Math.min(w / vb.w, h / vb.h); U = mul(U, [s, 0, 0, s, -vb.x * s, -vb.y * s]); }
        for (const c of children(el)) walk(c, U, depth + 1);
        return;
      }

      if (SHAPES.has(tag)) {
        const d = shapeToPathD(el);
        const sub = parsePathData(d).map(sp => ({
          start: apply(T, sp.start),
          closed: sp.closed,
          segs: sp.segs.map(s => s.t === 'L' ? { t: 'L', p: apply(T, s.p) } :
            { t: 'C', c1: apply(T, s.c1), c2: apply(T, s.c2), p: apply(T, s.p) }),
        }));
        if (sub.length) shapes.push({ id: el.getAttribute('id') || tag, tag, subpaths: sub });
        return;
      }
      for (const c of children(el)) walk(c, T, depth + 1);
    }

    walk(svg, I.slice(), 0);
    if (textCount) warnings.add(`${textCount} text element(s) skipped — convert text to outlines/paths before exporting.`);
    if (imageCount) warnings.add(`${imageCount} embedded image(s) skipped — only vector shapes can be cut.`);
    return { shapes, warnings: [...warnings] };
  }

  function children(el) {
    const out = [];
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) out.push(c);
    return out;
  }

  // ---------- geometry helpers ----------
  function mapGeometry(shapes, fn) {
    return shapes.map(s => ({
      ...s,
      subpaths: s.subpaths.map(sp => ({
        start: fn(sp.start), closed: sp.closed,
        segs: sp.segs.map(g => g.t === 'L' ? { t: 'L', p: fn(g.p) } : { t: 'C', c1: fn(g.c1), c2: fn(g.c2), p: fn(g.p) }),
      })),
    }));
  }

  function bezPt(p0, c1, c2, p, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p[1],
    ];
  }

  /** Flatten to polylines (for bbox, preview, thumbnails). */
  function flatten(sp, steps = 16) {
    const pts = [sp.start];
    let cur = sp.start;
    for (const g of sp.segs) {
      if (g.t === 'L') pts.push(g.p);
      else for (let k = 1; k <= steps; k++) pts.push(bezPt(cur, g.c1, g.c2, g.p, k / steps));
      cur = g.p;
    }
    return pts;
  }

  function bbox(shapes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of shapes) for (const sp of s.subpaths) for (const p of flatten(sp)) {
      if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1];
      if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1];
    }
    if (!isFinite(x0)) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // ---------- mats ----------
  const MATS = {
    '12x12': { id: 0, cutW: 29667, cutH: 29880, thumb: { w: 88, h: 88, bw: 3, bh: 3, s: 0.275, ox: 3, oy: 4 } },
    '12x24': { id: 1, cutW: 29667, cutH: 60360, thumb: { w: 78, h: 128, bw: 3, bh: 4, s: 0.195, ox: 14, oy: 5 } },
  };

  // ---------- binary writer ----------
  class W {
    constructor() { this.a = []; }
    u8(v) { this.a.push(v & 0xff); }
    u16(v) { this.u8(v); this.u8(v >> 8); }
    u32(v) { v = v >>> 0; this.u8(v); this.u8(v >>> 8); this.u8(v >>> 16); this.u8(v >>> 24); }
    i32(v) { this.u32(v | 0); }
    f32(v) { const b = new DataView(new ArrayBuffer(4)); b.setFloat32(0, v, true); for (let k = 0; k < 4; k++) this.u8(b.getUint8(k)); }
    bytes(arr) { for (const b of arr) this.u8(b); }
    ascii(s) { for (const ch of s) this.u8(ch.charCodeAt(0)); }
    get length() { return this.a.length; }
    out() { return Uint8Array.from(this.a); }
  }

  // ---------- thumbnail (1-bit BMP of the whole mat, as the format expects) ----------
  function makeThumbnail(shapesMm, mat) {
    const t = mat.thumb;
    const px = new Uint8Array(t.w * t.h); // 1 = ink
    const plot = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < t.w && y < t.h) px[y * t.w + x] = 1; };
    const line = (a, b) => {
      const ax = t.ox + a[0] * t.s, ay = t.oy + a[1] * t.s, bx = t.ox + b[0] * t.s, by = t.oy + b[1] * t.s;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2));
      for (let k = 0; k <= n; k++) plot(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
    };
    for (const s of shapesMm) for (const sp of s.subpaths) {
      const pts = flatten(sp, 8);
      for (let k = 1; k < pts.length; k++) line(pts[k - 1], pts[k]);
    }
    const rowBytes = Math.ceil(t.w / 32) * 4;
    const dataSize = rowBytes * t.h;
    const w = new W();
    w.ascii('BM'); w.u32(62 + dataSize); w.u32(0); w.u32(62);
    w.u32(40); w.i32(t.w); w.i32(t.h); w.u16(1); w.u16(1); w.u32(0); w.u32(0);
    w.u32(7559); w.u32(7559); w.u32(2); w.u32(2);
    w.bytes([0, 0, 0, 0xff, 0xff, 0xff, 0xff, 0xff]); // palette: 0 = black ink, 1 = white (as the app writes it)
    for (let row = t.h - 1; row >= 0; row--) { // bottom-up
      const bytes = new Uint8Array(rowBytes); // padding stays 0
      for (let x = 0; x < t.w; x++) if (!px[row * t.w + x]) bytes[x >> 3] |= (0x80 >> (x & 7));
      w.bytes(bytes);
    }
    return w.out();
  }

  // ---------- FCM encoding ----------
  const TOOL = { OPEN: 0x1, CUT: 0x2, DRAW: 0x1004 }; // draw = TOOL_DRAW | TOOL_DRAW_ONLY, as the app writes

  function encodePath(sp, cx, cy, tool) {
    const P = (p) => [Math.round(p[0] * 100 - cx), Math.round(p[1] * 100 - cy)];
    // group consecutive segments of the same kind into outlines
    const outlines = [];
    let last = P(sp.start);
    for (const g of sp.segs) {
      let seg;
      if (g.t === 'L') {
        const e = P(g.p);
        if (e[0] === last[0] && e[1] === last[1]) continue; // drop zero-length
        seg = { t: 'L', e };
        last = e;
      } else {
        seg = { t: 'C', c1: P(g.c1), c2: P(g.c2), e: P(g.p) };
        last = seg.e;
      }
      const cur = outlines[outlines.length - 1];
      if (cur && cur.t === seg.t) cur.segs.push(seg); else outlines.push({ t: seg.t, segs: [seg] });
    }
    if (!outlines.length) return null;
    const w = new W();
    let flags = tool;
    if (!sp.closed) flags |= TOOL.OPEN;
    w.u32(4); w.u32(flags);
    w.u32(outlines.length); w.u32(0); w.u32(0x3f000000);
    const s = P(sp.start); w.i32(s[0]); w.i32(s[1]);
    for (const o of outlines) {
      w.u32(o.t === 'L' ? 0 : 1); w.u32(o.segs.length);
      for (const sg of o.segs) {
        if (sg.t === 'L') { w.i32(sg.e[0]); w.i32(sg.e[1]); }
        else { w.i32(sg.c1[0]); w.i32(sg.c1[1]); w.i32(sg.c2[0]); w.i32(sg.c2[1]); w.i32(sg.e[0]); w.i32(sg.e[1]); }
      }
    }
    return w.out();
  }

  function encodePiece(shapes, tool) {
    const bb = bbox(shapes);
    const cx = (bb.x + bb.w / 2) * 100, cy = (bb.y + bb.h / 2) * 100; // 0.01 mm
    const paths = [];
    for (const s of shapes) for (const sp of s.subpaths) { const t = sp.tool === 'draw' ? TOOL.DRAW : sp.tool === 'cut' ? TOOL.CUT : tool; const p = encodePath(sp, cx, cy, t); if (p) paths.push(p); }
    const w = new W();
    w.u32(0); w.u32(0);
    w.u32(Math.round(bb.w * 100)); w.u32(Math.round(bb.h * 100));
    w.u32(1); w.f32(1); w.f32(0); w.f32(0); w.f32(1); w.f32(cx); w.f32(cy);
    w.u32(0); w.u32(0);          // expansion / reduction limit
    w.u32(0x4);                  // PROHIBITION_OF_SEAM_ALLOWANCE_SETTING (what the app writes)
    w.u32(4); w.u32(0);          // empty label
    w.u32(paths.length);
    for (const p of paths) { w.u32(p.length); w.bytes(p); }
    return { bytes: w.out(), paths: paths.length };
  }

  /**
   * Build an FCM file.
   * shapesMm: geometry already in millimetres, mat coordinates (origin = top-left of cut area)
   * opts: { mat:'12x12'|'12x24', tool:'cut'|'draw', pieces:'single'|'separate' }
   */
  function buildFcm(shapesMm, opts = {}) {
    const mat = MATS[opts.mat || '12x12'];
    const tool = opts.tool === 'draw' ? TOOL.DRAW : TOOL.CUT;
    const groups = opts.pieces === 'separate' ? shapesMm.map(s => [s]) : [shapesMm];
    const pieces = groups.filter(g => bbox(g)).map(g => encodePiece(g, tool));
    if (!pieces.length) throw new Error('Nothing to cut — no vector shapes found.');

    const thumb = makeThumbnail(shapesMm, mat);
    const w = new W();
    w.ascii('#FCM'); w.ascii('0100'); w.u32(400000002);
    const v = new W();
    v.bytes([0, 0, 0, 0, 0, 0, 0, 0]);                         // short name (8 bytes)
    for (let k = 0; k < 3; k++) { v.u8(1); v.u16(0x20); }       // long name / author / copyright = " "
    v.u8(mat.thumb.bw); v.u8(mat.thumb.bh);
    v.u32(thumb.length); v.bytes(thumb);
    v.ascii('1APP'); v.u32(206);
    w.u32(v.length); w.bytes(v.out());
    // cut data
    w.u32(0x10); w.u32(mat.id); w.u32(mat.cutW); w.u32(mat.cutH); w.u32(2000);
    // piece table
    w.u32(pieces.length);
    let off = 0;
    for (const p of pieces) { w.u32(off); off += p.bytes.length; }
    w.u32(off);
    w.u32(pieces.length);
    pieces.forEach((_, k) => w.u16(k));
    for (const p of pieces) w.bytes(p.bytes);
    return { bytes: w.out(), pieceCount: pieces.length, pathCount: pieces.reduce((a, p) => a + p.paths, 0) };
  }

  /**
   * High-level: parse an SVG document and lay it out in mm on the mat.
   * opts: { dpi, scale (1 = 100%), place:'artboard'|'topleft'|'center', margin (mm), mat }
   */
  function prepare(doc, sourceText, opts = {}) {
    const svg = doc.documentElement;
    if (!svg || localName(svg) !== 'svg') throw new Error('Not an SVG file.');
    const units = analyzeUnits(svg, sourceText);
    const dpi = opts.dpi || units.suggestedDpi;
    const k = units.mmPerUser(dpi) * (opts.scale || 1);
    const geo = extractGeometry(doc);
    const o = units.origin;
    let shapes = mapGeometry(geo.shapes, p => [(p[0] - o.x) * k, (p[1] - o.y) * k]);
    const bb = bbox(shapes);
    const mat = MATS[opts.mat || '12x12'];
    const matW = mat.cutW / 100, matH = mat.cutH / 100;
    const warnings = geo.warnings.slice();
    if (bb) {
      const place = opts.place || 'artboard';
      const m = opts.margin != null ? opts.margin : 10;
      let dx = 0, dy = 0;
      if (place === 'topleft') { dx = m - bb.x; dy = m - bb.y; }
      else if (place === 'center') { dx = (matW - bb.w) / 2 - bb.x; dy = (matH - bb.h) / 2 - bb.y; }
      if (dx || dy) shapes = mapGeometry(shapes, p => [p[0] + dx, p[1] + dy]);
      const b2 = bbox(shapes);
      if (b2.w > matW + 0.01 || b2.h > matH + 0.01) warnings.push(`Design is ${b2.w.toFixed(1)} × ${b2.h.toFixed(1)} mm — bigger than the ${opts.mat || '12x12'} mat's cut area (${matW} × ${matH} mm).`);
      else if (b2.x < -0.01 || b2.y < -0.01 || b2.x + b2.w > matW + 0.01 || b2.y + b2.h > matH + 0.01) warnings.push('Part of the design sits off the mat — try "Top-left of mat" or "Center on mat" placement.');
    }
    return {
      units, dpi, mmPerUser: k, shapes, bbox: bbox(shapes),
      artboardMm: units.artboardUser ? { w: units.artboardUser.w * k, h: units.artboardUser.h * k } : null,
      warnings, mat: { w: matW, h: matH },
    };
  }


  // ---------- FCM reading ----------
  /**
   * Parse an FCM/VCM file. Returns pieces in millimetres: each piece has subpaths relative to its own
   * origin and an affine M (x' = a x + c y + e, y' = b x + d y + f, translation in mm) placing it on the mat.
   */
  function parseFcm(input) {
    const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let o = 0;
    const need = (n) => { if (o + n > buf.length) throw new Error('File is truncated or not an FCM file.'); };
    const u8 = () => { need(1); return buf[o++]; };
    const u16 = () => { need(2); const v = dv.getUint16(o, true); o += 2; return v; };
    const u32 = () => { need(4); const v = dv.getUint32(o, true); o += 4; return v; };
    const i32 = () => { need(4); const v = dv.getInt32(o, true); o += 4; return v; };
    const f32 = () => { need(4); const v = dv.getFloat32(o, true); o += 4; return v; };
    const tag = (n) => { need(n); let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(buf[o++]); return s; };
    const variant = tag(4);
    if (variant !== '#FCM' && variant !== '#VCM') throw new Error('Not a ScanNCut FCM file.');
    const version = tag(4);
    const contentId = u32();
    const varLen = u32();
    const varStart = o;
    // names from the variable header (best effort)
    let shortName = '';
    try { for (let k = 0; k < 8 && buf[o + k]; k++) shortName += String.fromCharCode(buf[o + k]); } catch (e) {}
    o = varStart + varLen;
    const fileType = u32();
    if (fileType !== 0x10 && fileType !== 0x38) throw new Error('Unknown FCM file type ' + fileType + '.');
    const matId = u32(), cutW = u32(), cutH = u32(), seam = u32();
    if (fileType === 0x38) { u32(); const n = u32(); need(n * 8); o += n * 8; }
    const nOff = u32();
    const offsets = []; for (let k = 0; k < nOff; k++) offsets.push(u32());
    const total = u32();
    const nIds = u32(); for (let k = 0; k < nIds; k++) u16();
    const base = o;
    need(total);
    const pieces = [];
    for (const off of offsets) {
      o = base + off;
      o += 8;
      const width = u32(), height = u32();
      let M = [1, 0, 0, 1, 0, 0];
      if (u32()) { const t = [f32(), f32(), f32(), f32(), f32(), f32()]; M = [t[0], t[1], t[2], t[3], t[4] / 100, t[5] / 100]; }
      u32(); u32(); u32();                  // expansion, reduction, restriction flags
      const labLen = u32(); need(labLen); o += labLen;
      const nPaths = u32();
      const subpaths = []; let draw = 0, cut = 0;
      for (let p = 0; p < nPaths; p++) {
        const pLen = u32(), pEnd = o + pLen;
        const tLen = u32(); const tStart = o; const flags = tLen >= 4 ? u32() : 0; o = tStart + tLen;
        const nOut = u32(), nStones = u32(); u32();
        if (flags & 0x4) draw++; else cut++;
        if (nOut > 0) {
          const P = () => { const x = i32(), y = i32(); return [x / 100, y / 100]; };
          const start = P(), segs = [];
          for (let q = 0; q < nOut; q++) {
            const kind = u32(), cnt = u32();
            for (let r = 0; r < cnt; r++) {
              if (kind === 0) segs.push({ t: 'L', p: P() });
              else if (kind === 1) { const c1 = P(), c2 = P(), e = P(); segs.push({ t: 'C', c1, c2, p: e }); }
              else throw new Error('Unexpected outline type in FCM.');
            }
          }
          const last = segs.length ? segs[segs.length - 1].p : start;
          const closed = !(flags & 0x1) && Math.abs(last[0] - start[0]) < 0.011 && Math.abs(last[1] - start[1]) < 0.011;
          if (segs.length) subpaths.push({ start, segs, closed: closed || !(flags & 0x1), tool: (flags & 0x4) ? 'draw' : 'cut' });
        }
        o = pEnd;
      }
      pieces.push({ width: width / 100, height: height / 100, M, subpaths, draw, cut });
    }
    const mat = matId === 1 || cutH > 40000 ? '12x24' : '12x12';
    return { variant, version, contentId, shortName, fileType: fileType === 0x38 ? 'print-and-cut' : 'cut', matId, mat, cutW: cutW / 100, cutH: cutH / 100, seam, pieces };
  }

  const api = { parseFcm, analyzeUnits, parsePathData, parseTransform, extractGeometry, prepare, buildFcm, bbox, flatten, MATS, makeThumbnail };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FCMCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
