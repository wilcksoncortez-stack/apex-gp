// Stylised 2.5D cinematic renderer for the career mode.
// It draws illustrated scenes with depth, lighting and animated characters on
// Canvas 2D. It is not a 3D engine: there are no 3D models, facial rigs or
// recorded voices in the project, so none are shown here.
import { LOCATIONS, CAST } from './story.js';

const STAGE_W = 1600;
const STAGE_H = 900;

const LIGHT = {
  tv: { sky: ['#05070f', '#0d1526'], key: '#7fd4ff', rim: '#ffb45e', ground: '#0a0c12' },
  morning: { sky: ['#ffd8a8', '#ffb677'], key: '#fff3d6', rim: '#ffb45e', ground: '#3a2a1c' },
  'low-sun': { sky: ['#9cc8ff', '#ffe0ae'], key: '#fff0cf', rim: '#ffb45e', ground: '#2f3527' },
  industrial: { sky: ['#0e1219', '#1b2430'], key: '#dfe9ff', rim: '#7fb6ff', ground: '#141821' },
  neutral: { sky: ['#1a1f28', '#262d38'], key: '#e8eef8', rim: '#9fc4ff', ground: '#1a1d24' },
  day: { sky: ['#a9d4ff', '#e8f4ff'], key: '#ffffff', rim: '#ffd9a0', ground: '#2b3327' },
  floodlight: { sky: ['#05070e', '#0d1420'], key: '#f2f8ff', rim: '#ffcf7a', ground: '#101318' },
  golden: { sky: ['#ff9f5a', '#ffd59a'], key: '#fff0d0', rim: '#ff7a3c', ground: '#38251a' },
  white: { sky: ['#dfe8f2', '#f6faff'], key: '#ffffff', rim: '#bcd8ff', ground: '#c9d3de' },
  warm: { sky: ['#241a17', '#4a2f22'], key: '#ffc98a', rim: '#ff8f4d', ground: '#1b1310' },
};

