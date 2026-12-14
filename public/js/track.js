// Track geometry: closed spline -> uniform points -> helpers.
const STEP = 3; // metres between samples

// Centripetal Catmull-Rom: no overshoot loops on tight real corners.
function catmullClosed(ctrl, samples) {
  const n = ctrl.length;
  const out = [];
  const dist = (a, b) => Math.max(1e-4, Math.hypot(b[0] - a[0], b[1] - a[1]));
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    const t0 = 0;
    const t1 = t0 + Math.sqrt(dist(p0, p1));
    const t2 = t1 + Math.sqrt(dist(p1, p2));
    const t3 = t2 + Math.sqrt(dist(p2, p3));
    for (let j = 0; j < samples; j++) {
      const t = t1 + ((t2 - t1) * j) / samples;
      const A1x = ((t1 - t) * p0[0] + (t - t0) * p1[0]) / (t1 - t0);
      const A1y = ((t1 - t) * p0[1] + (t - t0) * p1[1]) / (t1 - t0);
      const A2x = ((t2 - t) * p1[0] + (t - t1) * p2[0]) / (t2 - t1);
      const A2y = ((t2 - t) * p1[1] + (t - t1) * p2[1]) / (t2 - t1);
      const A3x = ((t3 - t) * p2[0] + (t - t2) * p3[0]) / (t3 - t2);
      const A3y = ((t3 - t) * p2[1] + (t - t2) * p3[1]) / (t3 - t2);
      const B1x = ((t2 - t) * A1x + (t - t0) * A2x) / (t2 - t0);
      const B1y = ((t2 - t) * A1y + (t - t0) * A2y) / (t2 - t0);
      const B2x = ((t3 - t) * A2x + (t - t1) * A3x) / (t3 - t1);
      const B2y = ((t3 - t) * A2y + (t - t1) * A3y) / (t3 - t1);
      out.push([
        ((t2 - t) * B1x + (t - t1) * B2x) / (t2 - t1),
        ((t2 - t) * B1y + (t - t1) * B2y) / (t2 - t1),
      ]);
    }
  }
  return out;
}

function pathLen(pts) {
  let l = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    l += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return l;
}

// Resample a closed polyline at fixed step, then build frames.
function buildPath(raw, step = STEP) {
  const total = pathLen(raw);
  const count = Math.max(24, Math.round(total / step));
  const ds = total / count;
  const pts = [];
  let acc = 0;
  let seg = 0;
  let segStart = 0;
  let a = raw[0];
  let b = raw[1];
  let segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let k = 0; k < count; k++) {
    const target = k * ds;
    while (acc + segLen < target) {
      acc += segLen;
      seg++;
      a = raw[seg % raw.length];
      b = raw[(seg + 1) % raw.length];
      segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    }
    const t = (target - acc) / segLen;
    pts.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, s: target });
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const l = Math.hypot(dx, dy) || 1e-6;
    p.tx = dx / l;
    p.ty = dy / l;
    p.nx = -p.ty;
    p.ny = p.tx;
  }
  // signed curvature at each point
  const curvRaw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = pts[(i - 1 + n) % n];
    const q = pts[(i + 1) % n];
    const c = pts[i];
    const cross = p.tx * q.ty - p.ty * q.tx;
    curvRaw[i] = cross / (2 * ds);
  }
  const curv = new Float32Array(n);
  const win = 4;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -win; k <= win; k++) sum += curvRaw[(i + k + n) % n];
    curv[i] = sum / (win * 2 + 1);
  }
  return {
    pts,
    curv,
    n,
    step: ds,
    len: total,
    at(s) {
      let ss = s % total;
      if (ss < 0) ss += total;
      const f = ss / ds;
      const i0 = Math.floor(f) % n;
      const i1 = (i0 + 1) % n;
      const t = f - Math.floor(f);
      const p0 = pts[i0];
      const p1 = pts[i1];
      const x = p0.x + (p1.x - p0.x) * t;
      const y = p0.y + (p1.y - p0.y) * t;
      const nx = p0.nx + (p1.nx - p0.nx) * t;
      const ny = p0.ny + (p1.ny - p0.ny) * t;
      return { x, y, nx, ny, tx: p0.tx, ty: p0.ty, curse: curv[i0], i: i0 };
    },
    // Follow the car along the track: search only near the predicted point.
    // This stops the nearest search from jumping to a parallel section.
    nearestAt(sGuess, x, y, win = 16) {
      const len = total;
      const base = Math.round((((sGuess % len) + len) % len) / ds) % n;
      let best = base;
      let bd = Infinity;
      for (let k = -win; k <= win; k++) {
        const i = ((base + k) % n + n) % n;
        const p = pts[i];
        const d = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
        if (d < bd) { bd = d; best = i; }
      }
      const p = pts[best];
      const q = pts[(best + 1) % n];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const el = Math.hypot(ex, ey) || 1e-6;
      const u = Math.max(0, Math.min(1, ((x - p.x) * ex + (y - p.y) * ey) / (el * el)));
      const nx = p.nx + (q.nx - p.nx) * u;
      const ny = p.ny + (q.ny - p.ny) * u;
      const px = p.x + ex * u;
      const py = p.y + ey * u;
      return {
        i: best,
        s: (best * ds + el * u) % len,
        lat: (x - px) * nx + (y - py) * ny,
        dist: Math.hypot(x - px, y - py),
        signed: (x - px) * nx + (y - py) * ny,
      };
    },
    nearest(x, y, hint, window = 50) {
      let best = -1;
      let bd = Infinity;
      if (hint == null) {
        for (let i = 0; i < n; i += 2) {
          const p = pts[i];
          const d = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
          if (d < bd) { bd = d; best = i; }
        }
      } else {
        for (let k = -window; k <= window; k++) {
          const i = ((hint + k) % n + n) % n;
          const p = pts[i];
          const d = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best < 0) best = 0;
      // refine on neighbouring points
      let bi = best;
      bd = Infinity;
      for (let k = -1; k <= 1; k++) {
        const i = ((best + k) % n + n) % n;
        const p = pts[i];
        const d = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
        if (d < bd) { bd = d; bi = i; }
      }
      const p = pts[bi];
      // project on local segment for a smooth s
      const q = pts[(bi + 1) % n];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const el = Math.hypot(ex, ey) || 1e-6;
      const u = Math.max(0, Math.min(1, ((x - p.x) * ex + (y - p.y) * ey) / (el * el)));
      const px = p.x + ex * u;
      const py = p.y + ey * u;
      const nx = p.nx + (q.nx - p.nx) * u;
      const ny = p.ny + (q.ny - p.ny) * u;
      return {
        i: bi,
        s: p.s + el * u * (p.s <= q.s ? 1 : 0),
        lat: (x - px) * nx + (y - py) * ny,
        dist: Math.sqrt(bd),
      };
    },
  };
}

