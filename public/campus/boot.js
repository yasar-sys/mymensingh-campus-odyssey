/* MEC Campus 3D — start-up helpers: loading screen, device check, automatic
   quality, WebGL context loss, small on-screen messages. No three.js here. */
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

export const coarse = matchMedia('(pointer:coarse)').matches;
export const touch = coarse || navigator.maxTouchPoints > 0;

/* ---------- loading screen ---------- */
const screen = $('loading'), bar = $('ldbar'), msg = $('ldmsg'), pctEl = $('ldpct');
let pct = 0, lastYield = performance.now(), release;
export const built = new Promise(r => (release = r));
const paint = () => new Promise(r => { let d = 0; const f = () => { if (!d++) r(); };
  requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 80); });
/* report a finished build stage; lets the browser paint when enough time has passed */
export async function step(p, label) {
  pct = Math.max(pct, p); bar.style.width = pct + '%'; pctEl.textContent = Math.round(pct) + '%';
  if (label) msg.textContent = label + '…';
  if (performance.now() - lastYield > 45) { await paint(); lastYield = performance.now(); }
}
export function done() {
  bar.style.width = '100%'; pctEl.textContent = '100%'; screen.classList.add('out');
  setTimeout(() => screen.remove(), 700); window.__failed = () => {}; startedAt = performance.now(); release();
}
export function fail(text) {
  if (!screen.isConnected) return;
  msg.textContent = text; screen.classList.add('err');
  if (!screen.querySelector('button')) { const b = document.createElement('button'); b.textContent = 'Reload'; b.onclick = () => location.reload(); screen.append(b); }
}
window.__failed = () => fail('The campus could not be loaded. Check your connection and reload.');

/* ---------- models loading in the background ---------- */
const SIZES = {"coolman": 1101088, "people": 3378244, "minar": 12384, "s1": 302220, "s2": 383372, "s3": 336720, "s4": 315788, "s5": 429024, "s6": 367020, "s10": 384044, "s11": 370800, "s12": 387336, "s13": 372248, "honda": 365764, "cat": 5208, "tram": 58500, "drone": 741864, "pickup": 61588, "cng": 84956, "bmw88": 866136, "pulsar": 526924, "bus": 336940, "pc": 206816, "ac": 375824, "student": 522720, "kelp": 19880, "grass": 450344, "macaw": 191044, "crow": 180344, "calico": 315168, "ginger": 315876};
const TOTAL = Object.values(SIZES).reduce((a, b) => a + b, 0), got = {}, pill = $('mpill');
export function modelProgress(key, loaded) {
  got[key] = loaded < 0 ? SIZES[key] : Math.min(loaded, SIZES[key]);
  const sum = Object.values(got).reduce((a, b) => a + b, 0), p = Math.round(sum / TOTAL * 100);
  pill.hidden = p >= 100; pill.textContent = `Loading models ${p}%`;
  window.__models = p;
}

/* ---------- messages ---------- */
const toastEl = $('toast'); let toastT = 0;
export function toast(text, ms = 3500) { toastEl.textContent = text; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (toastEl.hidden = true), ms); }

/* ---------- weak device check ---------- */
export function weakDevice(gl) {
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency || 8;
  let gpu = '';
  if (gl) try { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = (e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || ''; } catch { /* hidden by the browser */ }
  const oldGpu = /swiftshader|llvmpipe|software|mali-(4|t|g3|g5[127])|adreno \(tm\) [2-5]\d\d|powervr|videocore/i.test(gpu);
  const saver = navigator.connection && navigator.connection.saveData;
  return !!((coarse && mem && mem <= 4) || (coarse && cores <= 4) || oldGpu || saver);
}
/* quality to start on: 0 Low, 1 Medium, 2 High; ?q=low|medium|high overrides */
export function startQuality(weak) {
  const q = { low: 0, medium: 1, high: 2 }[params.get('q')];
  return q != null ? q : weak ? 0 : coarse ? 1 : 2;
}

/* ---------- WebGL context loss ---------- */
export function watchContext(canvas, hooks = {}) {
  const lostEl = $('lost'), lostBtn = $('lostb');
  const reload = () => location.reload();
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (lostEl) lostEl.hidden = false;
    window.__lost = true;
    hooks.onLost?.();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (lostEl) lostEl.hidden = true;
    window.__lost = false;
    hooks.onRestored?.();
    toast('Graphics context restored');
  });
  if (lostBtn) lostBtn.onclick = e => { e.stopPropagation(); reload(); };
  if (lostEl) lostEl.onclick = reload;
}

/* ---------- frame-rate watch: lowers quality when it stays under 25 fps ---------- */
let lower = null, startedAt = 0, frames = 0, winStart = 0, prev = 0, bad = 0, hold = 0;
const autoOn = params.get('auto') !== '0', statsEl = params.has('stats') ? $('stats') : null;
if (statsEl) statsEl.hidden = false;
export function adapt(fn) { lower = fn; }
export function frame(R) {
  const now = performance.now();
  if (!startedAt) return;
  if (now - prev > 500) { frames = 0; winStart = now; bad = 0; }   /* tab was hidden or a long stall: start over */
  prev = now; frames++;
  const span = now - winStart;
  if (span < 3000) return;
  const fps = frames * 1000 / span; frames = 0; winStart = now; window.__fps = fps;
  if (statsEl) { const i = R.info.render; statsEl.textContent = `${fps.toFixed(0)} fps · ${i.calls} draws · ${(i.triangles / 1000).toFixed(0)}k tris · x${R.getPixelRatio().toFixed(2)}`; }
  if (!autoOn || !lower || now - startedAt < 6000 || now < hold) return;
  bad = fps < 25 ? bad + 1 : 0;
  if (bad >= 2) { bad = 0; const what = lower(); if (what) { hold = now + 6000; toast('Quality lowered to keep it smooth · ' + what); window.__lowered = (window.__lowered || 0) + 1; } }
}