function hash(n) {
  let x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

export class Cinema {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = null;
    this.raf = 0;
    this.t0 = 0;
    this.last = 0;
    this.drops = [];
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = this.canvas.clientWidth || window.innerWidth;
    this.h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
  }

  start(scene) {
    this.scene = scene;
    const loc = LOCATIONS[scene.loc] || LOCATIONS.bedroom;
    const weather = scene.weather || loc.weather;
    this.drops = [];
    if (weather === 'rain') {
      for (let i = 0; i < 90; i++) {
        this.drops.push({
          x: hash(i + 3) * 1600,
          y: hash(i + 7) * 900,
          l: 14 + hash(i + 11) * 30,
          s: 0.5 + hash(i + 13) * 0.9,
        });
      }
    }
    this.resize();
    this.t0 = performance.now();
    this.last = 0;
    cancelAnimationFrame(this.raf);
    this.loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.scene = null;
  }

  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const now = performance.now();
    if (now - this.last < 1000 / 30) return; // 30 FPS: low heat
    this.last = now;
    const t = (now - this.t0) / 1000;
    const p = Math.min(1, t / 14);
    this.draw(t, p);
  }

  draw(t, p) {
    const ctx = this.ctx;
    const scene = this.scene;
    if (!scene) return;
    const loc = LOCATIONS[scene.loc] || LOCATIONS.bedroom;
    const kind = loc.kind;
    const weather = scene.weather || loc.weather;
    const lightName = scene.light || loc.light;
    const L = LIGHT[lightName] || LIGHT.neutral;
    const W = this.w;
    const H = this.h;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // 16:9 letterbox, camera slowly pushes in
    const fit = Math.min(W / STAGE_W, H / STAGE_H);
    const zoom = 1 + 0.055 * p;
    const sw = STAGE_W * fit * zoom;
    const sh = STAGE_H * fit * zoom;
    const ox = (W - sw) / 2 + Math.sin(t * 0.11) * 5;
    const oy = (H - sh) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(fit * zoom, fit * zoom);
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, STAGE_H);
    ctx.clip();

    this.background(ctx, kind, L, t);
    this.setPieces(ctx, kind, L, t, scene);
    this.characters(ctx, scene, L, t);
    if (weather === 'rain') this.rain(ctx, t);
    this.grade(ctx, L, p);
    ctx.restore();

    // letterbox bars
    const top = Math.max(0, (H - STAGE_H * fit) / 2);
    const bottom = top;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, top);
    ctx.fillRect(0, H - bottom, W, bottom);
  }

  background(ctx, kind, L, t) {
    const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    g.addColorStop(0, L.sky[0]);
    g.addColorStop(0.62, L.sky[1]);
    g.addColorStop(1, L.ground);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    if (kind === 'kart' || kind === 'paddock' || kind === 'sunset' || kind === 'nighttrack') {
      // horizon and distant treeline / city
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 520, STAGE_W, 380);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let i = 0; i < 26; i++) {
        const x = i * 66 + hash(i) * 30;
        const h = 34 + hash(i + 2) * 46;
        ctx.fillRect(x, 520 - h, 54, h);
      }
      if (kind === 'nighttrack' || kind === 'paddock') {
        ctx.fillStyle = 'rgba(255,214,140,0.85)';
        for (let i = 0; i < 90; i++) {
          const x = hash(i + 40) * 1600;
          const y = 380 + hash(i + 41) * 130;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    if (kind === 'podium') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i++) {
        const x = (hash(i + 5) * 1600 + t * 12 * (0.4 + hash(i))) % 1600;
        const y = (hash(i + 9) * 900 + t * 40 * (0.3 + hash(i + 2))) % 900;
        ctx.fillRect(x, y, 4, 7);
      }
    }
  }

  setPieces(ctx, kind, L, t, scene) {
    const glow = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    if (kind === 'bedroom') {
      // window with rain and a TV showing a race
      ctx.fillStyle = '#0a0f1a';
      ctx.fillRect(80, 90, 300, 260);
      ctx.fillStyle = '#101a2b';
      ctx.fillRect(96, 106, 268, 228);
      ctx.strokeStyle = 'rgba(140,190,255,0.30)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const x = 100 + hash(i) * 250;
        ctx.beginPath();
        ctx.moveTo(x, 110);
        ctx.lineTo(x - 10, 330);
        ctx.stroke();
      }
      // TV
      const tvX = 560, tvY = 120, tvW = 520, tvH = 300;
      glow(tvX + tvW / 2, tvY + tvH / 2, 560, 'rgba(80,170,255,0.22)');
      ctx.fillStyle = '#05070c';
      rr(ctx, tvX - 12, tvY - 12, tvW + 24, tvH + 24, 10);
      ctx.fill();
      const tg = ctx.createLinearGradient(tvX, tvY, tvX, tvY + tvH);
      tg.addColorStop(0, '#132a44');
      tg.addColorStop(1, '#1b3a2a');
      ctx.fillStyle = tg;
      ctx.fillRect(tvX, tvY, tvW, 400);
      // track band
      ctx.fillStyle = '#3a3f47';
      ctx.beginPath();
      ctx.moveTo(tvX, tvY + 200);
      ctx.bezierCurveTo(tvX + 160, tvY + 150, tvX + 340, tvY + 260, tvX + tvW, tvY + 180);
      ctx.bezierCurveTo(tvX + 330, tvY + 320, tvX + 150, tvY + 210, tvX, tvX + tvW, tvY + 260);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const u = (() * 0.10 + i / 8) % 1);
        const x = tvX + u * tvW;
        const y = tvY + 205 + Math.sin(u * 6) * 40;
        ctx.fillStyle = i % 3 === 0 ? '#e10600' : i % 3 === 1 ? '#3c96ff' : '#ffd400';
        ctx.fillRect(x, y, 14, 6);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(tvX, tvY, tvW, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 15px Inter, sans-serif';
      ctx.fillText('AO VIVO  ·  GRAN DE PRÉMIO', tvX + 16, tvY + 19);
      // lamp
      glow(1380, 250, 300, 'rgba(255,180,90,0.22)');
      ctx.fillStyle = '#2b2116';
      ctx.fillRect(1376, 250, 8, 200);
      ctx.fillStyle = '#ffcf8a';
      poly(ctx, [[1320, 200], [1440, 200], [1410, 250], [1350, 250]]);
      ctx.fill();
      // bed / desk silhouettes
      ctx.fillStyle = '#0d1018';
      ctx.fillRect(0, 700, 1600, 200);
      ctx.fillStyle = '#121722';
      rr(ctx, 60, 600, 380, 160, 18);
      ctx.fill();
    }

    if (kind === 'kitchen') {
      glow(300, 120, 520, 'rgba(255,232,190,0.30)');
      ctx.fillStyle = '#e9dcc6';
      ctx.fillRect(120, 120, 420, 330);
      ctx.fillStyle = '#b9d8f0';
      ctx.fillRect(140 140, 380, 290);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 7; i++) ctx.fillRect(140 + i * 55, 140, 4, 290);
      // table
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(0, 690, 1600, 40);
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(120, 730, 30, 170);
      ctx.fillRect(1440, 730, 30, 170);
      ctx.fillStyle = '#f0e2c8';
      rr(ctx, 660, 660, 260, 36, 4);
      ctx.fill();
      ctx.fillStyle = '#2b2b2c';
      ctx.fillRect(690, 648, 200, 12);
    }

    if (kind === 'nighttrack' || kind === 'paddock') {
      // sky stars
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      for (let i = 0; i < 80; i++) {
        const x = hash(i) * 1600;
        const y = hash(i + 1) * 600;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    if (kind === 'set') {
      ctx.fillStyle = '#2b2f38';
      ctx.fillRect(0, 440, 1600, 460);
      ctx.fillStyle = '#2a2f33';
      ctx.beginPath();
      ctx.moveTo(0, 740);
      ctx.bezierCurveTo(420, 620, 780, 820, 1600, 660);
      ctx.lineTo(1600, 900);
      ctx.lineTo(0, 900);
      ctx.closePath();
      ctx.fill();
    }

    if (kind === 'podium') {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        const x = 180 + i * 340;
        ctx.fillStyle = '#e8e8e8';
        ctx.fillRect(x - 110, 620, 220, 240);
        ctx.fillStyle = '#55575a';
        ctx.fillRect(x - 90, 540, 180, 80);
      }
      for (let i = 0; i < 6; i++) {
        const x = 120 + i * 240;
        ctx.fillStyle = '#f6f6ff';
        ctx.fillRect(x, 400, 60, 200);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x, 560, 60, 40);
      }
    }
  }

  characters(ctx, scene, L, t) {
    const arr = scene.chars || [];
    const castNames = uniqueChars(arr);
    for (let i = 0; i < castNames.length; i++) {
      const name = castNames[i];
      const p = castOf(Name);
      const char = arr.find(c => c.name === name);
      if (!char) continue;
      const x = 180 + i * 260;
      const y = 620 - Math.sin(t * 0.2 + i * 1.1) * 12;
      drawChar(ctx, name, char, N, x, y, t, scene, i);
    }
}

  standardName(s) {
    const map = { driver: 'Driver ', team_principal: 'Principal', manager: 'Manager', agent: 'Agente', mechanic: 'Mecan', guest: 'Convidado' };
    return map[s] || 'Personagem';
}

  drawChar(ctx, name, char, L, x, y, t, scene, index) {
    const c = CAST[name];
    if (!g) return;
    const phase = t * 0.5 + index * 1.2;
    const bob = Math.sin(phase) * 10.6;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(0.72, 0.72);
    c.draw(ctx, char, N, t, phase);
    ctx.restore();
  }
}

// Unique characters by name, in order of first appearance.
function uniqueChars(arr) {
  const seen = new Set();
  const out = [];
  for (const c of arr) {
    if (!seen.has(c.name)) { seen.add(c.name); out.push(c); }
  }
  return out;
}

// Returns the cast entry for a name in the cast list.
function castOf(name) {
  return CAST.find(c => c.name === name);
}
