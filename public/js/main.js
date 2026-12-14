import { initUi } from './ui.js';

initUi();

// Phone: mark touch devices so the on-screen wheel and pedals always show.
const isTouch = window.matchMedia('(pointer: coarse)').matches
  || navigator.maxTouchPoints > 0
  || 'ontouchstart' in window;
if (isTouch) document.documentElement.classList.add('touch');

// Expand the screen: full screen, then try to lock the landscape view.
function paintFullscreenButton(on) {
  const btn = document.getElementById('btn-fullscreen');
  if (!btn) return;
  btn.classList.toggle('on', on);
  btn.innerHTML = on
    ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>'
    : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
  btn.title = on ? 'Sair do ecrã cheio' : 'Expandir a tela';
}

async function toggleFullscreen() {
  const btn = document.getElementById('btn-fullscreen');
  if (btn) btn.blur();
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      try { await screen.orientation.lock('landscape'); } catch (_) {}
      paintFullscreenButton(true);
    } else {
      try { screen.orientation.unlock(); } catch (_) {}
      await document.exitFullscreen();
      paintFullscreenButton(false);
    }
  } catch (_) {}
}

const fsBtn = document.getElementById('btn-fullscreen');
if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => paintFullscreenButton(!!document.fullscreenElement));

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// Pause the engine when the tab is hidden to save CPU.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const g = window.__apexGame;
    if (g && g.running && !g.paused) g.togglePause();
  }
});
