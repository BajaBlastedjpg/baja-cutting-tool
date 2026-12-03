// ===== 01 util: units, dom helpers, toast, dialogs =====
const $ = (id) => document.getElementById(id);
const F = window.FCMCore;
const P = paper;
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UNITS = {
  mm: { f: 1, dp: 1, nudge: 1, big: 10, steps: [0.5, 1, 2, 5, 10, 20, 50, 100, 200] },
  cm: { f: 10, dp: 2, nudge: 1, big: 10, steps: [1, 2, 5, 10, 20, 50, 100, 200] },
  in: { f: 25.4, dp: 3, nudge: 25.4 / 16, big: 6.35, steps: [25.4 / 32, 25.4 / 16, 25.4 / 8, 6.35, 12.7, 25.4, 50.8, 127, 254] },
  ft: { f: 304.8, dp: 3, nudge: 25.4 / 16, big: 6.35, steps: [6.35, 12.7, 25.4, 76.2, 152.4, 304.8] },
};
const UNIT_ORDER = ['mm', 'cm', 'in', 'ft'];
const trim = (n, dp) => String(+(+n).toFixed(dp));

const S = { // app settings (persisted)
  theme: 'dark', unit: 'in', mat: '12x12', pieces: 'object', grid: true, snap: false, gridStep: 6.35, tiny: 3.175, font: 'Montserrat Bold',
};
try { Object.assign(S, JSON.parse(localStorage.getItem('baja2-settings') || '{}')); } catch (e) {}
if (!UNITS[S.unit]) S.unit = 'in';
function applyTheme() { document.documentElement.dataset.theme = S.theme === 'system' ? '' : S.theme; if (S.theme === 'system') delete document.documentElement.dataset.theme; }
applyTheme();
const APP = { name: 'Baja Cutting Tool', publisher: 'Baja', version: (window.bajaHost && window.bajaHost.version) || '1.0.0' };
function saveSettings() { try { localStorage.setItem('baja2-settings', JSON.stringify(S)); } catch (e) {} }

const U = () => UNITS[S.unit];
const toU = (mm) => mm / U().f;
const fromU = (v) => v * U().f;
const fmt = (mm, dp) => trim(toU(mm), dp == null ? U().dp - (S.unit === 'in' ? 1 : 0) : dp);
const fmtPair = (w, h) => fmt(w) + ' × ' + fmt(h) + ' ' + S.unit;
const altPair = (w, h) => { const u = S.unit === 'mm' || S.unit === 'cm' ? 'in' : 'mm'; const f = UNITS[u].f; return trim(w / f, 2) + ' × ' + trim(h / f, 2) + ' ' + u; };

const MATS = { '12x12': { w: 296.67, h: 298.8, outerW: 304.8, outerH: 330.2 }, '12x24': { w: 296.67, h: 603.6, outerW: 304.8, outerH: 635 } };
const mat = () => MATS[S.mat] || MATS['12x12'];

let toastTimer = null;
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hide');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hide'), ms || 3200);
}

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const icon = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.innerHTML = '<use href="#' + id + '"/>'; return s; };

/**
 * Small modal dialog. fields: [{id,label,type:'number'|'select'|'check'|'text'|'note',value,options:[[v,l]],unit,min,max,step}]
 * Returns a promise of values or null.
 */
let dlgOpen = false;
function dialog(title, fields, opts = {}) {
  return new Promise((resolve) => {
    dlgOpen = true;
    const body = h('div', { class: 'db' });
    const inputs = {};
    for (const f of fields) {
      if (f.type === 'note') { body.append(h('p', {}, f.text)); continue; }
      if (f.type === 'node') { body.append(f.node); continue; }
      let inp;
      if (f.type === 'select') { inp = h('select', { id: 'd_' + f.id }); for (const [v, l] of f.options) inp.append(h('option', { value: v, selected: String(v) === String(f.value) }, l)); }
      else if (f.type === 'check') { inp = h('input', { type: 'checkbox', id: 'd_' + f.id, checked: !!f.value }); }
      else inp = h('input', { type: f.type || 'number', id: 'd_' + f.id, value: f.value, step: f.step || 'any', min: f.min, max: f.max });
      inputs[f.id] = inp;
      if (f.type === 'check') body.append(h('label', { class: 'chk' }, inp, f.label));
      else body.append(h('div', { class: 'row' }, h('label', { for: 'd_' + f.id }, f.label), f.unit ? h('div', { class: 'fi' }, inp, h('i', {}, f.unit)) : inp));
      if (f.onInput) inp.addEventListener('input', () => f.onInput(read()));
    }
    const read = () => { const v = {}; for (const k in inputs) { const el = inputs[k]; v[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseFloat(el.value) : el.value; } return v; };
    const close = (val) => { scrim.remove(); dlgOpen = false; document.removeEventListener('keydown', key, true); if (opts.onClose) opts.onClose(); resolve(val); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); e.stopPropagation(); close(read()); } };
    const okBtn = h('button', { class: 'p', type: 'button', onclick: () => close(read()) }, opts.ok || 'OK');
    const dlg = h('div', { class: 'dlg' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', {}, title), body,
      h('div', { class: 'df' }, opts.noCancel ? null : h('button', { type: 'button', onclick: () => close(null) }, opts.cancel || 'Cancel'), okBtn));
    const scrim = h('div', { class: 'scrim', onmousedown: (e) => { if (e.target === scrim) close(null); } }, dlg);
    document.body.append(scrim);
    document.addEventListener('keydown', key, true);
    if (opts.onOpen) opts.onOpen(body, read);
    setTimeout(() => { const first = body.querySelector('input,select'); (first || okBtn).focus(); if (first && first.select) first.select(); }, 30);
  });
}
