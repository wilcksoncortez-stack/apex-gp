// Volante na tela: arrasta para virar, como um volante.
// Devolve -1 (tudo à esquerda) a 1 (tudo à direita).

export function bindWheel(el, onChange) {
  if (!el) return;
  let active = false;
  let pointerId = null;
  let start = 0;
  const MAX_ANGLE = 105; // graus no fim de curso

  const portrait = () => window.matchMedia('(orientation: portrait) and (max-width: 900px)').matches;
  const fullLock = () => Math.max(90, el.clientWidth * 0.55);

  function emit(v) {
    const val = Math.max(-1, Math.min(1, v));
    el.style.setProperty('--wheel-angle', (val * MAX_ANGLE).toFixed(1) + 'deg');
    el.classList.toggle('turning', Math.abs(val) > 0.01);
    onChange(val);
  }

  function delta(e) {
    // Em retrato a app é rodada 90°, por isso o eixo útil é o vertical.
    return portrait() ? -(e.clientY - start) : e.clientX - start;
  }

  el.addEventListener('pointerdown', (e) => {
    if (active) return;
    active = true;
    pointerId = e.pointerId;
    start = portrait() ? e.clientY : e.clientX;
    el.classList.add('held');
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });

  el.addEventListener('pointermove', (e) => {
    if (!active || (pointerId !== null && e.pointerId !== pointerId)) return;
    emit(delta(e) / fullLock());
    e.preventDefault();
  });

  const end = () => {
    if (!active) return;
    active = false;
    pointerId = null;
    el.classList.remove('held');
    emit(0);
  };

  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