function rotatePts(path, offset) {
  const n = path.pts.length;
  const out = [];
  for (let i = 0; i < n; i++) out.push(path.pts[(i + offset) % n]);
  for (let i = 0; i < n; i++) out[i].s = i * path.step;
  // rebuild tangents/frames after rotation
  for (let i = 0; i < n; i++) {
    const p = out[i];
    const q = out[(i + 1) % n];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const l = Math.hypot(dx, dy) || 1e-6;
    p.tx = dx / l;
    p.ty = dy / l;
    p.nx = -p.ty;
    p.ny = p.tx;
  }
  const curvRaw = new Float32Array(n);
  const ds = path.step;
  for (let i = 0; i < n; i++) {
    const p = out[(i - 1 + n) % n];
    const q = out[(i + 1) % n];
    curvRaw[i] = (p.tx * q.ty - p.ty * q.tx) / (2 * ds);
  }
  const curv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += curvRaw[(i + k + n) % n];
    curv[i] = sum / 9;
  }
  return { ...path, pts: out, curv, n };
}

export function buildTrack(def) {
  let ctrl = def.points.map((p) => [p[0], p[1]]);
  let raw = catmullClosed(ctrl, 18);
  const pl = pathLen(raw);
  const scale = def.length / pl;
  raw = raw.map((p) => [p[0] * scale, p[1] * scale]);
  let path = buildPath(raw, STEP);

  // Real circuits already start at the real start line: keep it.
  const th = 0.0022;
  let bestStart = 0;
  let bestLen = 0;
  let run = 0;
  for (let i = 0; i < path.n; i++) {
    if (Math.abs(path.curv[i]) < th) {
      run++;
      if (run > bestLen) { bestLen = run; bestStart = i - run + 1; }
    } else run = 0;
  }
  if (!def.real && bestLen > 20) {
    const off = (bestStart + path.n - 40 + path.n) % path.n;
    const rotated = [];
    for (let i = 0; i < path.n; i++) {
      const p = path.pts[(off + i) % path.n];
      rotated.push([p.x, p.y]);
    }
    path = buildPath(rotated, STEP);
  }
  const half = def.width / 2;

  // DRS zones: dwtwo longest gentle runs, avoid the last 120 m of them.
  const runs = [];
  run = 0;
  let start = 0;
  for (let i = 0; i < path.n * 2; i++) {
    const ii = i % path.n;
    if (Math.abs(path.curv[ii]) < 0.003) {
      if (run === 0) start = i;
      run++;
    } else {
      if (run * path.step > 380) runs.push({ a: start * path.step, b: (start + run) * path.step });
      run = 0;
    }
  }
  return track;
}
