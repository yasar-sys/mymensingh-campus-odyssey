// Orientation locks require a user gesture and are not supported by every browser.
export function installLandscape(doc = document, win = window) {
  const hint = doc.getElementById('landscape-hint');
  if (!hint) return;
  const start = doc.getElementById('landscape-start');
  const skip = doc.getElementById('landscape-continue');
  const message = doc.getElementById('landscape-message');
  const touch = win.matchMedia('(any-pointer: coarse)');
  let dismissed = false;
  const update = () => {
    hint.hidden = dismissed || !touch.matches || win.innerWidth >= win.innerHeight;
  };
  start.addEventListener('click', async () => {
    start.disabled = true;
    try {
      if (!doc.fullscreenElement && doc.documentElement.requestFullscreen) {
        try { await doc.documentElement.requestFullscreen(); } catch { /* Manual rotation remains available. */ }
      }
      if (win.screen.orientation?.lock) {
        try { await win.screen.orientation.lock('landscape'); } catch { /* Safari and embedded browsers may refuse. */ }
      }
      message.textContent = 'If the screen has not rotated, enable auto-rotate and turn your phone sideways. On iPhone, turn off Portrait Orientation Lock in Control Center.';
    } finally {
      start.disabled = false;
      update();
    }
  });
  skip.addEventListener('click', () => { dismissed = true; update(); });
  win.addEventListener('resize', update);
  win.screen.orientation?.addEventListener('change', update);
  touch.addEventListener('change', update);
  doc.addEventListener('fullscreenchange', update);
  update();
}
if (typeof document !== 'undefined') installLandscape();