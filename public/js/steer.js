// Steering ramp for keyboard, gamepad and the phone wheel.
// Press time turns the wheel from centre to full lock. Release lets it centre.
function clamp01(v) {
  const n = Number(v) || 0;
  return Math.max(-1, Math.min(1, n));
}

// Seconds from centre to full lock. Less at speed, so the car is steady.
function sweepTime(sp) {
  return 0.62 - 0.16 * sp; // 0.62 s stopped, 0.46 s fast
}

export function rampSteer(current, target, dt, speed = 0) {
  const cur = clamp01(current);
  const tgt = clamp01(target);
  if (!(dt > 0)) return cur;
  const sp = Math.min(1, Math.abs(speed) / 80);

  // No input: the wheel centres itself, fast and without shaking.
  if (Math.abs(tgt) < 1e-4) {
    const back = 0.30 - 0.10 * sp; // 0.30 s stopped, 0.20 s fast
    const grip = 0.35 + 0.65 * Math.min(1, Math.abs(cur) / 0.35);
    const step = (dt / back) * grip;
    let next = cur - Math.sign(cur) * Math.min(Math.abs(cur), step);
    if (Math.abs(next) < 0.004) next = 0;
    return clamp01(next);
  }

  const diff = tgt - cur;
  if (Math.abs(diff) < 1e-4) return tgt;

  const dir = Math.sign(diff);
  const dist = Math.abs(diff);
  const travel = Math.abs(cur);

  // Speed of the wheel, in full-scale units per second.
  let rate = 1 / sweepTime(sp);

  // The wheel bites at once: a short tap already moves the car.
  if (travel < 0.12) rate *= 1.55;

  // Near full lock the wheel gets heavy, like a real one.
  const nearLock = Math.max(0, Math.min(1, (travel - 0.72) / 0.28));
  rate *= 1 - 0.45 * nearLock;

  // Turning back across the centre is a little quicker.
  if (cur !== 0 && Math.sign(cur) !== dir) rate *= 1.2;

  // Small inputs stay small: the step never jumps over the target.
  const step = Math.min(dist, rate * dt);
  return clamp01(cur + dir * step);
}
